import { Router } from 'express'
import { z } from 'zod'
import { HttpError } from '../lib/errors.js'
import { FUNDS, memberContributions } from '../services/contributions.js'
import { loadMemberDetail } from '../services/members.js'

// /api/me: the signed-in MEMBER's own data, read-only. Mounted behind guard('MEMBER') in app.js.
// Rules for this file: GET routes only, and the member is always req.user.memberId, never a URL,
// query or body value. Dates are 'YYYY-MM-DD' strings; money is a string with two decimals.

const contributionsQuery = z.object({ fund: z.enum(FUNDS) })

export function meRouter() {
  const router = Router()

  // Members can never write. Anything but GET/HEAD is refused before reaching a route.
  router.use((req, res, next) => {
    if (req.method === 'GET' || req.method === 'HEAD') return next()
    res.set('Allow', 'GET, HEAD')
    throw new HttpError(405, 'Member information is read-only. Contact your administrator to change it.', 'READ_ONLY')
  })

  router.get('/details', async (req, res) => {
    const detail = await loadMemberDetail(req.user.memberId)
    if (!detail) throw new HttpError(404, 'Member record not found.', 'NOT_FOUND')
    res.json(detail)
  })

  // Posted contributions for one fund, pivoted into year rows of 12 months (newest year first).
  // A month with nothing posted is null. Voided rows are excluded everywhere.
  router.get('/contributions', async (req, res) => {
    const parsed = contributionsQuery.safeParse(req.query)
    if (!parsed.success) throw new HttpError(400, `fund must be one of ${FUNDS.join(', ')}.`, 'VALIDATION')
    res.json(await memberContributions(req.user.memberId, parsed.data.fund))
  })

  return router
}
