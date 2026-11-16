import React from 'react'
import { Home } from 'lucide-react'

// Two-panel layout shared by sign-in, change-password and the admin placeholder.
// De-branded on purpose: no SSS/My.SSS identity anywhere a working login exists.
export default function AuthLayout({ children }) {
  return (
    <div className="flex min-h-screen flex-col bg-white lg:flex-row">
      {/* Left hero: neutral gradient and tagline, no brand marks. */}
      <div className="relative flex min-h-[220px] flex-1 items-center justify-center overflow-hidden bg-gradient-to-br from-brand via-brand-btn to-[#1a3a73] p-10 text-center lg:min-h-screen">
        <div aria-hidden="true" className="pointer-events-none absolute -left-24 -top-24 h-[420px] w-[420px] rounded-full border-[70px] border-white/10" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 -right-24 h-[460px] w-[460px] rounded-full border-[80px] border-white/10" />
        <div className="relative">
          <p className="text-[30px] font-light leading-tight text-white/90 sm:text-[40px]">Secure your today,</p>
          <p className="text-[36px] font-bold leading-tight text-white sm:text-[52px]">plan for tomorrow.</p>
          <p className="mx-auto mt-5 max-w-sm text-sm leading-7 text-white/70">A demonstration portal with sample data only. It is not affiliated with any organization.</p>
        </div>
      </div>

      {/* Right panel */}
      <div className="flex w-full items-center justify-center p-8 lg:w-[36%] lg:min-w-[420px]">
        <div className="w-full max-w-[380px]">
          <div className="mb-8 flex items-center justify-center">
            <span className="rounded-lg border-2 border-brand px-4 py-2 text-[22px] font-extrabold tracking-tight text-brand">Demo<span className="text-brand-btn">Portal</span></span>
          </div>

          {children}

          <div className="my-6 flex items-center justify-center border-t border-dashed border-[#ccc] pt-4">
            <a href="/" aria-label="Home" className="text-brand hover:text-brand-btn"><Home size={22} /></a>
          </div>
          <p className="text-center text-[12px] text-ink">
            Demo UI © 2024 · <a href="/" className="text-brand hover:underline">Terms of Service</a> | <a href="/" className="text-brand hover:underline">Data Privacy Policy</a>
          </p>
        </div>
      </div>
    </div>
  )
}

// Shared form styles for the auth pages.
export const inputClass = 'h-[52px] w-full rounded-md border border-[#ccc] px-4 text-sm text-ink outline-none focus:border-brand aria-[invalid=true]:border-[#c0392b]'
export const primaryButtonClass = 'h-[52px] w-full rounded-md bg-[#2b4f9b] text-[15px] font-semibold text-white transition-colors hover:bg-brand-btn disabled:cursor-wait disabled:opacity-70'

export function FormAlert({ children, tone = 'error' }) {
  if (!children) return null
  const style = tone === 'error' ? 'border-[#f5c2c7] bg-[#f8d7da] text-[#842029]' : 'border-transparent bg-brand-pale/50 text-brand-btn'
  return <p role={tone === 'error' ? 'alert' : 'status'} className={`rounded-md border px-4 py-3 text-[13px] leading-5 ${style}`}>{children}</p>
}
