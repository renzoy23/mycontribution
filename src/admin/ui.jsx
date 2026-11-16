import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, ChevronLeft, ChevronRight, Copy, KeyRound, Search } from 'lucide-react'

// Building blocks for the admin console. Same palette as the member dashboard (Quicksand, #2b4b9b).

export function PageHeader({ title, subtitle, back, actions }) {
  return <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
    <div>
      {back && <Link to={back.to} className="mb-2 inline-flex items-center gap-1 text-[13px] text-[#2a5ab0] hover:underline"><ChevronLeft size={15} /> {back.label}</Link>}
      <h1 className="text-[24px] font-semibold leading-tight text-[#1f2a4d]">{title}</h1>
      {subtitle && <div className="mt-1 text-[13.5px] text-[#5a6478]">{subtitle}</div>}
    </div>
    {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
  </div>
}

export function Card({ title, actions, children, className = '' }) {
  return <section className={`rounded-lg bg-white p-5 shadow-[0_2px_8px_rgba(30,60,110,.07)] sm:p-6 ${className}`}>
    {(title || actions) && <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      {title && <h2 className="text-[16px] font-semibold text-[#1f2a4d]">{title}</h2>}
      {actions}
    </div>}
    {children}
  </section>
}

const buttonTones = {
  primary: 'bg-[#2b4b9b] text-white hover:bg-[#233f86] disabled:bg-[#8d9cc6]',
  secondary: 'border border-[#c9d3e6] bg-white text-[#2b4b9b] hover:bg-[#eef3fb] disabled:text-[#9aa5bf]',
  danger: 'border border-[#efc2c2] bg-white text-[#b42318] hover:bg-[#fdf0f0] disabled:text-[#d9a3a3]',
}

export function Button({ tone = 'primary', busy, children, className = '', ...props }) {
  return <button type="button" disabled={busy || props.disabled} {...props}
    className={`inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3.5 text-[13.5px] font-semibold transition-colors disabled:cursor-not-allowed ${buttonTones[tone]} ${className}`}>
    {busy ? 'Saving…' : children}
  </button>
}

export function ButtonLink({ to, tone = 'primary', children }) {
  return <Link to={to} className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md px-3.5 text-[13.5px] font-semibold transition-colors ${buttonTones[tone]}`}>{children}</Link>
}

// Text, date, select or checkbox input with label, hint, suggestions (datalist) and error.
export function Field({ label, name, value, onChange, error, type = 'text', options, suggestions, required, hint, upper, className = '', ...rest }) {
  const id = `field-${name}`
  const described = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  if (type === 'checkbox') {
    return <label className={`flex items-center gap-2 pt-6 text-[13.5px] text-[#1f2a4d] ${className}`}>
      <input type="checkbox" checked={Boolean(value)} onChange={e => onChange(e.target.checked)} className="h-4 w-4 accent-[#2b4b9b]" /> {label}
    </label>
  }
  const control = `h-10 w-full rounded-md border bg-white px-3 text-[13.5px] text-[#1f1f1f] outline-none focus:border-[#2b4b9b] focus:ring-2 focus:ring-[#2b4b9b]/15 ${error ? 'border-[#d92d20]' : 'border-[#cfd6e4]'}`
  return <div className={className}>
    <label htmlFor={id} className="mb-1 block text-[12px] font-semibold text-[#3d4b66]">{label}{required && <span className="text-[#d92d20]"> *</span>}</label>
    {type === 'select'
      ? <select id={id} value={value} onChange={e => onChange(e.target.value)} aria-invalid={Boolean(error)} aria-describedby={described} className={control}>
          {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      : <input id={id} type={type} value={value} onChange={e => onChange(e.target.value)} list={suggestions ? `${id}-list` : undefined}
          aria-invalid={Boolean(error)} aria-describedby={described} className={`${control} ${upper && value ? 'uppercase' : ''}`} {...rest} />}
    {suggestions && <datalist id={`${id}-list`}>{suggestions.map(s => <option key={s} value={s} />)}</datalist>}
    {error ? <p id={`${id}-error`} className="mt-1 text-[12px] text-[#d92d20]">{error}</p>
      : hint && <p id={`${id}-hint`} className="mt-1 text-[11.5px] text-[#6b7280]">{hint}</p>}
  </div>
}

export function FormGrid({ children }) {
  return <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">{children}</div>
}

export function Alert({ tone = 'error', children }) {
  if (!children) return null
  const style = { error: 'border-[#f5c2c7] bg-[#fdf1f2] text-[#842029]', success: 'border-[#bfe3cc] bg-[#effaf3] text-[#14653a]', info: 'border-[#c9daf3] bg-[#f0f6fd] text-[#24467f]' }[tone]
  return <p role={tone === 'error' ? 'alert' : 'status'} className={`rounded-md border px-4 py-3 text-[13px] leading-5 ${style}`}>{children}</p>
}

const badgeTones = {
  ACTIVE: 'bg-[#e3f6ea] text-[#14653a]', LOCKED: 'bg-[#fff1d6] text-[#8a5300]', DISABLED: 'bg-[#eceef2] text-[#4b5563]',
  ADMIN: 'bg-[#e8e6fb] text-[#3c34a3]', MEMBER: 'bg-[#e3effa] text-[#1d4f8f]', NONE: 'bg-[#f3f4f6] text-[#6b7280]',
}
export function Badge({ value, label }) {
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${badgeTones[value] ?? badgeTones.NONE}`}>{label ?? value}</span>
}

export function SearchBox({ value, onChange, placeholder }) {
  return <label className="relative block w-full max-w-sm">
    <span className="sr-only">{placeholder}</span>
    <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#8a94a8]" />
    <input type="search" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
      className="h-10 w-full rounded-md border border-[#cfd6e4] bg-white pl-9 pr-3 text-[13.5px] outline-none focus:border-[#2b4b9b] focus:ring-2 focus:ring-[#2b4b9b]/15" />
  </label>
}

// Table shell: `columns` are header labels; rows are passed as children <tr>s.
export function Table({ columns, children, empty, loading }) {
  const hasRows = React.Children.count(children) > 0
  return <div className="overflow-x-auto rounded-md border border-[#e3e8f0]">
    <table className="w-full min-w-[640px] text-left text-[13px] text-[#1f1f1f]">
      <thead className="bg-[#f3f7fc] text-[11.5px] uppercase tracking-wide text-[#5a6478]">
        <tr>{columns.map(c => <th key={c} scope="col" className="px-4 py-2.5 font-semibold">{c}</th>)}</tr>
      </thead>
      <tbody className="divide-y divide-[#edf0f5]">
        {hasRows ? children : <tr><td colSpan={columns.length} className="px-4 py-8 text-center text-[#6b7280]">{loading ? 'Loading…' : empty}</td></tr>}
      </tbody>
    </table>
  </div>
}

export function Pagination({ page, pageSize, total, onPage }) {
  if (!total) return null
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const from = (page - 1) * pageSize + 1
  return <div className="mt-3 flex items-center justify-between text-[12.5px] text-[#5a6478]">
    <span>Showing {from}–{Math.min(total, page * pageSize)} of {total}</span>
    <div className="flex items-center gap-1">
      <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)} className="rounded p-1.5 hover:bg-[#eef3fb] disabled:opacity-40"><ChevronLeft size={16} /></button>
      <span className="px-1">Page {page} of {pages}</span>
      <button type="button" aria-label="Next page" disabled={page >= pages} onClick={() => onPage(page + 1)} className="rounded p-1.5 hover:bg-[#eef3fb] disabled:opacity-40"><ChevronRight size={16} /></button>
    </div>
  </div>
}

// Shown right after an account is created or reset. The password is not retrievable later.
export function TempPasswordNotice({ username, password }) {
  const [copied, setCopied] = useState(false)
  if (!password) return null
  const copy = () => navigator.clipboard?.writeText(password).then(() => setCopied(true), () => {})
  return <div role="status" className="rounded-lg border border-[#f2d48a] bg-[#fff9e8] p-4 text-[13px] text-[#5c4300]">
    <p className="flex items-center gap-2 font-semibold"><KeyRound size={16} /> Temporary password for {username}</p>
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <code className="rounded border border-[#ecd28f] bg-white px-3 py-1.5 text-[15px] tracking-wide text-[#1f1f1f]">{password}</code>
      <Button tone="secondary" onClick={copy}>{copied ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy</>}</Button>
    </div>
    <p className="mt-2 leading-5">Give it to the user privately. It is shown only this once, and they must choose a new password when they first sign in.</p>
  </div>
}

export function LoadState({ error, children = 'Loading…' }) {
  return error ? <Alert>{error.message}</Alert> : <p role="status" className="text-[13px] text-[#5a6478]">{children}</p>
}
