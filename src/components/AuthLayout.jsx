import React from 'react'

// Two-panel layout shared by sign-in and change-password.
// De-branded on purpose: no SSS/My.SSS identity anywhere a working login exists.
export default function AuthLayout({ children }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#f3f6fa] lg:flex-row">
      {/* Left hero: one full-bleed image. Replace public/login-hero.jpg to change it. */}
      <div className="relative min-h-[240px] flex-1 overflow-hidden bg-brand lg:min-h-screen">
        <img src="/login-left.png" alt="" className="absolute inset-0 h-full w-full object-cover" />
      </div>

      {/* Right panel */}
      <div className="flex w-full items-center justify-center px-8 py-12 lg:w-[36%] lg:min-w-[420px]">
        <div className="w-full max-w-[366px]">
          <div className="mb-9 flex flex-col items-center">
            {/* Placeholder logo: replace public/brand-logo.svg with your own file. */}
            <img src="/favicon.svg.png" alt="Mycontribution" className="h-[67px] w-auto" />
            <span className="mt-2 text-[26px] font-extrabold italic leading-none tracking-tight text-[#2b4f9b]">My.SSS</span>
          </div>

          {children}

          <div className="mt-16 flex items-center gap-5">
            <span aria-hidden="true" className="flex-1 border-t border-dotted border-[#d5dbe3]" />
            <a href="/" aria-label="Home" className="text-[#1767cf] hover:text-brand">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z" /></svg>
            </a>
            <span aria-hidden="true" className="flex-1 border-t border-dotted border-[#d5dbe3]" />
          </div>

          <div className="mt-[76px] text-center text-[12px] leading-5 text-[#333]">
            <p>SSS Copyright © 2024</p>
            <p><a href="/" className={linkClass}>Terms of Service</a> | <a href="/" className={linkClass}>Data Privacy Policy</a></p>
          </div>
        </div>
      </div>
    </div>
  )
}

// Shared form styles for the auth pages.
export const linkClass = 'text-[#1767cf] hover:underline'
export const inputClass = 'h-[50px] w-full rounded-[4px] border border-[#dde3ea] bg-white px-3.5 text-[15px] text-ink outline-none placeholder:text-[#555] focus:border-brand aria-[invalid=true]:border-[#c0392b]'
export const primaryButtonClass = 'h-[42px] w-full rounded-[4px] bg-[#2b4f9b] text-[15px] text-white transition-colors hover:bg-brand-btn disabled:cursor-wait disabled:opacity-70'

export function FormAlert({ children, tone = 'error' }) {
  if (!children) return null
  const style = tone === 'error' ? 'border-[#f5c2c7] bg-[#f8d7da] text-[#842029]' : 'border-transparent bg-brand-pale/50 text-brand-btn'
  return <p role={tone === 'error' ? 'alert' : 'status'} className={`rounded-md border px-4 py-3 text-[13px] leading-5 ${style}`}>{children}</p>
}
