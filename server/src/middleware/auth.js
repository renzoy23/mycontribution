import { config } from '../config.js'
import { prisma } from '../db.js'
import { parseCookies } from '../lib/cookies.js'
import { HttpError } from '../lib/errors.js'
import { clearSessionCookie, hashToken, nextExpiry } from '../lib/session.js'
import { otpSetupRequired } from '../services/otp.js'

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

export const passwordExpiresAt = user => new Date(user.passwordChangedAt.getTime() + config.auth.passwordMaxAgeDays * DAY)

// True when the user must set a new password before using anything except /api/auth.
export const passwordChangeRequired = (user, now = new Date()) => user.mustChangePassword || passwordExpiresAt(user) <= now

// Runs on every /api request. Sets req.user and req.session when the cookie names a live session
// of an ACTIVE user; otherwise leaves them unset (and clears a stale cookie).
export async function loadSession(req, res, next) {
  const token = parseCookies(req.headers.cookie)[config.session.cookieName]
  if (!token) return next()

  const id = hashToken(token)
  const session = await prisma.session.findUnique({
    where: { id },
    include: { user: { include: { member: { select: { id: true, memberNo: true, lastName: true, firstName: true, middleName: true, suffix: true } } } } },
  })
  const now = new Date()

  if (!session || session.expiresAt <= now || session.user.status !== 'ACTIVE') {
    if (session) await prisma.session.deleteMany({ where: { id } })
    clearSessionCookie(res)
    return next()
  }

  // Slide the idle timeout, writing at most once a minute.
  const expiresAt = nextExpiry(session.createdAt, now)
  if (expiresAt - session.expiresAt > MINUTE) await prisma.session.update({ where: { id }, data: { expiresAt } })

  req.session = session
  req.user = session.user
  next()
}

export function requireAuth(req, _res, next) {
  if (!req.user) throw new HttpError(401, 'Please sign in.', 'UNAUTHENTICATED')
  next()
}

export function requirePasswordCurrent(req, _res, next) {
  if (passwordChangeRequired(req.user)) throw new HttpError(403, 'You must change your password first.', 'PASSWORD_CHANGE_REQUIRED')
  next()
}

export const requireRole = role => (req, _res, next) => {
  if (req.user?.role !== role) throw new HttpError(403, 'You do not have access to this.', 'FORBIDDEN')
  next()
}

// A role that requires sign-in PINs must have a confirmed number before using anything but /api/auth.
export function requireOtpReady(req, _res, next) {
  if (otpSetupRequired(req.user)) throw new HttpError(403, 'Set up two-step verification first.', 'OTP_SETUP_REQUIRED')
  next()
}

// The full guard for a route group: signed in, password current, PIN number set up if required, right role.
export const guard = role => [requireAuth, requirePasswordCurrent, requireOtpReady, requireRole(role)]
