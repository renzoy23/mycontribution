import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../../db.js'
import { audit } from '../../lib/audit.js'
import { HttpError } from '../../lib/errors.js'
import { generatePassword, hashPassword } from '../../lib/password.js'
import { conflict, fieldError, listQuery, optionalEmail, parseId, positiveId, username } from '../../lib/validation.js'
import { validate, validateQuery } from '../../middleware/validate.js'
import { maskMobile, normalizePhMobile } from '../../lib/phone.js'
import { fullName, nameSelect } from '../../services/members.js'
import { otpStatus } from '../../services/otp.js'

// /api/admin/users: login accounts. Admins create accounts (there's no sign-up), lock/unlock/disable
// them and issue temporary passwords. Temporary passwords are returned once and never stored in clear.
// An admin can't change their own status or reset their own password here (use change-password),
// which also guarantees at least one ACTIVE admin always remains.

const STATUSES = ['ACTIVE', 'LOCKED', 'DISABLED']

const userSelect = {
  id: true, username: true, email: true, role: true, status: true, mustChangePassword: true,
  failedAttempts: true, lastLoginAt: true, createdAt: true, updatedAt: true,
  otpMobile: true, otpMobileVerifiedAt: true, otpEnabled: true,
  member: { select: { id: true, memberNo: true, ...nameSelect, contact: { select: { mobile: true } } } },
  createdBy: { select: { username: true } },
}

export const userView = u => ({
  id: u.id, username: u.username, email: u.email, role: u.role, status: u.status,
  mustChangePassword: u.mustChangePassword, failedAttempts: u.failedAttempts, lastLoginAt: u.lastLoginAt,
  createdAt: u.createdAt, updatedAt: u.updatedAt, createdBy: u.createdBy?.username ?? null,
  member: u.member ? { id: u.member.id, memberNo: u.member.memberNo, name: fullName(u.member) } : null,
  // Never the full number: masked, plus the member's contact mobile (masked) if it can receive PINs.
  otp: { ...otpStatus(u), contactMobileMasked: maskMobile(normalizePhMobile(u.member?.contact?.mobile)) },
})

const listSchema = listQuery.extend({ role: z.enum(['ADMIN', 'MEMBER']).optional(), status: z.enum(STATUSES).optional() })

const createSchema = z.object({
  username,
  email: optionalEmail,
  role: z.enum(['ADMIN', 'MEMBER'], { errorMap: () => ({ message: 'Choose ADMIN or MEMBER.' }) }),
  memberId: positiveId.optional().nullable(),
}).superRefine((body, ctx) => {
  if (body.role === 'MEMBER' && !body.memberId) ctx.addIssue({ code: 'custom', path: ['memberId'], message: 'A member account must be linked to a member record.' })
  if (body.role === 'ADMIN' && body.memberId) ctx.addIssue({ code: 'custom', path: ['memberId'], message: 'An admin account is not linked to a member record.' })
})

const updateSchema = z.object({ email: optionalEmail })
// mobile: a number, or null/"" to remove it; useContactMobile copies the member's contact mobile.
const otpSchema = z.object({
  mobile: z.string().max(30).nullable().optional(),
  useContactMobile: z.boolean().optional(),
  enabled: z.boolean().optional(),
})
const statusSchema = z.object({ status: z.enum(STATUSES), reason: z.string().trim().max(500).optional() })

// Throws 409 on the field when a username or email is already taken (by another account).
export async function assertAccountUnique(db, { username: name, email }, exceptId) {
  if (name && await db.user.findFirst({ where: { username: name, id: { not: exceptId } } })) throw conflict('username', 'That username is already taken.')
  if (email && await db.user.findFirst({ where: { email, id: { not: exceptId } } })) throw conflict('email', 'Another account already uses this email.')
}

// Creates a login account with a fresh temporary password. Call inside a transaction.
export async function createAccount(tx, req, { username: name, email, role, memberId }) {
  const temporaryPassword = generatePassword()
  const user = await tx.user.create({
    data: { username: name, email, role, memberId, passwordHash: await hashPassword(temporaryPassword), mustChangePassword: true, createdById: req.user.id },
    select: userSelect,
  })
  await audit(tx, req, { action: 'USER_CREATE', entity: 'User', entityId: user.id, after: { username: name, email, role, memberId } })
  return { user: userView(user), temporaryPassword }
}

async function loadUser(id) {
  const user = await prisma.user.findUnique({ where: { id }, select: userSelect })
  if (!user) throw new HttpError(404, 'Account not found.', 'NOT_FOUND')
  return user
}

function assertNotSelf(req, id, message) {
  if (id === req.user.id) throw new HttpError(400, message, 'SELF_ACTION')
}

