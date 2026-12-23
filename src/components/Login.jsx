import React, { useEffect, useState } from 'react'
import AuthLayout, { FormAlert, inputClass, linkClass, primaryButtonClass } from './AuthLayout'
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
      <h1 className="mb-10 text-[15px] text-[#333]">Sign-in to your account.</h1>

      <form onSubmit={onSubmit}>
        {error && <div className="mb-4"><FormAlert>{error}</FormAlert></div>}
        <label className="block">
          <span className="sr-only">User ID</span>
          <input type="text" name="username" autoComplete="username" placeholder="User ID" required
            value={form.username} onChange={set('username')} aria-invalid={Boolean(error)} className={inputClass} />
        </label>

        <div className="mb-2 mt-7 text-right">
          <button type="button" onClick={() => setNotice('Ask your administrator to reset your password.')} className={`text-[12px] ${linkClass}`}>Forgot Password?</button>
        </div>
        <label className="block">
          <span className="sr-only">Password</span>
          <input type="password" name="password" autoComplete="current-password" placeholder="Password" required
            value={form.password} onChange={set('password')} aria-invalid={Boolean(error)} className={inputClass} />
        </label>

        <button type="submit" disabled={busy} className={`mt-[18px] ${primaryButtonClass}`}>{busy ? 'Signing in…' : 'Sign In'}</button>
      </form>

      {notice && <div className="mt-4"><FormAlert tone="info">{notice}</FormAlert></div>}

      <div className="mt-11 space-y-5 text-center text-[14px] text-[#333]">
        {/* No self-registration: "Create now" explains how accounts are made. */}
        <p>No account yet? <button type="button" onClick={() => setNotice('Accounts are created by an administrator. Ask yours to create one for you.')} className={linkClass}>Create now</button></p>
        <p>Explore the <a href="/" className={linkClass}>Citizen&rsquo;s Charter</a></p>
      </div>
    </AuthLayout>
  )
}
