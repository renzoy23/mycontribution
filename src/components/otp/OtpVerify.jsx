import React, { useEffect, useState } from 'react'
import { api, homeFor } from '../../lib/api'
import { formatClock, useTick } from '../../lib/useTick'
import { CodeInput, InfoBanner, Message, OtpLayout, PinCard, pinButton } from './OtpUi'

// /login/verify: second sign-in step after a correct password. Pick the option, tap GET PIN, enter
// the 6-digit PIN that was texted. The step lives in an httpOnly cookie, so a reload resumes it.
export default function OtpVerify() {
  const [view, setView] = useState(null)     // challenge state from the server
  const [offset, setOffset] = useState(0)    // server clock minus browser clock
  const [mode, setMode] = useState('options') // 'options' | 'pin'
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState('')
  const now = useTick(500) + offset

  const accept = v => {
    setView(v)
    setOffset(new Date(v.serverTime).getTime() - Date.now())
  }
  const startOver = notice => window.location.replace(`/login?notice=${notice}`)

  // Resume the step (e.g. after a reload); without one, go back to sign-in.
  useEffect(() => {
    api('/auth/login/otp').then(v => {
      setView(v)
      setOffset(new Date(v.serverTime).getTime() - Date.now())
      if (v.codeSent && new Date(v.codeExpiresAt) > new Date(v.serverTime)) setMode('pin')
    }, () => window.location.replace('/login?notice=otp-ended'))
  }, [])

  const pinLeft = view?.codeExpiresAt ? Math.min(new Date(view.codeExpiresAt).getTime() - now, view.codeLifetimeSeconds * 1000) : 0
  const resendLeft = view?.resendAvailableAt ? new Date(view.resendAvailableAt).getTime() - now : 0

  // The PIN ran out: back to the options card.
  useEffect(() => {
    if (mode === 'pin' && view?.codeSent && pinLeft <= 0) {
      setMode('options')
      setCode('')
      setNotice('Your PIN expired. Tap GET PIN to receive a new one.')
    }
  }, [mode, pinLeft, view])

  async function getPin() {
    setBusy('send')
    setError('')
    setNotice('')
    try {
      accept(await api('/auth/login/otp/send', { method: 'POST' }))
      setMode('pin')
      setCode('')
    } catch (err) {
      if (err.status === 401) return startOver('otp-ended')
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  async function verify(pin = code) {
    if (busy) return
    if (pin.length !== 6) return setError('Enter the 6-digit PIN.')
    setBusy('verify')
    setError('')
    try {
      const me = await api('/auth/login/otp/verify', { method: 'POST', body: { code: pin } })
      window.location.assign(homeFor(me))
    } catch (err) {
      if (err.code === 'OTP_TOO_MANY') return startOver('otp-too-many')
      if (err.status === 401 && err.code !== 'OTP_INVALID') return startOver('otp-ended')
      if (err.code === 'OTP_EXPIRED') {
        setMode('options')
        setNotice(err.message)
      } else setError(err.message)
      setCode('')
      setBusy('')
    }
  }

  async function backToSignIn() {
    await api('/auth/login/otp/cancel', { method: 'POST' }).catch(() => {})
    window.location.assign('/login')
  }

  const footer = <>
    If your mobile number has changed, contact your administrator to update it.{' '}
    <button type="button" onClick={backToSignIn} className="text-[#0d6efd] hover:underline">Back to sign in</button>
  </>

  return <OtpLayout title="One-Time PIN" footer={footer}>
    <InfoBanner>Select ONE (1) option and tap GET PIN to proceed.</InfoBanner>

    <div className={mode === 'pin' ? 'mt-3' : 'mt-14 sm:mt-[166px]'}>
      {!view
        ? <p role="status" className="text-center text-[14px] text-[#5a6478]">Loading…</p>
        : mode === 'options'
          ? <PinCard header>
              <p className="mt-3 text-center text-[17px] font-medium">One-Time PIN via SMS</p>
              <p className="mb-9 text-center text-[16px] tracking-wide">{view.sentTo}</p>
              <button type="button" onClick={getPin} disabled={busy === 'send' || resendLeft > 0} className={pinButton.get}>
                {busy === 'send' ? 'Sending…' : resendLeft > 0 ? `Get PIN (${formatClock(resendLeft)})` : 'Get PIN'}
              </button>
            </PinCard>
          : <PinCard ring={pinLeft / (view.codeLifetimeSeconds * 1000)}>
              <p className="mt-2 text-center text-[17px]" aria-label={`PIN expires in ${formatClock(pinLeft)}`}>{formatClock(pinLeft)}</p>
              <p className="text-center text-[17px] font-medium">One-Time PIN via SMS</p>
              <p className="mb-9 text-center text-[16px] tracking-wide">{view.sentTo}</p>
              <button type="button" onClick={() => { setMode('options'); setError('') }} className={pinButton.back}>Return to options</button>
              <form onSubmit={e => { e.preventDefault(); verify() }}>
                <p className="mx-auto mt-2 max-w-[240px] text-center text-[15.5px] leading-[28px]">Enter the 6-digit PIN we sent to your phone</p>
                <div className="mb-5 mt-1"><CodeInput value={code} onChange={setCode} onComplete={verify} invalid={Boolean(error)} disabled={busy === 'verify'} /></div>
                <button type="submit" disabled={busy === 'verify'} className={pinButton.primary}>{busy === 'verify' ? 'Checking…' : 'Log in'}</button>
              </form>
            </PinCard>}
    </div>

    <Message>{error}</Message>
    <Message tone="info">{notice}</Message>
  </OtpLayout>
}
