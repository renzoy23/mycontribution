import React from 'react'

export function BrandMark({ className = '' }) {
  // In-code approximation for this demo, not the official SSS logo; replace with an authorized asset if supplied.
  return (
    <svg viewBox="0 0 60 50" role="img" aria-label="SSS-inspired emblem" className={className}>
      <rect width="60" height="50" rx="2" fill="#2b4f9b" />
      <path fill="#fff" d="M6 44 L24 6 h6 L12 44z M17 44 L35 6 h6 L23 44z M28 44 L46 6 h6 L34 44z" />
    </svg>
  )
}

export default function Brand({ small = false }) {
  return (
    <a href="/" title="Social Security System UI study" rel="home" className="flex items-center gap-1.5">
      <BrandMark className={small ? 'h-[34px] w-auto' : 'h-[43px] w-auto'} />
      <span className="flex flex-col leading-none">
        <span className={`text-[#1d2f5e] ${small ? 'text-[10px]' : 'text-[14px]'}`} style={{ fontFamily: 'Arial, sans-serif' }}>Republic of the Philippines</span>
        <span className={`mt-0.5 font-bold tracking-[.01em] text-[#2b4f9b] ${small ? 'text-[11px]' : 'text-[15.5px]'}`} style={{ fontFamily: 'Arial, sans-serif' }}>SOCIAL SECURITY SYSTEM</span>
      </span>
    </a>
  )
}
