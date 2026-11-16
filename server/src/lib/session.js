import { createHash, randomBytes } from 'node:crypto'
import { config } from '../config.js'

const MINUTE = 60_000
const { cookieName, idleMinutes, maxHours } = config.session

// The browser holds a random token; the database holds only its SHA-256, so a leaked table can't be replayed.
export const hashToken = token => createHash('sha256').update(token).digest('hex')

export const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: config.isProduction,
  path: '/api',
}

// Idle timeout slides with activity but never past the absolute limit from sign-in.
export function nextExpiry(createdAt, now = new Date()) {
  return new Date(Math.min(now.getTime() + idleMinutes * MINUTE, createdAt.getTime() + maxHours * 60 * MINUTE))
}

// Returns the raw token; set the cookie only after the surrounding transaction commits.
export async function createSession(db, req, userId) {
  const token = randomBytes(32).toString('base64url')
  const now = new Date()
  await db.session.create({
    data: {
      id: hashToken(token), userId, createdAt: now, expiresAt: nextExpiry(now, now),
      ip: req.ip, userAgent: req.get('user-agent')?.slice(0, 255),
    },
  })
  return token
}

export const setSessionCookie = (res, token) => res.cookie(cookieName, token, cookieOptions)

export const clearSessionCookie = res => res.clearCookie(cookieName, cookieOptions)

export const pruneExpiredSessions = db => db.session.deleteMany({ where: { expiresAt: { lt: new Date() } } })
