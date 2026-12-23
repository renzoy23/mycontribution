import React, { useContext, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { formatDateTime } from '../lib/format'
import { AdminContext, useForm } from './hooks'
import { Alert, Badge, Button, Field, TempPasswordNotice } from './ui'

// Status actions available from each status.
const actions = {
  ACTIVE: [['LOCKED', 'Lock', 'secondary'], ['DISABLED', 'Disable', 'danger']],
  LOCKED: [['ACTIVE', 'Unlock', 'primary'], ['DISABLED', 'Disable', 'danger']],
  DISABLED: [['ACTIVE', 'Re-enable', 'primary']],
}
const confirmText = {
  LOCKED: 'Lock this account? It is signed out everywhere and cannot sign in until unlocked.',
  DISABLED: 'Disable this account? It is signed out everywhere and cannot sign in until re-enabled.',
  ACTIVE: null,
}

// Details and admin actions for one login account: email, lock/unlock/disable, reset password.
// `onChanged(user)` lets the parent refresh. Your own account only gets the email form.
export default function AccountPanel({ user, onChanged, showMemberLink = true }) {
  const me = useContext(AdminContext)
  const self = user.id === me.id
  const [temporaryPassword, setTemporaryPassword] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [reason, setReason] = useState('')
  const emailForm = useForm({ email: user.email ?? '' })

  async function run(key, action, success) {
    setBusy(key)
    setError('')
    setNotice('')
    try {
      const result = await action()
      setNotice(success)
      onChanged?.(result.user ?? result)
      return result
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  const setStatus = status => {
    if (confirmText[status] && !window.confirm(confirmText[status])) return
    run(status, () => api(`/admin/users/${user.id}/status`, { method: 'POST', body: { status, reason: reason || undefined } }),
      { ACTIVE: 'Account is active.', LOCKED: 'Account locked.', DISABLED: 'Account disabled.' }[status])
      .then(done => { if (done) setReason('') })
  }

  const resetPassword = async () => {
    if (!window.confirm(`Issue a new temporary password for ${user.username}? Their current password stops working and they are signed out.`)) return
    const result = await run('reset', () => api(`/admin/users/${user.id}/reset-password`, { method: 'POST' }), '')
    if (result) setTemporaryPassword(result.temporaryPassword)
  }

  const saveEmail = e => {
    e.preventDefault()
    emailForm.submit(async v => {
      const updated = await api(`/admin/users/${user.id}`, { method: 'PATCH', body: { email: v.email } })
      setNotice('Email saved.')
      onChanged?.(updated)
    })
  }

  return <div className="space-y-5">
    <dl className="grid gap-x-6 gap-y-3 text-[13.5px] sm:grid-cols-2 xl:grid-cols-3">
      {[
        ['Username', <span key="u" className="font-semibold">{user.username}</span>],
        ['Role', <Badge key="r" value={user.role} />],
        ['Status', <Badge key="s" value={user.status} />],
        ['Password', user.mustChangePassword ? 'Temporary — must be changed at next sign-in' : 'Set by the user'],
        ['Last sign-in', user.lastLoginAt ? formatDateTime(user.lastLoginAt) : 'Never'],
        ['Failed attempts', user.failedAttempts ?? 0],
        ...(showMemberLink && user.member ? [['Member record', <Link key="m" to={`/admin/members/${user.member.id}`} className="text-[#2a5ab0] hover:underline">{user.member.name} ({user.member.memberNo})</Link>]] : []),
      ].map(([label, value]) => <div key={label}><dt className="text-[11.5px] font-semibold uppercase tracking-wide text-[#6b7280]">{label}</dt><dd className="mt-0.5">{value}</dd></div>)}
    </dl>

    <TempPasswordNotice username={user.username} password={temporaryPassword} />
    <Alert tone="success">{notice}</Alert>
    <Alert>{error}</Alert>

    <form onSubmit={saveEmail} noValidate className="flex flex-wrap items-end gap-3">
      <Field label="Account email" type="email" className="w-full max-w-sm" {...emailForm.field('email')} />
      <Button type="submit" tone="secondary" busy={emailForm.busy}>Save email</Button>
      {emailForm.error && !emailForm.errors.email && <Alert>{emailForm.error}</Alert>}
    </form>

    {self
      ? <Alert tone="info">This is your own account. Use Change password in the top bar; status changes and resets must be done by another admin.</Alert>
      : <div className="space-y-3 border-t border-[#edf0f5] pt-5">
          <Field label="Reason (optional, saved in the audit log)" name="status-reason" value={reason} onChange={setReason} className="max-w-xl" />
          <div className="flex flex-wrap gap-2">
            {actions[user.status].map(([status, label, tone]) => <Button key={status} tone={tone} busy={busy === status} onClick={() => setStatus(status)}>{label}</Button>)}
            <Button tone="secondary" busy={busy === 'reset'} onClick={resetPassword}>Reset password</Button>
          </div>
          <p className="text-[12px] text-[#6b7280]">Resetting also unlocks a locked account. A disabled account stays disabled until re-enabled.</p>
        </div>}

    <OtpSettings user={user} self={self} onChanged={onChanged} />
  </div>
}

// Sign-in PIN by SMS for this account. The full number is never shown, only the masked one.
function OtpSettings({ user, self, onChanged }) {
  const otp = user.otp
  const [mobile, setMobile] = useState('')
  const [fieldError, setFieldError] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState('')

  async function save(key, body, success) {
    setBusy(key)
    setFieldError('')
    setError('')
    setNotice('')
    try {
      const updated = await api(`/admin/users/${user.id}/otp`, { method: 'PUT', body })
      setNotice(success)
      setMobile('')
      onChanged?.(updated)
    } catch (err) {
      const field = err.details?.find(d => d.field === 'mobile')
      if (field) setFieldError(field.message)
      else setError(err.message)
    } finally {
      setBusy('')
    }
  }

  const state = otp.enabled ? (otp.required ? 'Required for this role' : 'On') : 'Off'
  const number = otp.mobileMasked
    ? <span>{otp.mobileMasked} {otp.verified
        ? <Badge value="ACTIVE" label="Confirmed" />
        : <span className="text-[12px] text-[#8a5300]">not confirmed yet: confirmed by the first PIN they enter</span>}</span>
    : 'No number'

  return <section className="space-y-3 border-t border-[#edf0f5] pt-5">
    <h3 className="text-[14px] font-semibold text-[#1f2a4d]">Two-step verification (PIN by SMS)</h3>
    <dl className="grid gap-x-6 gap-y-2 text-[13.5px] sm:grid-cols-2">
      <div><dt className="text-[11.5px] font-semibold uppercase tracking-wide text-[#6b7280]">Sign-in PIN</dt><dd className="mt-0.5">{state}</dd></div>
      <div><dt className="text-[11.5px] font-semibold uppercase tracking-wide text-[#6b7280]">Texts go to</dt><dd className="mt-0.5">{number}</dd></div>
    </dl>
    {otp.available === false && <Alert tone="info">Sign-in PINs are switched off for everyone right now. Numbers and settings saved here take effect when they are switched back on.</Alert>}
    <Alert tone="success">{notice}</Alert>
    <Alert>{error}</Alert>

    {self
      ? <Alert tone="info">To change your own number, use <a href="/setup-otp" className="font-semibold underline">Two-step verification</a> in the top bar; it confirms the new number with a PIN right away.</Alert>
      : <>
          <form noValidate onSubmit={e => { e.preventDefault(); save('number', { mobile }, 'Number saved. It is confirmed when they first sign in with a PIN.') }}
            className="flex flex-wrap items-end gap-3">
            <Field label={otp.mobileMasked ? 'New mobile number' : 'Mobile number'} name={`otp-mobile-${user.id}`} value={mobile} onChange={setMobile}
              placeholder="0917 123 4567" inputMode="tel" error={fieldError} className="w-full max-w-xs" />
            <Button type="submit" tone="secondary" busy={busy === 'number'} disabled={!mobile.trim()}>Save number</Button>
            {otp.contactMobileMasked && <Button tone="secondary" busy={busy === 'contact'}
              onClick={() => save('contact', { useContactMobile: true }, 'Contact mobile saved as the PIN number.')}>
              Use contact mobile ({otp.contactMobileMasked})
            </Button>}
          </form>
          <div className="flex flex-wrap gap-2">
            {!otp.required && <Button tone={otp.enabled ? 'secondary' : 'primary'} busy={busy === 'toggle'} disabled={!otp.mobileMasked}
              onClick={() => save('toggle', { enabled: !otp.enabled }, otp.enabled ? 'Sign-in PINs turned off.' : 'Sign-in PINs turned on.')}>
              {otp.enabled ? 'Turn sign-in PINs off' : 'Turn sign-in PINs on'}
            </Button>}
            {otp.mobileMasked && <Button tone="danger" busy={busy === 'remove'}
              onClick={() => window.confirm(`Remove ${user.username}'s PIN number?${otp.required ? ' They will be asked to register one at their next sign-in.' : ''}`)
                && save('remove', { mobile: null }, 'Number removed.')}>
              Remove number
            </Button>}
          </div>
          <p className="text-[12px] text-[#6b7280]">
            {otp.required
              ? 'This role always needs a sign-in PIN. Without a number they register their own at next sign-in.'
              : 'When on, they get a PIN by SMS after their password every time they sign in.'}
          </p>
        </>}
  </section>
}
