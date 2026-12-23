import { config } from '../config.js'

// Sends one text. Pick the driver with SMS_DRIVER in server/.env:
//   console  (default) prints the text in the API terminal; nothing is sent. For building and demos.
//   memory   keeps texts in `sentMessages`; used by the tests.
//   twilio   Twilio Verify: handled in services/otp.js via lib/twilioVerify.js, not here.
//   smsgate  SMS Gateway for Android (https://sms-gate.app) on your own phone. With the app's
//            "Local server" on, set SMSGATE_URL=http://<phone-ip>:8080/message plus the username and
//            password the app shows. Texts go out from that phone's SIM.
// Texts must never mention SSS or My.SSS.

export const sentMessages = []
export const memoryDriver = { failNext: false } // tests: make the next send fail

export async function sendSms(to, text) {
  const { driver } = config.sms

  if (driver === 'memory') {
    if (memoryDriver.failNext) {
      memoryDriver.failNext = false
      throw new Error('memory driver: simulated failure')
    }
    sentMessages.push({ to, text, at: new Date() })
    return
  }

  if (driver === 'console') {
    console.log(`[SMS to ${to}] ${text}`)
    return
  }

  const { url, username, password } = config.sms.smsgate
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}` },
    body: JSON.stringify({ textMessage: { text }, phoneNumbers: [to] }),
    signal: AbortSignal.timeout(10_000),
  })
  if (!res.ok) throw new Error(`SMS gateway answered ${res.status}: ${(await res.text()).slice(0, 200)}`)
}
