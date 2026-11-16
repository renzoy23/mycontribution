import { Router } from 'express'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import { prisma } from '../../db.js'
import { audit } from '../../lib/audit.js'
import { HttpError } from '../../lib/errors.js'
import { fieldError, parseId, parseOrThrow } from '../../lib/validation.js'
import { validate } from '../../middleware/validate.js'
import { FUNDS, adminContributions, money } from '../../services/contributions.js'

// /api/admin/members/:id/contributions: the admin's contribution grid for one member.
// An admin saves one fund-year (12 months) at a time. Per month, compared with what's stored:
//   empty -> amount            CONTRIBUTION_CREATE  (new row, POSTED)
//   voided -> amount           CONTRIBUTION_REPOST  (same row back to POSTED)
//   amount -> different amount CONTRIBUTION_UPDATE  (reason required)
//   amount -> empty            CONTRIBUTION_VOID    (reason required; the row is kept as VOIDED)
// Blank and 0 both mean "nothing posted". Rows are never deleted. Each changed month gets its own audit row.

const amount = z.preprocess(value => {
  if (value === null || value === undefined) return null
  const text = String(value).replace(/,/g, '').trim()
  return text === '' ? null : text
}, z.string().regex(/^\d{1,10}(\.\d{1,2})?$/, 'Enter an amount like 1950 or 1950.00.').nullable())

const yearSchema = z.object({
  months: z.array(amount, { required_error: 'Send the 12 months.' }).length(12, 'Send the 12 months.'),
  reason: z.string().trim().max(500, 'At most 500 characters.').optional().default(''),
})

const fundQuery = z.object({ fund: z.enum(FUNDS, { errorMap: () => ({ message: `fund must be one of ${FUNDS.join(', ')}.` }) }) })

function parseFund(value) {
  return parseOrThrow(fundQuery, { fund: value }).fund
}

function parseYear(value) {
  const year = Number(value)
  if (!Number.isInteger(year) || year < 1950 || year > 2100) throw fieldError('year', 'Year must be between 1950 and 2100.')
  return year
}

async function requireMember(id) {
  if (!(await prisma.member.findUnique({ where: { id }, select: { id: true } }))) throw new HttpError(404, 'Member not found.', 'NOT_FOUND')
}

const period = (year, month) => `${year}-${String(month).padStart(2, '0')}`

export function contributionsRouter() {
  const router = Router({ mergeParams: true })

  router.get('/', async (req, res) => {
    const memberId = parseId(req.params.id)
    const fund = parseFund(req.query.fund)
    await requireMember(memberId)
    res.json(await adminContributions(memberId, fund))
  })

  router.put('/:fund/:year', validate(yearSchema), async (req, res) => {
    const memberId = parseId(req.params.id)
    const fund = parseFund(req.params.fund)
    const year = parseYear(req.params.year)
    await requireMember(memberId)
    const { months, reason } = req.body

    const changed = await prisma.$transaction(async tx => {
      const existing = await tx.contribution.findMany({ where: { memberId, fundType: fund, periodYear: year } })
      const byMonth = new Map(existing.map(row => [row.periodMonth, row]))

      const changes = []
      months.forEach((raw, index) => {
        const month = index + 1
        const next = raw === null || new Prisma.Decimal(raw).isZero() ? null : money(raw)
        const row = byMonth.get(month)
        const current = row?.status === 'POSTED' ? money(row.amount) : null
        if (current === next) return
        if (!row) changes.push({ kind: 'CREATE', month, next })
        else if (row.status === 'VOIDED') changes.push({ kind: 'REPOST', month, row, next })
        else if (next === null) changes.push({ kind: 'VOID', month, row })
        else changes.push({ kind: 'UPDATE', month, row, next })
      })

      if (changes.some(c => c.kind === 'UPDATE' || c.kind === 'VOID') && !reason) {
        throw fieldError('reason', 'Give a reason when you change or remove an amount that was already posted.')
      }

      for (const c of changes) {
        const where = { memberId, fund, period: period(year, c.month) }
        if (c.kind === 'CREATE') {
          const row = await tx.contribution.create({
            data: { memberId, fundType: fund, periodYear: year, periodMonth: c.month, amount: c.next, encodedById: req.user.id },
          })
          await audit(tx, req, { action: 'CONTRIBUTION_CREATE', entity: 'Contribution', entityId: row.id, after: { ...where, amount: c.next }, reason: reason || undefined })
        } else if (c.kind === 'REPOST') {
          await tx.contribution.update({
            where: { id: c.row.id },
            data: { status: 'POSTED', amount: c.next, voidedAt: null, voidReason: null, encodedById: req.user.id },
          })
          await audit(tx, req, {
            action: 'CONTRIBUTION_REPOST', entity: 'Contribution', entityId: c.row.id,
            before: { ...where, status: 'VOIDED', amount: money(c.row.amount) }, after: { ...where, status: 'POSTED', amount: c.next }, reason: reason || undefined,
          })
        } else if (c.kind === 'UPDATE') {
          await tx.contribution.update({ where: { id: c.row.id }, data: { amount: c.next } })
          await audit(tx, req, {
            action: 'CONTRIBUTION_UPDATE', entity: 'Contribution', entityId: c.row.id,
            before: { ...where, amount: money(c.row.amount) }, after: { ...where, amount: c.next }, reason,
          })
        } else {
          await tx.contribution.update({ where: { id: c.row.id }, data: { status: 'VOIDED', voidedAt: new Date(), voidReason: reason } })
          await audit(tx, req, {
            action: 'CONTRIBUTION_VOID', entity: 'Contribution', entityId: c.row.id,
            before: { ...where, status: 'POSTED', amount: money(c.row.amount) }, after: { ...where, status: 'VOIDED' }, reason,
          })
        }
      }
      return changes.length
    })

    res.json({ ...(await adminContributions(memberId, fund)), changed })
  })

  return router
}
