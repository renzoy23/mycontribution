// Display formats for API values. The API sends dates as 'YYYY-MM-DD' (calendar dates, shown as-is
// in UTC so they never shift a day) or full ISO timestamps (shown in local time), and money as strings.

// 'Oct 29, 2018'; `upper` gives 'OCT 29, 2018'.
export function formatDate(value, { upper = false } = {}) {
  if (!value) return ''
  const dateOnly = value.length === 10
  const text = new Date(dateOnly ? `${value}T00:00:00Z` : value)
    .toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric', ...(dateOnly && { timeZone: 'UTC' }) })
  return upper ? text.toUpperCase() : text
}

// 'Nov 01, 2026 08:22:03 PM'
export function formatDateTime(value) {
  const d = new Date(value)
  const time = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })
  return `${formatDate(value)} ${time}`
}

// '58,560.00'; null and missing months read as 0.00, like the source table.
export const formatMoney = value => Number(value ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
