// Philippine mobile numbers. Stored as E.164 (+639XXXXXXXXX); shown masked everywhere.

// '0917 123 4567', '+63 917-123-4567', '639171234567', '9171234567' -> '+639171234567'; anything else -> null.
export function normalizePhMobile(input) {
  const digits = String(input ?? '').replace(/[\s\-().]/g, '')
  const match = /^(?:\+?63|0)?(9\d{9})$/.exec(digits)
  return match ? `+63${match[1]}` : null
}

// '+639171234567' -> '+63***12****7' (the same shape the PIN screen shows).
export function maskMobile(e164) {
  if (!e164) return null
  return `+63***${e164.slice(6, 8)}****${e164.slice(-1)}`
}
