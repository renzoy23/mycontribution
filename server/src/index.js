import { config } from './config.js'
import { createApp } from './app.js'
import { prisma } from './db.js'
import { pruneExpiredSessions } from './lib/session.js'
import { pruneExpiredChallenges } from './services/otp.js'

// Bound to loopback only: browsers reach the API through Vite's /api proxy, never directly.
const server = createApp().listen(config.port, '127.0.0.1', () => {
  console.log(`API listening on http://127.0.0.1:${config.port}`)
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
