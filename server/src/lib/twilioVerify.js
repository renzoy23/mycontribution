import twilio from 'twilio'
import { config } from '../config.js'

// Twilio Verify (SMS_DRIVER=twilio): Twilio generates the 6-digit code, texts it and checks it, so the
// code never reaches this server. Our own limits (GET PIN wait, hourly/daily caps, 5 attempts) still apply
// in services/otp.js. The text's wording comes from the Verify Service's settings in the Twilio console:
// name the service "DemoPortal" and never SSS or My.SSS.
//
// `send` and `check` are methods on an object so tests can replace them.

let service
function verifyService() {
  const { accountSid, authToken, verifyServiceSid } = config.sms.twilio
  service ??= twilio(accountSid, authToken, { timeout: 10_000 }).verify.v2.services(verifyServiceSid)
  return service
}

// Twilio error codes that mean the code can no longer be checked: no pending verification
// (expired, already approved or cancelled) and too many checks against it.
const GONE = new Set([20404, 60202])

export class VerifyGoneError extends Error {}
// Twilio's own cap on texts to one number (5 in 10 minutes).
export class VerifyLimitError extends Error {}

export const twilioVerify = {
  async send(to) {
    try {
      await verifyService().verifications.create({ to, channel: 'sms' })
    } catch (err) {
      if (err.code === 60203) throw new VerifyLimitError(err.message)
      throw err
    }
  },

  // true when Twilio approves the code, false for a wrong code.
  async check(to, code) {
    try {
      const result = await verifyService().verificationChecks.create({ to, code })
      return result.status === 'approved'
    } catch (err) {
      if (GONE.has(err.code)) throw new VerifyGoneError(err.message)
      throw err
    }
  },
}
