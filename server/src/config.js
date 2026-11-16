// Environment comes from server/.env (loaded by `node --env-file`). Fail fast with a pointer to the fix.
function required(name) {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is not set. Copy server/.env.example to server/.env and fill it in.`)
  return value
}

function number(name, fallback) {
  const value = Number(process.env[name])
  return Number.isFinite(value) && value > 0 ? value : fallback
}

const list = name => (process.env[name] ?? '').split(',').map(s => s.trim().toUpperCase()).filter(Boolean)

const smsDriver = (process.env.SMS_DRIVER || 'console').toLowerCase()
if (!['console', 'memory', 'smsgate'].includes(smsDriver)) throw new Error(`SMS_DRIVER must be console, memory or smsgate (got "${smsDriver}").`)
if (smsDriver === 'smsgate') ['SMSGATE_URL', 'SMSGATE_USERNAME', 'SMSGATE_PASSWORD'].forEach(required)

export const config = {
  databaseUrl: required('DATABASE_URL'),
  port: number('PORT', 4000),
  isProduction: process.env.NODE_ENV === 'production',
  session: {
    cookieName: 'dp_session',
    idleMinutes: number('SESSION_IDLE_MINUTES', 30), // signed out after this long without a request
    maxHours: number('SESSION_MAX_HOURS', 8),        // signed out after this long regardless of activity
  },
  auth: {
    maxFailedLogins: 5,                                  // then the account is LOCKED until an admin unlocks it
    passwordMaxAgeDays: number('PASSWORD_MAX_AGE_DAYS', 180), // then the user must change it before doing anything else
  },
  // Sign-in PIN by SMS. Roles listed here always need it; others only when an admin turns it on.
  otp: {
    requiredRoles: process.env.OTP_REQUIRED_ROLES === undefined ? ['ADMIN'] : list('OTP_REQUIRED_ROLES'),
    codeMinutes: 5,      // a PIN is valid this long
    stepMinutes: 10,     // the whole PIN step after a correct password
    resendSeconds: 60,   // wait between GET PIN taps
    maxAttempts: 5,      // wrong PINs per step
    perHour: 5,          // texts per account
    perDay: 20,
  },
  sms: {
    driver: smsDriver, // console: print to this terminal; memory: tests; smsgate: SMS Gateway for Android
    smsgate: { url: process.env.SMSGATE_URL, username: process.env.SMSGATE_USERNAME, password: process.env.SMSGATE_PASSWORD },
  },
}
