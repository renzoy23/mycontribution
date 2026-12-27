import path from 'node:path'
import express from 'express'
import helmet from 'helmet'
import { Prisma } from '@prisma/client'
import { prisma } from './db.js'
import { HttpError } from './lib/errors.js'
import { guard, loadSession } from './middleware/auth.js'
import { sameOrigin } from './middleware/sameOrigin.js'
import { basicAuth } from './middleware/basicAuth.js'
import { authRouter } from './routes/auth.js'
import { meRouter } from './routes/me.js'
import { adminRouter } from './routes/admin/index.js'

// Database errors that a racing request can still hit after the route's own checks
// (unique values, missing rows, broken references, CHECK constraints) become 4xx instead of 500.
function fromDatabaseError(err) {
  const camel = s => s.replace(/_([a-z])/g, (_, c) => c.toUpperCase())
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const fields = [].concat(err.meta?.target ?? []).map(camel)
      return new HttpError(409, 'That value is already in use.', 'CONFLICT', fields.map(field => ({ field, message: 'Already in use.' })))
    }
    if (err.code === 'P2025') return new HttpError(404, 'Not found.', 'NOT_FOUND')
    if (err.code === 'P2003') return new HttpError(400, 'A referenced record does not exist.', 'VALIDATION')
  }
  if (/violates check constraint/i.test(err.message ?? '')) return new HttpError(400, 'The values break a data rule.', 'VALIDATION')
  return err
}

//   /api/auth   sign in/out, me, change-password (open to any signed-in user)
//   /api/me     MEMBER's own data, read-only
//   /api/admin  every write; ADMIN only
export function createApp() {
  const app = express()
  app.set('trust proxy', 'loopback') // Vite's dev proxy sits in front on the same machine.
  // Gate the whole app behind HTTP Basic auth when BASIC_AUTH_USER/BASIC_AUTH_PASS are both set.
  // Mounted before helmet so unauthenticated clients never receive our security headers or hit routes.
  app.use(basicAuth(process.env.BASIC_AUTH_USER, process.env.BASIC_AUTH_PASS))
  app.use(helmet())
  app.use(express.json({ limit: '100kb' }))

  app.get('/api/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`
      res.json({ ok: true, database: 'up' })
    } catch {
      res.status(503).json({ ok: false, database: 'down' })
    }
  })

  // Responses carry personal data: never cache them.
  app.use('/api', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next() })
  app.use('/api', sameOrigin)
  app.use('/api', loadSession)

  app.use('/api/auth', authRouter())
  app.use('/api/me', guard('MEMBER'), meRouter())
  app.use('/api/admin', guard('ADMIN'), adminRouter())

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found', code: 'NOT_FOUND' }))

  // When STATIC_DIR points at the Vite build output, serve it as the public homepage with SPA fallback.
  // Unset in local dev (Vite serves the frontend on another port and proxies /api here).
  if (process.env.STATIC_DIR) {
    const staticDir = path.resolve(process.env.STATIC_DIR)
    app.use(express.static(staticDir, { index: false, maxAge: '1h' }))
    app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => res.sendFile(path.join(staticDir, 'index.html')))
  }

  // Express 5 forwards rejected promises here. Only errors marked `expose` (HttpError, bad JSON) show their message.
  app.use((err, _req, res, _next) => {
    err = fromDatabaseError(err)
    const status = err.status ?? err.statusCode ?? 500
    if (status >= 500) console.error(err)
    if (!err.expose) return res.status(status).json({ error: status >= 500 ? 'Internal server error' : 'Bad request' })
    res.status(status).json({ error: err.message, code: err.code, ...(err.details && { details: err.details }) })
  })

  return app
}
