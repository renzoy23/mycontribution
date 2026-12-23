import React, { useEffect, useRef, useState } from 'react'
import { Menu, Search, X } from 'lucide-react'
import Brand from './Brand'
import { navItems, officialSearch, whistleblowing } from '../data/site'
import { HOMEPAGE_ONLY } from '../lib/buildMode'

const external = { target: '_blank', rel: 'noopener noreferrer' }

// Desktop dropdowns open on hover or keyboard focus (focus-within), like the source's CSS menus.
function SubMenu({ items }) {
  return <ul className="w-[220px] bg-[#fdfefe] py-0 text-left shadow-[0_3px_8px_rgba(0,0,0,.15)]">
    {items.map(item => <li key={item.label} className="group/sub relative">
      <a href={item.href} {...external} className="block px-[15px] py-3 text-[14px] leading-snug text-ink hover:bg-brand hover:text-white focus:bg-brand focus:text-white group-hover/sub:bg-brand group-hover/sub:text-white">
        {item.label}{item.children && <span aria-hidden="true" className="float-right ml-2">›</span>}
      </a>
      {item.children && <div className="invisible absolute left-full top-0 z-50 group-focus-within/sub:visible group-hover/sub:visible">
        <SubMenu items={item.children} />
      </div>}
    </li>)}
  </ul>
}

function DesktopItem({ item }) {
  const cls = 'flex h-[78px] items-center whitespace-nowrap px-[5px] text-[14px] text-ink transition-colors hover:bg-brand hover:text-white focus:bg-brand focus:text-white wide:px-2'
  if (!item.children) return <li><a href={item.href} {...external} className={cls}>{item.label}</a></li>
  return <li className="group relative">
    <button type="button" aria-haspopup="true" className={`${cls} group-hover:bg-brand group-hover:text-white`}>{item.label}</button>
    <div className="invisible absolute left-0 top-full z-50 group-focus-within:visible group-hover:visible">
      <SubMenu items={item.children} />
    </div>
  </li>
}

// The source's mobile overlay lists every level expanded, indented 20px per level.
function OverlayItems({ items, depth = 0 }) {
  return <ul>
    {items.map(item => <li key={item.label}>
      <a href={item.href} {...external} style={{ paddingLeft: 40 + depth * 20 }}
        className={`block border-b border-[#3c3c3c] py-2 pr-10 text-[14px] text-white transition-colors hover:bg-brand-btn ${depth ? 'bg-[#2b2b2b]' : 'bg-[#363636] font-bold'}`}>
        {item.label}
      </a>
      {item.children && <OverlayItems items={item.children} depth={depth + 1} />}
    </li>)}
  </ul>
}

function SearchForm({ inputRef, dark = false }) {
  // Submits to the public sss.gov.ph site search, like the source's search form.
  return <form role="search" method="get" action={officialSearch} {...external} className="flex gap-2">
    <label className="flex-1"><span className="sr-only">Search for:</span>
      <input ref={inputRef} type="search" name="s" placeholder="Search …" className={`w-full border p-2.5 text-[14px] outline-none ${dark ? 'border-[#3c3c3c] bg-white' : 'border-[#ccc] bg-white'}`} />
    </label>
    <input type="submit" value="Search" className="cursor-pointer bg-brand px-5 text-[14px] text-white hover:bg-brand-btn" />
  </form>
}

export default function Header() {
  const [overlayOpen, setOverlayOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const searchRef = useRef(null)

  useEffect(() => { if (searchOpen) searchRef.current?.focus() }, [searchOpen])
  useEffect(() => {
    if (!overlayOpen) return
    document.body.style.overflow = 'hidden'
    const onKey = e => { if (e.key === 'Escape') setOverlayOpen(false) }
    document.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = ''; document.removeEventListener('keydown', onKey) }
  }, [overlayOpen])

  return <>
    <header className="sticky top-0 z-40 bg-white shadow-[0_1px_4px_rgba(0,0,0,.2)]">
      <div className="wrap-header flex h-[53px] items-center justify-between nav:h-[78px]">
        <div className="nav:hidden"><Brand small /></div>
        <div className="hidden nav:block"><Brand /></div>

        <nav className="hidden h-full items-stretch nav:flex" aria-label="Primary navigation">
          <ul className="flex items-stretch">
            {navItems.map(item => <DesktopItem key={item.label} item={item} />)}
            {!HOMEPAGE_ONLY && <li><a href="/login" className="flex h-[78px] items-center whitespace-nowrap bg-brand px-[5px] text-[14px] text-white hover:bg-brand-btn wide:px-2">Login to My.SSS</a></li>}
          </ul>
          <button type="button" onClick={() => setSearchOpen(!searchOpen)} aria-expanded={searchOpen} aria-controls="collapse-search" aria-label="Search"
            className={`flex h-[78px] w-[60px] items-center justify-center text-[20px] transition-colors ${searchOpen ? 'bg-brand text-white' : 'bg-[#efefef] text-ink hover:bg-brand hover:text-white'}`}>
            <Search size={21} strokeWidth={2.4} />
          </button>
          <a href={whistleblowing.href} {...external} title="Whistleblowing Portal" className="flex items-center justify-center p-2">
            <img src={whistleblowing.icon} width="65" height="47" alt="GCG Whistleblowing Portal" />
          </a>
        </nav>

        <button type="button" onClick={() => setOverlayOpen(true)} aria-label="Open menu" aria-expanded={overlayOpen} className="p-2 text-ink nav:hidden"><Menu size={24} /></button>
      </div>

      {searchOpen && <div id="collapse-search" className="hidden border-t border-[#eee] bg-white py-4 nav:block">
        <div className="wrap-header"><SearchForm inputRef={searchRef} /></div>
      </div>}
    </header>

    {/* Full-screen overlay menu that drops down from the top (the source's openNav()). */}
    <div role="dialog" aria-modal="true" aria-label="Site menu" aria-hidden={!overlayOpen} inert={overlayOpen ? undefined : ''}
      className={`fixed inset-x-0 top-0 z-[90] overflow-y-auto bg-black/90 transition-[height] duration-500 nav:hidden ${overlayOpen ? 'h-full' : 'h-0'}`}>
      <button type="button" aria-label="Close menu" onClick={() => setOverlayOpen(false)} className="absolute right-5 top-3 p-2 text-white"><X size={30} /></button>
      <div className="pt-[60px]">
        <div className="border-b border-[#3c3c3c] bg-[#363636] px-10 py-[15px]"><SearchForm dark /></div>
        <OverlayItems items={navItems} />
        {!HOMEPAGE_ONLY && <a href="/login" className="block border-b border-[#3c3c3c] bg-brand py-2 pl-10 pr-10 text-[14px] font-bold text-white hover:bg-brand-btn">Login to My.SSS</a>}
        <a href={whistleblowing.href} {...external} className="block border-b border-[#3c3c3c] bg-[#363636] py-2 pl-10 pr-10 text-[14px] font-bold text-white hover:bg-brand-btn">GCG Whistleblowing Portal</a>
      </div>
    </div>
  </>
}
