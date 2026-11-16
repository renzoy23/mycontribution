import React, { useRef } from 'react'
import { Info, MessageSquareText, Smartphone } from 'lucide-react'

// Building blocks for the sign-in PIN screens (/login/verify, /setup-otp). Layout follows the
// one-option-card pattern; identity is DemoPortal only, never SSS or My.SSS.

export function OtpLayout({ title, children, footer }) {
  return <div className="min-h-screen bg-[#e9f0f7] px-4 pb-12 pt-10 font-sans text-[#1f1f1f] sm:pt-16">
    <div className="mx-auto max-w-[945px]">
      <div className="mb-6 flex justify-center">
        <a href="/" className="rounded-lg border-2 border-brand bg-white px-3 py-1 text-[17px] font-extrabold tracking-tight text-brand">Demo<span className="text-brand-btn">Portal</span></a>
      </div>
      <h1 className="text-center text-[26px] font-light">{title}</h1>
      <div className="mt-8">{children}</div>
      {footer && <div className="mt-6 text-[15px] leading-[30px] text-[#333]">{footer}</div>}
    </div>
  </div>
}

export function InfoBanner({ children }) {
  return <p className="flex items-center gap-2.5 rounded-md border border-[#b6effb] bg-[#cff4fc] px-5 py-5 text-[16px] text-[#055160] sm:text-[18px]">
    <Info size={20} className="shrink-0" /> {children}
  </p>
}

// Original illustration: phone + message bubble in a gradient circle. `ring` (0..1) draws the
// countdown arc around it.
function PinArt({ ring }) {
  const r = 90
  const c = 2 * Math.PI * r
  return <div className="relative mx-auto h-[188px] w-[188px]">
    {ring !== undefined && <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
      <circle cx="100" cy="100" r={r} fill="none" stroke="#dbe7f3" strokeWidth="6" />
      <circle cx="100" cy="100" r={r} fill="none" stroke="#2f8fe0" strokeWidth="6" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0, Math.min(1, ring)))} className="transition-[stroke-dashoffset] duration-500" />
    </svg>}
    <div className={`absolute flex items-center justify-center overflow-hidden rounded-full border-4 border-white bg-gradient-to-br from-[#eaf4ff] via-[#d6e8fb] to-[#b9d8f6] shadow-[0_4px_14px_rgba(20,70,130,.18)] ${ring !== undefined ? 'inset-[14px]' : 'inset-0'}`}>
      <Smartphone size={78} strokeWidth={1.3} className="text-[#2b5f9e]" />
      <MessageSquareText size={38} strokeWidth={1.6} className="absolute right-[22%] top-[24%] fill-white text-[#2f8fe0]" />
    </div>
  </div>
}

// The option card. `header` shows the gradient band (options view); `ring` shows the countdown (PIN view).
export function PinCard({ header = false, ring, children }) {
  return <div className="mx-auto w-full max-w-[282px] rounded-md bg-white p-1.5 shadow-[0_2px_10px_rgba(30,60,110,.12)]">
    <div className="relative">
      {header && <div className="absolute inset-x-0 top-0 h-[125px] rounded-t bg-gradient-to-r from-[#3b82e0] to-[#0be0f8]" />}
      <div className="relative pt-[45px]"><PinArt ring={ring} /></div>
    </div>
    {children}
  </div>
}

export const pinButton = {
  get: 'block h-[56px] w-full bg-[#a9d3f0] text-[14px] font-medium uppercase tracking-wide text-[#1d5d99] transition-colors hover:bg-[#93c6ec] disabled:cursor-not-allowed disabled:opacity-60',
  back: 'block h-[56px] w-full bg-[#d5d9dd] text-[13px] font-medium uppercase tracking-wide text-[#2c3e50] transition-colors hover:bg-[#c7ccd1]',
  primary: 'block h-[56px] w-full bg-[#2f86c6] text-[17px] font-medium uppercase tracking-[.2em] text-white transition-colors hover:bg-[#2675b0] disabled:cursor-wait disabled:opacity-70',
}

// Six single-digit boxes. Typing moves forward, Backspace moves back, pasting or SMS autofill fills all.
export function CodeInput({ value, onChange, onComplete, invalid, disabled }) {
  const refs = useRef([])
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? '')

  const setFrom = (index, text) => {
    const incoming = text.replace(/\D/g, '')
    if (!incoming) return
    const next = (value.slice(0, index) + incoming).slice(0, 6)
    onChange(next)
    refs.current[Math.min(next.length, 5)]?.focus()
    if (next.length === 6) onComplete?.(next)
  }

  const onKeyDown = (i, e) => {
    if (e.key === 'Backspace') {
      e.preventDefault()
      const at = digits[i] ? i : Math.max(0, i - 1)
      onChange(value.slice(0, at))
      refs.current[at]?.focus()
    } else if (e.key === 'ArrowLeft') refs.current[i - 1]?.focus()
    else if (e.key === 'ArrowRight') refs.current[i + 1]?.focus()
  }

  return <div role="group" aria-label="6-digit PIN" className={`mx-auto flex w-[230px] justify-between rounded border px-3 pb-2 pt-3 ${invalid ? 'border-[#d92d20]' : 'border-[#cfd6e4]'}`}>
    {digits.map((d, i) => <input key={i} ref={el => { refs.current[i] = el }} value={d} disabled={disabled}
      inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'} maxLength={6} aria-label={`Digit ${i + 1}`}
      onChange={e => setFrom(i, e.target.value)} onKeyDown={e => onKeyDown(i, e)} onFocus={e => e.target.select()}
      onPaste={e => { e.preventDefault(); setFrom(0, e.clipboardData.getData('text')) }}
      className="h-8 w-7 border-0 border-b-2 border-[#555] bg-transparent text-center text-[20px] outline-none focus:border-[#2f86c6]" />)}
  </div>
}

export function Message({ tone = 'error', children }) {
  if (!children) return null
  return <p role={tone === 'error' ? 'alert' : 'status'} className={`mx-auto mt-4 max-w-[420px] rounded px-4 py-2.5 text-center text-[13.5px] ${tone === 'error' ? 'bg-[#fdecec] text-[#a4161a]' : 'bg-[#e7f3fe] text-[#1d5d99]'}`}>{children}</p>
}
