import React, { useState } from 'react'
import AuthLayout, { FormAlert, inputClass, primaryButtonClass } from './AuthLayout'
import { api, homeFor, signOut, useApi } from '../lib/api'

const MIN_LENGTH = 12 // matches the server's rule; the server re-checks everything

// Required after an admin creates or resets an account, and when a password expires.
// Also reachable voluntarily from the portal.
export default function ChangePassword() {
  const { data: me } = useApi('/auth/me') // signed out -> /login
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' })
  const [fieldErrors, setFieldErrors] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const set = name => e => setForm(f => ({ ...f, [name]: e.target.value }))

  async function onSubmit(e) {
    e.preventDefault()
    setError('')
    const errors = {}
    if (form.newPassword.length < MIN_LENGTH) errors.newPassword = `Use at least ${MIN_LENGTH} characters.`
    else if (form.newPassword !== form.confirm) errors.confirm = "The passwords don't match."
    setFieldErrors(errors)
    if (Object.keys(errors).length) return

    setBusy(true)
    try {
      const updated = await api('/auth/change-password', {
        method: 'POST', body: { currentPassword: form.currentPassword, newPassword: form.newPassword },
      })
      window.location.assign(homeFor(updated))
    } catch (err) {
      if (err.status === 401) return window.location.replace('/login')
      const fromServer = Object.fromEntries((err.details ?? []).map(d => [d.field, d.message]))
      setFieldErrors(fromServer)
      setError(Object.keys(fromServer).length ? '' : err.message)
      setBusy(false)
    }
  }

  if (!me) return <AuthLayout><p role="status" className="text-center text-[13px] text-ink">Loading…</p></AuthLayout>

  const field = (name, label, autoComplete) => <label className="block">
    <span className="mb-1 block text-[13px] text-ink">{label}</span>
    <input type="password" name={name} autoComplete={autoComplete} required value={form[name]} onChange={set(name)}
      aria-invalid={Boolean(fieldErrors[name])} aria-describedby={fieldErrors[name] ? `${name}-error` : undefined} className={inputClass} />
    {fieldErrors[name] && <span id={`${name}-error`} className="mt-1 block text-[12px] text-[#c0392b]">{fieldErrors[name]}</span>}
  </label>

  return (
    <AuthLayout>
      <h1 className="mb-2 text-[17px] font-semibold text-ink">{me.passwordChangeRequired ? 'Set a new password' : 'Change your password'}</h1>
      <p className="mb-6 text-[13px] leading-5 text-ink">
        {me.passwordChangeRequired ? 'Your password is temporary or has expired. Choose a new one to continue.' : `Signed in as ${me.username}.`}
      </p>

      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <FormAlert>{error}</FormAlert>
        {field('currentPassword', me.passwordChangeRequired ? 'Temporary password' : 'Current password', 'current-password')}
        {field('newPassword', 'New password', 'new-password')}
        {field('confirm', 'Confirm new password', 'new-password')}
        <p className="text-[12px] leading-5 text-[#5a5a5a]">At least {MIN_LENGTH} characters, and not containing your username.</p>
        <button type="submit" disabled={busy} className={primaryButtonClass}>{busy ? 'Saving…' : 'Save password'}</button>
      </form>

      <div className="mt-6 flex justify-center gap-6 text-[13px]">
        {!me.passwordChangeRequired && <a href={homeFor(me)} className="text-brand hover:underline">Back</a>}
        <button type="button" onClick={signOut} className="text-brand hover:underline">Sign out</button>
      </div>
    </AuthLayout>
  )
}
