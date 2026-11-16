import { Router } from 'express'
import { contributionsRouter } from './contributions.js'
import { employersRouter } from './employers.js'
import { membersRouter } from './members.js'
import { usersRouter } from './users.js'

// /api/admin: every write in the system. Mounted behind guard('ADMIN') in app.js, so nothing here
// needs its own role check. Every write must call audit() inside the same transaction.
export function adminRouter() {
  const router = Router()
  router.use('/users', usersRouter())
  router.use('/members/:id/contributions', contributionsRouter())
  router.use('/members', membersRouter())
  router.use('/employers', employersRouter())
  return router
}
