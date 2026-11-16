import React, { useEffect, useState } from 'react'
import { api, homeFor, signOut } from '../../lib/api'
import { formatClock, useTick } from '../../lib/useTick'
import { CodeInput, InfoBanner, Message, OtpLayout, PinCard, pinButton } from './OtpUi'

// /setup-otp: an admin registers (or changes) the mobile number that receives their sign-in PINs.
// Required before an admin can use anything else. Members' numbers are set by an admin instead.
export default function SetupOtp() {
  const [status, setStatus] = useState(null) // { otp, pending } from the server, or { blocked }
  const [view, setView] = useState(null)     // pending PIN state
  const [offset, setOffset] = useState(0)
  const [mobile, setMobile] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState('')
  const now = useTick(500) + offset

  const accept = v => {
    setView(v)
    setOffset(new Date(v.serverTime).getTime() - Date.now())
  }

  useEffect(() => {
    api('/auth/otp/setup').then(s => {
      setStatus(s)
      if (s.pending?.codeSent && new Date(s.pending.codeExpiresAt) > new Date(s.pending.serverTime)) {
        setView(s.pending)
        setOffset(new Date(s.pending.serverTime).getTime() - Date.now())
      }
    }, err => {
      if (err.status === 401) window.location.replace('/login')
      else if (err.code === 'PASSWORD_CHANGE_REQUIRED') window.location.replace('/change-password')
      else setStatus({ blocked: err.code === 'FORBIDDEN' ? 'Your sign-in number is managed by your administrator. Contact them to add or change it.' : err.message })
    })
  }, [])

  const pinLeft = view?.codeExpiresAt ? Math.min(new Date(view.codeExpiresAt).getTime() - now, view.codeLifetimeSeconds * 1000) : 0
  const resendLeft = view?.resendAvailableAt ? new Date(view.resendAvailableAt).getTime() - now : 0
  const pinShown = Boolean(view?.codeSent) && pinLeft > 0

  async function run(key, action) {
    setBusy(key)
    setError('')
    setNotice('')
    try {
      return await action()
    } catch (err) {
      if (err.status === 401) return void window.location.replace('/login')
      setError(err.details?.[0]?.field === 'mobile' ? err.details[0].message : err.message)
      if (err.code === 'OTP_TOO_MANY') { setView(null); setCode('') }
    } finally {
      setBusy('')
    }
  }

  const sendTo = e => {
    e.preventDefault()
    run('send', async () => { accept(await api('/auth/otp/setup', { method: 'POST', body: { mobile } })); setCode('') })
  }
  const resend = () => run('send', async () => { accept(await api('/auth/otp/setup/resend', { method: 'POST' })); setCode('') })
  const verify = (pin = code) => {
    if (busy) return
    if (pin.length !== 6) return setError('Enter the 6-digit PIN.')
    run('verify', async () => {
      const me = await api('/auth/otp/setup/verify', { method: 'POST', body: { code: pin } })
      if (status?.otp?.setupRequired) return window.location.assign(homeFor(me))
      setStatus(s => ({ ...s, otp: me.otp }))
      setView(null)
      setMobile('')
      setNotice(`Saved. Sign-in PINs will be texted to ${me.otp.mobileMasked}.`)
    }).then(() => setCode(''))
  }

  const current = status?.otp
  const footer = <>
    PINs are texted to this number every time you sign in. Use a number only you can access.{' '}
    {current?.setupRequired
      ? <button type="button" onClick={signOut} className="text-[#0d6efd] hover:underline">Sign out</button>
      : <a href="/admin" className="text-[#0d6efd] hover:underline">Back to the admin console</a>}
  </>

  return <OtpLayout title="Two-Step Verification" footer={status && !status.blocked ? footer : null}>
    {!status && <p role="status" className="text-center text-[14px] text-[#5a6478]">Loading…</p>}
    {status?.blocked && <>
      <InfoBanner>{status.blocked}</InfoBanner>
      <p className="mt-6 text-center"><button type="button" onClick={signOut} className="text-[#0d6efd] hover:underline">Sign out</button></p>
    </>}

    {status && !status.blocked && <>
      <InfoBanner>
        {current.setupRequired
          ? 'Admin accounts need a mobile number for sign-in PINs. Enter yours and confirm it with the PIN we text you.'
          : `Sign-in PINs are texted to ${current.mobileMasked}. To change the number, enter the new one and confirm it.`}
      </InfoBanner>

      <div className="mt-8">
        {!pinShown
          ? <PinCard header>
              <form onSubmit={sendTo} className="px-3 pb-1 pt-3">
                <label htmlFor="otp-mobile" className="block text-center text-[15px] font-medium">Mobile number</label>
                <input id="otp-mobile" value={mobile} onChange={e => setMobile(e.target.value)} inputMode="tel" autoComplete="tel"
                  placeholder="0917 123 4567" required
                  className="mx-auto mb-5 mt-2 block h-11 w-full rounded border border-[#cfd6e4] px-3 text-center text-[16px] tracking-wide outline-none focus:border-[#2f86c6]" />
                <button type="submit" disabled={busy === 'send' || resendLeft > 0} className={`${pinButton.get} -mx-3 w-[calc(100%+1.5rem)]`}>
                  {busy === 'send' ? 'Sending…' : resendLeft > 0 ? `Send PIN (${formatClock(resendLeft)})` : 'Send PIN'}
                </button>
              </form>
            </PinCard>
          : <PinCard ring={pinLeft / (view.codeLifetimeSeconds * 1000)}>
              <p className="mt-2 text-center text-[17px]">{formatClock(pinLeft)}</p>
              <p className="text-center text-[17px] font-medium">One-Time PIN via SMS</p>
              <p className="mb-6 text-center text-[16px] tracking-wide">{view.sentTo}</p>
              <button type="button" onClick={() => { setView(null); setCode(''); setError('') }} className={pinButton.back}>Use a different number</button>
              <form onSubmit={e => { e.preventDefault(); verify() }}>
                <p className="mx-auto mt-2 max-w-[240px] text-center text-[15.5px] leading-[28px]">Enter the 6-digit PIN we sent to this number</p>
                <div className="mb-3 mt-1"><CodeInput value={code} onChange={setCode} onComplete={verify} invalid={Boolean(error)} disabled={busy === 'verify'} /></div>
                <p className="mb-4 text-center text-[13px]">
                  <button type="button" onClick={resend} disabled={resendLeft > 0 || busy === 'send'} className="text-[#0d6efd] hover:underline disabled:text-[#8a94a8] disabled:no-underline">
                    {resendLeft > 0 ? `Resend PIN in ${formatClock(resendLeft)}` : 'Resend PIN'}
                  </button>
                </p>
                <button type="submit" disabled={busy === 'verify'} className={pinButton.primary}>{busy === 'verify' ? 'Checking…' : 'Confirm'}</button>
              </form>
            </PinCard>}
      </div>
      <Message>{error}</Message>
      <Message tone="info">{notice}</Message>
    </>}
  </OtpLayout>
}
