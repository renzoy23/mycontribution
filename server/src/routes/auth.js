import { randomBytes } from 'node:crypto'
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { config } from '../config.js'
import { prisma } from '../db.js'
import { audit } from '../lib/audit.js'
import { parseCookies } from '../lib/cookies.js'
import { HttpError } from '../lib/errors.js'
import { MIN_PASSWORD_LENGTH, hashPassword, verifyPassword } from '../lib/password.js'
import { maskMobile, normalizePhMobile } from '../lib/phone.js'
import { clearSessionCookie, createSession, setSessionCookie } from '../lib/session.js'
import { fieldError } from '../lib/validation.js'
import { passwordChangeRequired, passwordExpiresAt, requireAuth, requirePasswordCurrent, requireRole } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import {
  assertLive, challengeView, checkPin, findEnrollChallenge, findLoginChallenge, otpApplies, otpStatus,
  sendPin, startEnrollChallenge, startLoginChallenge,
} from '../services/otp.js'

// /api/auth: sign in (password, then an SMS PIN when OTP applies), sign out, who am I,
// change password, and an admin's own PIN number setup. The only writes a MEMBER can make live here.

const loginSchema = z.object({
  username: z.string().trim().toLowerCase().min(1).max(64),
  password: z.string().min(1).max(256),
})

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(256),
  newPassword: z.string().min(MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters.`).max(128),
}).refine(body => body.newPassword !== body.currentPassword, {
  path: ['newPassword'], message: 'Choose a password different from your current one.',
})

const pinSchema = z.object({ code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit PIN.') })
const mobileSchema = z.object({ mobile: z.string().max(30) })

const memberInclude = { member: { select: { id: true, memberNo: true, lastName: true, firstName: true, middleName: true, suffix: true } } }

const invalidCredentials = () => new HttpError(401, 'Invalid username or password.', 'INVALID_CREDENTIALS')

// The PIN step's cookie: only ever sent to /api/auth, and useless once the step is done.
const OTP_COOKIE = 'dp_otp'
const otpCookieOptions = { httpOnly: true, sameSite: 'lax', secure: config.isProduction, path: '/api/auth' }

// Unknown usernames still pay for one argon2 verify, so response time doesn't reveal which usernames exist.
let dummyHash
const getDummyHash = () => (dummyHash ??= hashPassword(randomBytes(16).toString('hex')))

// What the client may know about the signed-in user. Never includes the hash, session data or full number.
async function meView(user) {
  // The newest LOGIN entry is the current sign-in; the one before it is "your last login".
  const previous = await prisma.auditLog.findFirst({
    where: { action: 'LOGIN', entity: 'User', entityId: String(user.id) },
    orderBy: { id: 'desc' }, skip: 1, select: { createdAt: true, after: true },
  })
  const m = user.member
  return {
    id: user.id,
    username: user.username,
    role: user.role,
    passwordChangeRequired: passwordChangeRequired(user),
    passwordExpiresAt: passwordExpiresAt(user),
    previousLogin: previous ? { at: previous.createdAt, channel: previous.after?.channel ?? null } : null,
    member: m ? { memberNo: m.memberNo, name: [`${m.lastName},`, m.firstName, m.middleName, m.suffix].filter(Boolean).join(' ') } : null,
    otp: otpStatus(user),
  }
}

// Counts a wrong password or PIN against an ACTIVE account and locks it at the limit (admin must unlock).
async function recordFailedLogin(req, user) {
  const { failedAttempts } = await prisma.user.update({
    where: { id: user.id }, data: { failedAttempts: { increment: 1 } }, select: { failedAttempts: true },
  })
  if (failedAttempts < config.auth.maxFailedLogins) return

  await prisma.$transaction(async tx => {
    const { count } = await tx.user.updateMany({ where: { id: user.id, status: 'ACTIVE' }, data: { status: 'LOCKED' } })
    if (!count) return // a concurrent request already locked it
    await tx.session.deleteMany({ where: { userId: user.id } })
    await tx.otpChallenge.deleteMany({ where: { userId: user.id } })
    await audit(tx, req, {
      actorUserId: null, action: 'ACCOUNT_LOCKED', entity: 'User', entityId: user.id,
      after: { failedAttempts }, reason: 'Too many failed sign-in attempts',
    })
  })
}

// Final step of every sign-in: fresh session (no fixation), counters reset, LOGIN audited.
async function completeLogin(req, res, user, { otp }) {
  if (req.session) await prisma.session.deleteMany({ where: { id: req.session.id } })
  const token = await prisma.$transaction(async tx => {
    await tx.user.update({ where: { id: user.id }, data: { failedAttempts: 0, lastLoginAt: new Date(), lastLoginChannel: 'WEB' } })
    await audit(tx, req, { actorUserId: user.id, action: 'LOGIN', entity: 'User', entityId: user.id, after: { channel: 'WEB', ...(otp && { otp: 'SMS' }) } })
    return createSession(tx, req, user.id)
  })
  setSessionCookie(res, token)
  res.json(await meView(user))
}

const limiter = (limit, keyGenerator) => rateLimit({
  windowMs: 15 * 60_000, limit, keyGenerator, standardHeaders: 'draft-7', legacyHeaders: false,
  handler: (_req, _res, next) => next(new HttpError(429, 'Too many attempts. Try again in a few minutes.', 'RATE_LIMITED')),
})

// A factory so every app instance (and every test run) gets fresh rate-limit counters.
export function authRouter() {
  const router = Router()
  const loginPerIp = limiter(100, req => req.ip)
  const loginPerAccount = limiter(10, req => `${req.ip}|${String(req.body?.username ?? '').trim().toLowerCase()}`)
  const changePasswordPerUser = limiter(10, req => `user:${req.user.id}`)
  const pinPerIp = limiter(60, req => req.ip)

  router.post('/login', loginPerIp, loginPerAccount, validate(loginSchema), async (req, res) => {
    const { username, password } = req.body
    const user = await prisma.user.findUnique({ where: { username }, include: memberInclude })
    const valid = await verifyPassword(user?.passwordHash ?? await getDummyHash(), password)

    if (!user || !valid) {
      if (user?.status === 'ACTIVE') await recordFailedLogin(req, user)
      throw invalidCredentials()
    }
    // Only someone who knows the password learns the account is locked or disabled.
    if (user.status !== 'ACTIVE') {
      throw new HttpError(403, `This account is ${user.status.toLowerCase()}. Contact your administrator.`, `ACCOUNT_${user.status}`)
    }

    if (otpApplies(user)) {
      if (user.otpMobile) {
        // Password is right; the session waits for the PIN. No text is sent until GET PIN.
        const token = await startLoginChallenge(req, user)
        res.cookie(OTP_COOKIE, token, { ...otpCookieOptions, maxAge: config.otp.stepMinutes * 60_000 })
        return res.json({ otpRequired: true, options: [{ method: 'SMS', sentTo: maskMobile(user.otpMobile) }] })
      }
      // No number yet. Admins sign in and are sent to /setup-otp (the guard blocks everything else);
      // members can't set their own number, so they wait for an admin.
      if (user.role !== 'ADMIN') {
        throw new HttpError(403, 'Your account needs a mobile number for sign-in PINs. Contact your administrator.', 'OTP_NUMBER_MISSING')
      }
    }
    await completeLogin(req, res, user, { otp: false })
  })

  // --- PIN step of sign-in (dp_otp cookie, no session yet) ---

  async function loginChallenge(req) {
    const challenge = await findLoginChallenge(parseCookies(req.headers.cookie)[OTP_COOKIE])
    assertLive(challenge)
    if (challenge.user.status !== 'ACTIVE') throw new HttpError(401, 'This sign-in step has ended. Please sign in again.', 'OTP_SESSION_EXPIRED')
    return challenge
  }

  router.get('/login/otp', async (req, res) => {
    res.json(challengeView(await loginChallenge(req)))
  })

  router.post('/login/otp/send', pinPerIp, async (req, res) => {
    res.json(challengeView(await sendPin(req, await loginChallenge(req))))
  })

  router.post('/login/otp/verify', pinPerIp, validate(pinSchema), async (req, res) => {
    const challenge = await loginChallenge(req)
    const result = await checkPin(req, challenge, req.body.code)
    if (!result.ok) {
      await recordFailedLogin(req, challenge.user)
      if (!result.attemptsLeft) {
        res.clearCookie(OTP_COOKIE, otpCookieOptions)
        throw new HttpError(401, 'Too many incorrect PINs. Please sign in again.', 'OTP_TOO_MANY')
      }
      throw new HttpError(401, `Incorrect PIN. ${result.attemptsLeft} attempt${result.attemptsLeft === 1 ? '' : 's'} left.`, 'OTP_INVALID')
    }

    // Used once: the challenge goes, and the number is now known to reach this person.
    await prisma.otpChallenge.delete({ where: { id: challenge.id } })
    const user = await prisma.user.update({
      where: { id: challenge.userId }, include: memberInclude,
      data: challenge.user.otpMobileVerifiedAt || challenge.mobile !== challenge.user.otpMobile ? {} : { otpMobileVerifiedAt: new Date() },
    })
    res.clearCookie(OTP_COOKIE, otpCookieOptions)
    await completeLogin(req, res, user, { otp: true })
  })

  // "Back to sign in": drops the PIN step.
  router.post('/login/otp/cancel', async (req, res) => {
    const challenge = await findLoginChallenge(parseCookies(req.headers.cookie)[OTP_COOKIE])
    if (challenge) await prisma.otpChallenge.deleteMany({ where: { id: challenge.id } })
    res.clearCookie(OTP_COOKIE, otpCookieOptions)
    res.status(204).end()
  })

  // --- Signed in ---

  router.post('/logout', async (req, res) => {
    if (req.session) await prisma.session.deleteMany({ where: { id: req.session.id } })
    clearSessionCookie(res)
    res.status(204).end()
  })

  // Allowed while a password change or PIN setup is pending, so the client can route the user.
  router.get('/me', requireAuth, async (req, res) => {
    res.json(await meView(req.user))
  })

  router.post('/change-password', requireAuth, changePasswordPerUser, validate(changePasswordSchema), async (req, res) => {
    const { currentPassword, newPassword } = req.body
    const user = req.user

    if (!(await verifyPassword(user.passwordHash, currentPassword))) {
      throw new HttpError(400, 'Your current password is incorrect.', 'VALIDATION', [{ field: 'currentPassword', message: 'Incorrect password.' }])
    }
    if (newPassword.toLowerCase().includes(user.username)) {
      throw new HttpError(400, 'Please check the highlighted fields.', 'VALIDATION', [{ field: 'newPassword', message: "Don't include your username." }])
    }

    const passwordHash = await hashPassword(newPassword)
    const updated = await prisma.$transaction(async tx => {
      const changed = await tx.user.update({
        where: { id: user.id }, include: memberInclude,
        data: { passwordHash, mustChangePassword: false, passwordChangedAt: new Date() },
      })
      // Sign out every other browser that had this account open.
      await tx.session.deleteMany({ where: { userId: user.id, id: { not: req.session.id } } })
      await audit(tx, req, { action: 'PASSWORD_CHANGE', entity: 'User', entityId: user.id })
      return changed
    })
    res.json(await meView(updated))
  })

  // --- An admin's own PIN number (/setup-otp). Members' numbers are set by an admin. ---

  const setupGuard = [requireAuth, requirePasswordCurrent, requireRole('ADMIN')]

  router.get('/otp/setup', setupGuard, async (req, res) => {
    const challenge = await findEnrollChallenge(req.user.id)
    res.json({ otp: otpStatus(req.user), pending: challenge && challenge.expiresAt > new Date() ? challengeView(challenge) : null })
  })

  // Starts confirming a (new) number: texts a PIN to it right away.
  router.post('/otp/setup', setupGuard, pinPerIp, validate(mobileSchema), async (req, res) => {
    const mobile = normalizePhMobile(req.body.mobile)
    if (!mobile) throw fieldError('mobile', 'Enter a Philippine mobile number, like 0917 123 4567.')
    const challenge = await startEnrollChallenge(req, req.user, mobile)
    res.json(challengeView(await sendPin(req, challenge)))
  })

  router.post('/otp/setup/resend', setupGuard, pinPerIp, async (req, res) => {
    const challenge = await findEnrollChallenge(req.user.id)
    assertLive(challenge)
    res.json(challengeView(await sendPin(req, challenge)))
  })

  router.post('/otp/setup/verify', setupGuard, pinPerIp, validate(pinSchema), async (req, res) => {
    const challenge = await findEnrollChallenge(req.user.id)
    assertLive(challenge)
    const result = await checkPin(req, challenge, req.body.code)
    if (!result.ok) {
      if (!result.attemptsLeft) throw new HttpError(400, 'Too many incorrect PINs. Enter your number again to get a new PIN.', 'OTP_TOO_MANY')
      throw new HttpError(400, `Incorrect PIN. ${result.attemptsLeft} attempt${result.attemptsLeft === 1 ? '' : 's'} left.`, 'OTP_INVALID',
        [{ field: 'code', message: 'Incorrect PIN.' }])
    }

    const before = req.user
    const user = await prisma.$transaction(async tx => {
      await tx.otpChallenge.delete({ where: { id: challenge.id } })
      const updated = await tx.user.update({
        where: { id: before.id }, include: memberInclude,
        data: { otpMobile: challenge.mobile, otpMobileVerifiedAt: new Date(), otpEnabled: true },
      })
      await audit(tx, req, {
        action: before.otpMobile ? 'OTP_NUMBER_CHANGED' : 'OTP_ENABLED', entity: 'User', entityId: before.id,
        before: { mobile: maskMobile(before.otpMobile), enabled: before.otpEnabled },
        after: { mobile: maskMobile(challenge.mobile), enabled: true },
      })
      return updated
    })
    res.json(await meView(user))
  })

  return router
}
