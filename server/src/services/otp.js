import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import { config } from '../config.js'
import { prisma } from '../db.js'
import { audit } from '../lib/audit.js'
import { HttpError } from '../lib/errors.js'
import { maskMobile } from '../lib/phone.js'
import { sendSms } from '../lib/sms.js'
import { VerifyGoneError, VerifyLimitError, twilioVerify } from '../lib/twilioVerify.js'

// Sign-in PINs by SMS. A challenge row is one pending PIN step:
//   LOGIN  after a correct password, before any session exists (browser holds the dp_otp cookie)
//   ENROLL an admin confirming their own new number while signed in
// The PIN is only texted when the user taps GET PIN, and only SHA-256(challenge id + PIN) is stored.
// With SMS_DRIVER=twilio, Twilio Verify makes and checks the PIN; code_hash then only marks that one was sent.

const { otp } = config
const viaTwilioVerify = () => config.sms.driver === 'twilio'
const TWILIO_VERIFY_SENT = 'twilio-verify'
const sha256 = text => createHash('sha256').update(text).digest('hex')
const pinHash = (challengeId, pin) => sha256(`${challengeId}:${pin}`)
const minutes = n => n * 60_000

export const otpRequiredForRole = role => otp.enabled && otp.requiredRoles.includes(role)
export const otpApplies = user => otp.enabled && (user.otpEnabled || otpRequiredForRole(user.role))
// The role needs OTP but no number has been confirmed yet (admins fix this on /setup-otp).
export const otpSetupRequired = user => otpRequiredForRole(user.role) && !user.otpMobileVerifiedAt

// Status block for /api/auth/me and the admin account views.
export const otpStatus = user => ({
  available: otp.enabled,
  enabled: otpApplies(user),
  required: otpRequiredForRole(user.role),
  mobileMasked: maskMobile(user.otpMobile),
  verified: Boolean(user.otpMobileVerifiedAt),
  setupRequired: otpSetupRequired(user),
})

// LOGIN challenge for `user`; returns the raw token for the dp_otp cookie.
export async function startLoginChallenge(req, user) {
  const token = randomBytes(32).toString('base64url')
  await prisma.$transaction([
    prisma.otpChallenge.deleteMany({ where: { userId: user.id, purpose: 'LOGIN' } }),
    prisma.otpChallenge.create({
      data: { id: sha256(token), userId: user.id, purpose: 'LOGIN', mobile: user.otpMobile, expiresAt: new Date(Date.now() + minutes(otp.stepMinutes)), ip: req.ip },
    }),
  ])
  return token
}

export const findLoginChallenge = token => (token ? prisma.otpChallenge.findUnique({ where: { id: sha256(token) }, include: { user: true } }) : null)

// ENROLL challenge for a signed-in admin's new number. Keeps the GET PIN wait across "use a different number".
export async function startEnrollChallenge(req, user, mobile) {
  const previous = await prisma.otpChallenge.findFirst({ where: { userId: user.id, purpose: 'ENROLL' } })
  return prisma.$transaction(async tx => {
    await tx.otpChallenge.deleteMany({ where: { userId: user.id, purpose: 'ENROLL' } })
    return tx.otpChallenge.create({
      data: {
        id: sha256(randomBytes(32).toString('hex')), userId: user.id, purpose: 'ENROLL', mobile,
        expiresAt: new Date(Date.now() + minutes(otp.stepMinutes)), lastSentAt: previous?.lastSentAt ?? null, ip: req.ip,
      },
    })
  })
}

export const findEnrollChallenge = userId => prisma.otpChallenge.findFirst({ where: { userId, purpose: 'ENROLL' } })

export function assertLive(challenge) {
  if (!challenge || challenge.expiresAt <= new Date()) {
    throw new HttpError(401, 'This sign-in step has expired. Please sign in again.', 'OTP_SESSION_EXPIRED')
  }
}

// What the PIN screen needs. serverTime lets the browser run its countdowns against the server's clock.
export const challengeView = c => ({
  method: 'SMS',
  sentTo: maskMobile(c.mobile),
  expiresAt: c.expiresAt,
  codeSent: Boolean(c.codeHash),
  codeExpiresAt: c.codeExpiresAt,
  codeLifetimeSeconds: otp.codeMinutes * 60,
  resendAvailableAt: c.lastSentAt ? new Date(c.lastSentAt.getTime() + otp.resendSeconds * 1000) : null,
  attemptsLeft: Math.max(0, otp.maxAttempts - c.attempts),
  serverTime: new Date(),
})

const countSends = (userId, since) => prisma.auditLog.count({
  where: { action: 'OTP_SENT', entity: 'User', entityId: String(userId), createdAt: { gte: since } },
})

