import React, { useEffect, useState } from 'react'
import AuthLayout, { FormAlert, inputClass, primaryButtonClass } from './AuthLayout'
import { api, homeFor } from '../lib/api'

// Why the PIN step sent the user back here (/login?notice=…).
const notices = {
  'otp-ended': 'Your sign-in step ended. Please sign in again.',
  'otp-too-many': 'Too many incorrect PINs. Please sign in again.',
}

// DemoPortal sign-in. Accounts are created by an administrator; there is no self-registration.
// When the account uses sign-in PINs, a correct password leads to /login/verify.
export default function Login() {
  const [form, setForm] = useState({ username: '', password: '' })
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(() => notices[new URLSearchParams(window.location.search).get('notice')] ?? '')
  const [busy, setBusy] = useState(false)

  // Already signed in: skip the form.
  useEffect(() => {
    api('/auth/me').then(me => window.location.replace(homeFor(me)), () => {})
  }, [])

  const set = name => e => setForm(f => ({ ...f, [name]: e.target.value }))

  async function onSubmit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const result = await api('/auth/login', { method: 'POST', body: form })
      window.location.assign(result.otpRequired ? '/login/verify' : homeFor(result))
    } catch (err) {
      setError(err.message)
      setForm(f => ({ ...f, password: '' }))
      setBusy(false)
    }
  }

  return (
    <AuthLayout>
      <h1 className="mb-6 text-[15px] text-ink">Sign-in to your account.</h1>

      <form onSubmit={onSubmit} className="space-y-4">
        <FormAlert>{error}</FormAlert>
        <label className="block">
          <span className="sr-only">Username</span>
          <input type="text" name="username" autoComplete="username" placeholder="Username" required
            value={form.username} onChange={set('username')} aria-invalid={Boolean(error)} className={inputClass} />
        </label>

        <div>
          <div className="mb-1 text-right">
            <button type="button" onClick={() => setNotice('Ask your administrator to reset your password.')} className="text-[13px] text-brand hover:underline">Forgot Password?</button>
          </div>
          <label className="block">
            <span className="sr-only">Password</span>
            <input type="password" name="password" autoComplete="current-password" placeholder="Password" required
              value={form.password} onChange={set('password')} aria-invalid={Boolean(error)} className={inputClass} />
          </label>
        </div>

        <button type="submit" disabled={busy} className={primaryButtonClass}>{busy ? 'Signing in…' : 'Sign In'}</button>
      </form>

      <div className="mt-4"><FormAlert tone="info">{notice}</FormAlert></div>

      <div className="mt-6 space-y-3 text-center text-[13px] text-ink">
        <p>No account yet? Ask your administrator to create one.</p>
        <p>Explore the <a href="/" className="text-brand hover:underline">homepage</a></p>
      </div>
    </AuthLayout>
  )
}
