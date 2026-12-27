import { config } from './config.js'
import { createApp } from './app.js'
import { prisma } from './db.js'
import { pruneExpiredSessions } from './lib/session.js'
import { pruneExpiredChallenges } from './services/otp.js'

// Dev: loopback only — browsers reach the API through Vite's /api proxy.
// Prod (single-origin deploy): bind all interfaces so the container's platform (App Runner, etc.) can route to us.
const host = config.isProduction ? '0.0.0.0' : '127.0.0.1'
const server = createApp().listen(config.port, host, () => {
  console.log(`API listening on http://${host}:${config.port}`)
})

const prune = () => Promise.all([pruneExpiredSessions(prisma), pruneExpiredChallenges(prisma)])
  .catch(err => console.error('Session cleanup failed:', err))
if (config.sms.driver === 'console') console.log('SMS_DRIVER=console: sign-in PINs are printed here, not texted.')
prune()
setInterval(prune, 60 * 60_000).unref()

async function shutdown() {
  server.close()
  await prisma.$disconnect()
  process.exit(0)
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