// Generates a PIN and texts it. Enforces the GET PIN wait and the per-account hourly/daily limits.
// A failed text doesn't use up the wait or the limits.
export async function sendPin(req, challenge) {
  const now = new Date()
  const waitUntil = challenge.lastSentAt && new Date(challenge.lastSentAt.getTime() + otp.resendSeconds * 1000)
  if (waitUntil && waitUntil > now) {
    const seconds = Math.ceil((waitUntil - now) / 1000)
    throw new HttpError(429, `Please wait ${seconds} seconds before requesting a new PIN.`, 'OTP_COOLDOWN', [{ field: 'retryAfter', message: String(seconds) }])
  }
  const [lastHour, lastDay] = await Promise.all([
    countSends(challenge.userId, new Date(now - minutes(60))),
    countSends(challenge.userId, new Date(now - minutes(24 * 60))),
  ])
  if (lastHour >= otp.perHour || lastDay >= otp.perDay) {
    throw new HttpError(429, 'Too many PINs have been requested for this account. Please try again later.', 'OTP_LIMIT')
  }

  // Claim the send slot first, so two quick taps can't both text a PIN.
  const claimed = await prisma.otpChallenge.updateMany({
    where: { id: challenge.id, lastSentAt: challenge.lastSentAt },
    data: { lastSentAt: now },
  })
  if (!claimed.count) throw new HttpError(429, 'A PIN was just requested. Please wait a moment.', 'OTP_COOLDOWN')

  // With Twilio Verify, Twilio makes and keeps the PIN; otherwise we make it and text it ourselves.
  const pin = viaTwilioVerify() ? null : String(randomInt(0, 1_000_000)).padStart(6, '0')
  try {
    if (pin) await sendSms(challenge.mobile, `DemoPortal code: ${pin}. Valid for ${otp.codeMinutes} minutes. Never share this code with anyone.`)
    else await twilioVerify.send(challenge.mobile)
  } catch (err) {
    console.error('SMS send failed:', err.message)
    await prisma.otpChallenge.update({ where: { id: challenge.id }, data: { lastSentAt: challenge.lastSentAt } })
    await audit(prisma, req, { actorUserId: challenge.userId, action: 'OTP_SEND_FAILED', entity: 'User', entityId: challenge.userId, after: { sentTo: maskMobile(challenge.mobile) } })
    if (err instanceof VerifyLimitError) throw new HttpError(429, 'Too many PINs have been sent to this number. Please try again later.', 'OTP_LIMIT')
    throw new HttpError(502, "We couldn't send the PIN right now. Please try again in a moment.", 'OTP_SEND_FAILED')
  }

  const codeExpiresAt = new Date(now.getTime() + minutes(otp.codeMinutes))
  return prisma.$transaction(async tx => {
    const updated = await tx.otpChallenge.update({
      where: { id: challenge.id },
      data: {
        codeHash: pin ? pinHash(challenge.id, pin) : TWILIO_VERIFY_SENT, codeExpiresAt, sendCount: { increment: 1 },
        // The step lasts at least as long as the newest PIN.
        expiresAt: codeExpiresAt > challenge.expiresAt ? codeExpiresAt : challenge.expiresAt,
      },
    })
    await audit(tx, req, {
      actorUserId: challenge.userId, action: 'OTP_SENT', entity: 'User', entityId: challenge.userId,
      after: { sentTo: maskMobile(challenge.mobile), purpose: challenge.purpose },
    })
    return updated
  })
}

async function checkWithTwilio(challenge, pin) {
  try {
    return await twilioVerify.check(challenge.mobile, pin)
  } catch (err) {
    if (err instanceof VerifyGoneError) throw new HttpError(400, 'This PIN has expired. Please request a new one.', 'OTP_EXPIRED')
    console.error('PIN check failed:', err.message)
    throw new HttpError(502, "We couldn't check the PIN right now. Please try again in a moment.", 'OTP_CHECK_FAILED')
  }
}

// Checks a PIN. Returns { ok: true } or { ok: false, attemptsLeft }; at 0 attempts left the challenge is deleted.
export async function checkPin(req, challenge, pin) {
  if (!challenge.codeHash) throw new HttpError(400, 'Tap GET PIN to receive a PIN first.', 'OTP_NOT_SENT')
  if (challenge.codeExpiresAt <= new Date()) throw new HttpError(400, 'This PIN has expired. Please request a new one.', 'OTP_EXPIRED')

  const ok = challenge.codeHash === TWILIO_VERIFY_SENT
    ? await checkWithTwilio(challenge, pin)
    : timingSafeEqual(Buffer.from(pinHash(challenge.id, pin)), Buffer.from(challenge.codeHash))
  if (ok) return { ok: true }

  const { attempts } = await prisma.otpChallenge.update({ where: { id: challenge.id }, data: { attempts: { increment: 1 } } })
  await audit(prisma, req, { actorUserId: challenge.userId, action: 'OTP_FAILED', entity: 'User', entityId: challenge.userId, after: { purpose: challenge.purpose, attempts } })
  const attemptsLeft = Math.max(0, otp.maxAttempts - attempts)
  if (!attemptsLeft) await prisma.otpChallenge.deleteMany({ where: { id: challenge.id } })
  return { ok: false, attemptsLeft }
}

export const pruneExpiredChallenges = db => db.otpChallenge.deleteMany({ where: { expiresAt: { lt: new Date() } } })