export function usersRouter() {
  const router = Router()

  router.get('/', validateQuery(listSchema), async (req, res) => {
    const { q, role, status, page, pageSize } = req.validQuery
    const where = {
      ...(role && { role }), ...(status && { status }),
      ...(q && {
        OR: [
          { username: { contains: q, mode: 'insensitive' } },
          { email: { contains: q, mode: 'insensitive' } },
          { member: { memberNo: { contains: q } } },
          { member: { lastName: { contains: q, mode: 'insensitive' } } },
        ],
      }),
    }
    const [items, total] = await Promise.all([
      prisma.user.findMany({ where, select: userSelect, orderBy: { username: 'asc' }, skip: (page - 1) * pageSize, take: pageSize }),
      prisma.user.count({ where }),
    ])
    res.json({ items: items.map(userView), total, page, pageSize })
  })

  router.get('/:id', async (req, res) => {
    res.json(userView(await loadUser(parseId(req.params.id))))
  })

  router.post('/', validate(createSchema), async (req, res) => {
    const body = req.body
    await assertAccountUnique(prisma, body)
    if (body.role === 'MEMBER') {
      const member = await prisma.member.findUnique({ where: { id: body.memberId }, select: { user: { select: { id: true } } } })
      if (!member) throw fieldError('memberId', 'Member record not found.')
      if (member.user) throw conflict('memberId', 'This member already has a login account.')
    }
    const created = await prisma.$transaction(tx => createAccount(tx, req, { ...body, memberId: body.memberId ?? null }))
    res.status(201).json(created)
  })

  router.patch('/:id', validate(updateSchema), async (req, res) => {
    const id = parseId(req.params.id)
    const before = await loadUser(id)
    if (req.body.email === undefined || req.body.email === before.email) return res.json(userView(before))
    await assertAccountUnique(prisma, { email: req.body.email }, id)
    const user = await prisma.$transaction(async tx => {
      const updated = await tx.user.update({ where: { id }, data: { email: req.body.email }, select: userSelect })
      await audit(tx, req, { action: 'USER_UPDATE', entity: 'User', entityId: id, before: { email: before.email }, after: { email: updated.email } })
      return updated
    })
    res.json(userView(user))
  })

  // Lock, unlock (ACTIVE) or disable. Anything but ACTIVE signs the account out everywhere.
  router.post('/:id/status', validate(statusSchema), async (req, res) => {
    const id = parseId(req.params.id)
    assertNotSelf(req, id, "You can't change the status of your own account.")
    const before = await loadUser(id)
    const { status, reason } = req.body
    if (before.status === status) return res.json(userView(before))

    const user = await prisma.$transaction(async tx => {
      const updated = await tx.user.update({
        where: { id }, select: userSelect,
        data: { status, ...(status === 'ACTIVE' && { failedAttempts: 0 }) },
      })
      if (status !== 'ACTIVE') await tx.session.deleteMany({ where: { userId: id } })
      await audit(tx, req, { action: 'USER_STATUS', entity: 'User', entityId: id, before: { status: before.status }, after: { status }, reason })
      return updated
    })
    res.json(userView(user))
  })

  // New temporary password; also unlocks a LOCKED account. DISABLED stays disabled.
  router.post('/:id/reset-password', async (req, res) => {
    const id = parseId(req.params.id)
    assertNotSelf(req, id, 'Use Change password for your own account.')
    const before = await loadUser(id)
    const temporaryPassword = generatePassword()
    const passwordHash = await hashPassword(temporaryPassword)

    const user = await prisma.$transaction(async tx => {
      const updated = await tx.user.update({
        where: { id }, select: userSelect,
        data: {
          passwordHash, mustChangePassword: true, passwordChangedAt: new Date(), failedAttempts: 0,
          ...(before.status === 'LOCKED' && { status: 'ACTIVE' }),
        },
      })
      await tx.session.deleteMany({ where: { userId: id } })
      await audit(tx, req, {
        action: 'USER_PASSWORD_RESET', entity: 'User', entityId: id,
        before: { status: before.status }, after: { status: updated.status },
      })
      return updated
    })
    res.json({ user: userView(user), temporaryPassword })
  })


  // Sign-in PIN settings for someone else's account. A new number is unconfirmed until its owner
  // enters a PIN sent to it at their next sign-in. Your own number is set on /setup-otp instead,
  // where it's confirmed right away.
  router.put('/:id/otp', validate(otpSchema), async (req, res) => {
    const id = parseId(req.params.id)
    assertNotSelf(req, id, 'Set your own number on the Two-step verification page.')
    const before = await prisma.user.findUnique({ where: { id }, include: { member: { select: { contact: { select: { mobile: true } } } } } })
    if (!before) throw new HttpError(404, 'Account not found.', 'NOT_FOUND')
    const body = req.body

    let mobile = before.otpMobile
    if (body.useContactMobile) {
      mobile = normalizePhMobile(before.member?.contact?.mobile)
      if (!mobile) throw fieldError('mobile', "The member's contact mobile isn't a valid Philippine mobile number.")
    } else if (body.mobile !== undefined) {
      mobile = body.mobile === null || body.mobile.trim() === '' ? null : normalizePhMobile(body.mobile)
      if (mobile === null && body.mobile && body.mobile.trim()) throw fieldError('mobile', 'Enter a Philippine mobile number, like 0917 123 4567.')
    }
    const enabled = mobile ? (body.enabled ?? before.otpEnabled) : false
    if (body.enabled && !mobile) throw fieldError('mobile', 'Add a mobile number before turning sign-in PINs on.')

    const numberChanged = mobile !== before.otpMobile
    if (!numberChanged && enabled === before.otpEnabled) return res.json(userView(await prisma.user.findUnique({ where: { id }, select: userSelect })))

    const user = await prisma.$transaction(async tx => {
      const updated = await tx.user.update({
        where: { id }, select: userSelect,
        data: { otpMobile: mobile, otpEnabled: enabled, ...(numberChanged && { otpMobileVerifiedAt: null }) },
      })
      // Any PIN already on its way to the old number stops working.
      if (numberChanged) await tx.otpChallenge.deleteMany({ where: { userId: id } })
      await audit(tx, req, {
        action: 'OTP_SETTINGS_CHANGED', entity: 'User', entityId: id,
        before: { mobile: maskMobile(before.otpMobile), enabled: before.otpEnabled },
        after: { mobile: maskMobile(mobile), enabled },
      })
      return updated
    })
    res.json(userView(user))
  })

  return router
}
