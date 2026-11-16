import { createContext, useEffect, useState } from 'react'

// The signed-in admin (GET /api/auth/me), provided by AdminLayout.
export const AdminContext = createContext(null)

// Form state plus server error mapping. `submit(action)` runs an API call; a 400/409 with `details`
// puts each message under its field (keyed by the server's field path), anything else in `error`.
export function useForm(initial) {
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const field = name => ({
    name, value: values[name] ?? '', error: errors[name],
    onChange: value => setValues(v => ({ ...v, [name]: value })),
  })

  async function submit(action) {
    setBusy(true)
    setErrors({})
    setError('')
    try {
      return await action(values)
    } catch (err) {
      if (err.status === 401) return void window.location.replace('/login')
      const byField = Object.fromEntries((err.details ?? []).map(d => [d.field, d.message]))
      setErrors(byField)
      setError(Object.keys(byField).length ? err.message || 'Please check the highlighted fields.' : err.message)
      return undefined
    } finally {
      setBusy(false)
    }
  }

  const reset = next => { setValues(next); setErrors({}); setError('') }
  return { values, setValues, errors, error, busy, field, submit, reset }
}

// `value`, settled for `ms` (for search boxes).
export function useDebounced(value, ms = 300) {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setSettled(value), ms)
    return () => clearTimeout(id)
  }, [value, ms])
  return settled
}

// Turns a values object into a query string, skipping empty values.
export const query = params => {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null)).toString()
  return qs ? `?${qs}` : ''
}
