import React, { createContext, useContext, useEffect, useRef, useState } from 'react'
import {
  UserRound, ShieldQuestion, Repeat, ScanBarcode, ContactRound, HousePlus, BadgePercent, Coins, Baby, BriefcaseBusiness,
  Stethoscope, Accessibility, Hourglass, Flower2, Ribbon, Wallet,
  ChevronLeft, ChevronRight, Armchair, Umbrella, Users,
  LayoutDashboard, IdCard, UserRoundCog, Pointer, HandCoins, PersonStanding, Barcode, LogOut, ChevronDown, Menu, X,
  Bell, Layers, CalendarDays, Monitor, Smartphone, Calculator, Info, ArrowUp, ArrowRight, TrendingUp,
  Landmark, RefreshCw, CalendarCheck, Link2, Facebook, Twitter, Instagram, Youtube,
  FileText, MapPin, Contact, History, CircleCheck, KeyRound, ShieldCheck,
} from 'lucide-react'
import { signOut, useApi, useSession } from '../lib/api'
import { formatDate, formatDateTime, formatMoney } from '../lib/format'

// The signed-in member from GET /api/auth/me, provided by <Dashboard>.
const MeContext = createContext(null)

// Original member-style dashboard (neutral identity). Member data comes from the read-only /api/me
// endpoints; only an administrator can change it. Services, loans and PRN cards are still static demo UI.
// [label, icon, dropdown items]; an item marked `disabled` renders grayed out with no link.
const navItems = [
  ['Dashboard', LayoutDashboard],
  ['Member Information', UserRoundCog, [
    ['Member Details', UserRound], ['My Contributions', HandCoins], ['Change Password', KeyRound], ['Update Security Questions', ShieldQuestion, 'disabled'],
  ]],
  ['Services', Pointer, [
    ['Disbursement Account', Landmark], ['Benefit Re-disbursement', Repeat], ['Auto Debit Arrangement', RefreshCw],
    ['Pension Booster', TrendingUp], ['RTC/CPO Reference Number Inquiry', ScanBarcode], ['Set Appointment', CalendarDays], ['My Card', ContactRound],
  ]],
  ['Loans', HandCoins, [
    ['Salary Loan', HandCoins], ['Calamity/Emergency', HousePlus], ['Pension Loan', Armchair],
    ['Loan Penalty Condonation', BadgePercent], ['Micro Loan', Coins],
  ]],
  ['Benefits', PersonStanding, [
    ['Maternity Benefit', Baby], ['Unemployment Benefit', BriefcaseBusiness], ['Sickness Benefit', Stethoscope],
    ['Disability Claim', Accessibility], ['Retirement Claim', Hourglass], ['Funeral Claim', Flower2], ['Death Claim', Ribbon],
  ]],
  ['Payment Reference Number', Barcode, [['Contributions', Wallet], ['Loans', HandCoins]]],
]

// Pages that exist; every other nav link stays a dead "#" link.
const routes = { Dashboard: '/dashboard', 'Member Details': '/member-details', 'My Contributions': '/my-contributions', 'Change Password': '/change-password' }

// `scene` stands in for each card's photo: a soft gradient plus a large faded icon.
const services = [
  { label: 'Salary Loan', icon: HandCoins, scene: Calculator, bg: 'from-[#f1f2ee] via-[#d9ddd6] to-[#8f9a92]' },
  { label: 'Pension Loan', icon: Armchair, scene: Users, bg: 'from-[#c9dbb0] via-[#9fbb84] to-[#5f7f4f]' },
  { label: 'Calamity Loan', icon: Umbrella, scene: Umbrella, bg: 'from-[#e5ddd0] via-[#b9a88f] to-[#5d5246]' },
]

const quickLinks = [
  ['Payment Reference Number (PRN) Loans', Barcode],
  ['Disbursement Account Enrollment Module', Landmark],
  ['Pension Booster', TrendingUp],
  ['Auto Debit Arrangement (ADA)', RefreshCw],
  ['Set Appointment', CalendarDays],
]

const socials = [['Facebook', Facebook], ['X (Twitter)', Twitter], ['Instagram', Instagram], ['YouTube', Youtube]]

function useClock() {
  const [now, setNow] = useState(new Date())
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(id) }, [])
  return now.toLocaleString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true })
}

// Generic illustrated member avatar (original drawing, stands in for a profile photo).
function Avatar({ size }) {
  return <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" className="shrink-0 rounded-full">
    <defs><clipPath id="avatar-clip"><circle cx="50" cy="50" r="50" /></clipPath></defs>
    <g clipPath="url(#avatar-clip)">
      <circle cx="50" cy="50" r="50" fill="#ffc928" />
      <circle cx="50" cy="50" r="38" fill="#ffd955" />
      <path d="M14 104c2-20 16-30 36-30s34 10 36 30z" fill="#7b6fe0" />
      <path d="M38 74l12 14 12-14z" fill="#e9ecff" />
      <path d="M50 88l-6-8 6-2 6 2z" fill="#5a4fc4" />
      <rect x="43" y="58" width="14" height="16" rx="5" fill="#f2b896" />
      <ellipse cx="50" cy="44" rx="17" ry="20" fill="#ffd2b3" />
      <path d="M32 42c-2-16 8-25 19-25 12 0 20 8 18 25-2-7-5-11-9-12-8 3-18 2-24-1-2 3-3 8-4 13z" fill="#3a3550" />
    </g>
  </svg>
}

const loginChannels = { WEB: 'the Web Portal', MOBILE: 'the Mobile App' }

// Name plus the ID / password / last-login line; shared by the dashboard hero and Member Details.
function MemberIdentity() {
  const me = useContext(MeContext)
  const last = me.previousLogin
  return <div>
    <p className="text-[20px] font-normal uppercase tracking-[.01em] text-[#1f1f1f] sm:text-[24px]">{me.member?.name}</p>
    <div className="mt-3 flex flex-wrap items-center gap-y-1 text-[15px] text-[#5a5a5a] sm:[&>span+span]:ml-[10px] sm:[&>span+span]:border-l sm:[&>span+span]:border-[#b8b8b8] sm:[&>span+span]:pl-[10px]">
      <span className="flex items-center gap-1.5 pr-1"><IdCard size={16} strokeWidth={1.8} /> ID Number {me.member?.memberNo}</span>
      <span className="flex items-center gap-1.5 pr-1"><CalendarDays size={16} strokeWidth={1.8} /> Your password will expire on {formatDate(me.passwordExpiresAt)}</span>
      <span className="flex items-center gap-1.5"><CalendarCheck size={16} strokeWidth={1.8} />
        {last ? `Your last login was on ${formatDateTime(last.at)} through ${loginChannels[last.channel] ?? 'the SSS Web Portal'}` : 'This is your first login'}
      </span>
      {me.otp?.enabled && <span className="flex items-center gap-1.5"><ShieldCheck size={16} strokeWidth={1.8} /> Sign-in PIN by SMS to {me.otp.mobileMasked}</span>}
    </div>
  </div>
}

function LoadError({ error }) {
  return <p role="alert" className="mt-6 rounded-md border border-[#f5c2c7] bg-[#f8d7da] px-4 py-3 text-[13px] text-[#842029]">
    {error.message} <button type="button" onClick={() => window.location.reload()} className="ml-1 underline">Try again</button>
  </p>
}

const Loading = ({ className = '' }) => <p role="status" className={`text-[13px] text-[#5a5a5a] ${className}`}>Loading…</p>

function Card({ children }) {
  return <div className="rounded-md bg-white px-5 pb-10 pt-6 shadow-[0_2px_8px_rgba(30,60,110,.07)] sm:px-10">{children}</div>
}

function CardTitle({ icon: Icon, tone = 'bg-[#e2f3fb] text-[#1e88c8]', children }) {
  return <h2 className="mb-4 flex items-center gap-2 text-[21px] font-normal leading-tight text-[#1f1f1f]">
    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md ${tone}`}><Icon size={22} strokeWidth={2} /></span>{children}
  </h2>
}

// Stand-in for the source's photo banners: soft blue-gray fade with a large icon.
function CardImage({ icon: Icon }) {
  return <div className="flex h-[165px] items-center justify-center overflow-hidden rounded-md bg-gradient-to-br from-[#b9c9d4] via-[#dfe8ee] to-[#cfe9f5] text-[#5b7486]">
    <Icon size={72} strokeWidth={1.2} />
  </div>
}

function PrnNotice({ children }) {
  return <p className="flex gap-2 rounded border border-[#b6effb] bg-[#cff4fc] px-4 py-4 text-[12.5px] leading-[18px] text-[#1f1f1f]">
    <Info size={13} strokeWidth={2} className="mt-[3px] shrink-0" />
    <span>{children} <a href="#" className="whitespace-nowrap text-[#0d6efd] hover:underline">Generating a PRN&nbsp;&nbsp;→</a></span>
  </p>
}

function ServiceCard({ item }) {
  const { icon: Icon, scene: Scene } = item
  return <div className={`relative h-[var(--w)] w-[var(--w)] overflow-hidden rounded-[32px] bg-gradient-to-br ${item.bg} shadow-[0_10px_20px_rgba(30,60,110,.12)]`}>
    <Scene size={150} strokeWidth={1} className="absolute -right-4 top-2 text-white/45" />
    <svg viewBox="0 0 300 140" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[46%] w-full" aria-hidden="true">
      <defs><linearGradient id="service-wave" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8ccbec" /><stop offset="1" stopColor="#bfe3f6" /></linearGradient></defs>
      <path d="M0 42C70 36 160 22 248 4Q300-6 300 40V140H0Z" fill="url(#service-wave)" />
    </svg>
    <span className="absolute left-[30px] top-[53%] flex h-20 w-20 items-center justify-center rounded-2xl bg-white/35 text-[#2b4b9b] shadow-[0_4px_12px_rgba(30,60,110,.08)] backdrop-blur-sm">
      <Icon size={46} strokeWidth={1.8} />
    </span>
    <span className="absolute bottom-9 left-[30px] text-[12px] text-[#1f3a6e]">{item.label}</span>
    <a href="#" className="absolute bottom-6 right-[30px] inline-flex h-[30px] items-center gap-2 rounded-md border-[1.5px] border-[#3a55a5] px-3 text-[12px] text-[#2b4b9b] transition-colors hover:bg-white/40">
      Apply <ArrowRight size={12} strokeWidth={2} />
    </a>
  </div>
}

// Multi-card looping carousel: the previous card peeks in on the left, like the source's Owl stage.
// Items are rendered three times; when the position drifts into a clone set it snaps back without animating.
function ServicesCarousel({ items, interval = 6000 }) {
  const count = items.length
  const [pos, setPos] = useState(count)
  const [animate, setAnimate] = useState(true)
  const [hold, setHold] = useState(false)
  const index = ((pos % count) + count) % count

  useEffect(() => {
    if (animate) return
    let inner
    const outer = requestAnimationFrame(() => { inner = requestAnimationFrame(() => setAnimate(true)) })
    return () => { cancelAnimationFrame(outer); cancelAnimationFrame(inner) }
  }, [animate])

  useEffect(() => {
    if (hold || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const id = setTimeout(() => setPos(p => p + 1), interval)
    return () => clearTimeout(id)
  }, [pos, hold, interval])

  const settle = e => {
    if (e.target !== e.currentTarget) return
    if (pos >= 2 * count || pos < count) { setAnimate(false); setPos(index + count) }
  }
  const go = n => { setAnimate(true); setPos(n) }
  const arrow = 'absolute top-1/2 z-10 -translate-y-1/2 text-[#2b4b9b] transition-opacity hover:opacity-70'

  return <section aria-roledescription="carousel" aria-label="Services" className="relative mt-[30px]"
    onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}
    onKeyDown={e => { if (e.key === 'ArrowLeft') go(pos - 1); if (e.key === 'ArrowRight') go(pos + 1) }}>
    <div className="relative">
      <button type="button" onClick={() => go(pos - 1)} aria-label="Previous slide" className={`${arrow} -left-1 sm:left-3`}><ChevronLeft size={44} strokeWidth={1.4} /></button>
      <div className="mx-8 overflow-hidden py-3 [--peek:0px] [--w:240px] sm:mx-10 sm:[--peek:175px] sm:[--w:300px]">
        <div onTransitionEnd={settle} className={`flex gap-[35px] ${animate ? 'transition-transform duration-700 ease-out' : ''}`}
          style={{ transform: `translateX(calc(var(--peek) - ${pos} * (var(--w) + 35px)))` }}>
          {[...items, ...items, ...items].map((item, i) => {
            const shown = i === pos || i === pos + 1
            return <div key={i} role="group" aria-roledescription="slide" aria-label={`${(i % count) + 1} of ${count}`}
              aria-hidden={!shown} inert={shown ? undefined : ''} className="shrink-0">
              <ServiceCard item={item} />
            </div>
          })}
        </div>
      </div>
      <button type="button" onClick={() => go(pos + 1)} aria-label="Next slide" className={`${arrow} -right-1 sm:right-3`}><ChevronRight size={44} strokeWidth={1.4} /></button>
    </div>
    <div className="mt-6 flex items-center justify-center gap-3">
      {items.map((_, i) => {
        const d = Math.min(Math.abs(i - index), count - Math.abs(i - index))
        return <button key={i} type="button" onClick={() => go(pos + i - index)} aria-label={`Slide ${i + 1}`} aria-current={i === index}
          className={`rounded-full transition-all ${d === 0 ? 'h-[15px] w-[15px] bg-[#2b4b9b]' : d === 1 ? 'h-2.5 w-2.5 bg-[#c7c9cc]' : 'h-1.5 w-1.5 bg-[#c7c9cc]'}`} />
      })}
    </div>
  </section>
}

// Member Details content, built from GET /api/me/details as [title, icon, [label, value] rows] per section.
function memberSections({ member: m, employment: e, idCard }) {
  const card = idCard ?? {}
  return [
    ['My Details', FileText, [
      ['ID Number Status', m.idStatus], ['Document Compliance', m.documentCompliance], ['Membership Status', m.membershipStatus],
      ['Prior Registrant', m.priorRegistrant ? 'YES' : 'NO'], ['Date of ID Number Issuance', formatDate(m.idIssuedOn)], ['Sex', m.sex],
    ]],
    ['Employment Details', BriefcaseBusiness, [
      ['Reporting Date', formatDate(e.reportingDate)], ['Reporting ID', e.reportingEmployerNo], ['Latest ER ID', e.latestEmployerNo], ['Latest ER Name', e.latestEmployerName],
    ]],
    ['Other Details', Info, [
      ['Claim Flag Status', m.claimFlagStatus], ['Transferred to (New ID Number)', m.transferredToNo], ['Membership Type', m.membershipType],
      ['Change in Coverage Status', m.coverageStatusChange], ['Date of Loan Disqualification', formatDate(m.loanDisqualifiedOn)],
      ['ID Number Withdrawal Reason', m.withdrawalReason], ['Record Location', m.recordLocation],
    ]],
    ['Member ID Card Details', IdCard, [
      ['Capture Site', card.captureSite], ['Capture Date/Enrollment Date', formatDate(card.captureDate, { upper: true })], ['Card Serial/Transaction Number', card.cardSerial],
      ['Card Type', card.cardType], ['CRN', card.crn], ['Transaction Status', card.transactionStatus],
    ]],
  ]
}

const formatAddress = a => (a ? [a.street, a.barangay, a.city, a.province, a.zip, a.country].filter(Boolean).join(' ') : '')

const addressRows = ({ addresses: a }) => [
  ['Local Home Address', formatAddress(a.localHome)], ['Local Mailing Address', formatAddress(a.localMailing)],
  ['Foreign Home Address', formatAddress(a.foreignHome)], ['Foreign Mailing Address', formatAddress(a.foreignMailing)],
]

const contactRows = ({ contact: c }) => [['Landline', c.landline], ['Mobile', c.mobile], ['Email Address', c.email]]

function SectionTag({ icon: Icon, children }) {
  return <h2 className="ml-2 inline-flex h-8 items-center gap-2 rounded bg-[#e4edf6] px-2.5 text-[16px] font-medium text-[#2a5ab0]">
    <Icon size={16} strokeWidth={2} className="shrink-0" />{children}
  </h2>
}

// `cols` sets where the value column starts, matching each card's source layout.
function DetailRows({ rows, cols }) {
  return <dl className="mb-8 mt-1">
    {rows.map(([label, value]) => <div key={label} className={`grid ${cols} gap-x-3 border-b border-[#e6e6e6] px-2 py-2 text-[12px] leading-[18px] text-[#1f1f1f]`}>
      <dt>{label}</dt><dd>{value}</dd>
    </div>)}
  </dl>
}

// The profile card's striped header; the slanted bands are drawn at the source's 1508px width and scale with it.
function ProfileBanner() {
  const bands = [[408, 483, '#5dade2'], [633, 706, '#3498db'], [813, 881, '#2e86c1'], [960, 1028, '#f0b27a']]
  return <svg viewBox="0 0 1508 130" preserveAspectRatio="none" aria-hidden="true" className="block h-[100px] w-full sm:h-[130px]">
    <rect width="1508" height="130" fill="#acd4ef" />
    {bands.map(([bottom, top, fill]) => <path key={fill} d={`M${bottom} 130L${top} 0H1508V130Z`} fill={fill} />)}
  </svg>
}

const memberTabs = [['Member Details', UserRoundCog], ['My Contributions', HandCoins]]

// Breadcrumb, profile card and tab strip shared by the Member Information pages.
function MemberPage({ tab, crumb, children }) {
  return <main className="mx-auto max-w-[1540px] px-4 pt-6 font-dash">
    <nav aria-label="Breadcrumb" className="text-[16px] text-[#6b6b6b]">
      Member Information <span aria-hidden="true">/</span> <span aria-current="page" className="text-[#1f1f1f]">{crumb}</span>
    </nav>

    <section className="mt-[22px] overflow-hidden rounded-md bg-white shadow-[0_2px_8px_rgba(30,60,110,.07)]">
      <ProfileBanner />
      <div className="flex flex-col gap-4 px-5 pb-5 sm:flex-row sm:items-start sm:gap-[26px] sm:px-[26px]">
        <div className="-mt-[17px]"><Avatar size={86} /></div>
        <div className="sm:pt-6"><MemberIdentity /></div>
      </div>
    </section>

    <div className="mt-6 flex items-center gap-[17px] pl-2 text-[12px]">
      {memberTabs.map(([label, Icon]) => <a key={label} href={routes[label]} aria-current={label === tab ? 'page' : undefined}
        className={`inline-flex h-8 items-center gap-1.5 rounded px-3.5 ${label === tab ? 'bg-[#2e4b9f] text-white ring-[3px] ring-[#a9bde4]' : 'text-[#2a5ab0] hover:underline'}`}>
        <Icon size={13} strokeWidth={2} /> {label}
      </a>)}
    </div>

    {children}
  </main>
}

function MemberDetails() {
  const { data, error } = useApi('/me/details')
  const panel = 'rounded-md bg-white px-4 shadow-[0_2px_8px_rgba(30,60,110,.07)] sm:px-6'
  if (!data) return <MemberPage tab="Member Details" crumb="Member Details">
    {error ? <LoadError error={error} /> : <Loading className="mt-6 pl-2" />}
  </MemberPage>

  return <MemberPage tab="Member Details" crumb="Member Details">
    <div className="mt-[22px] grid gap-6 lg:grid-cols-12">
      <section className={`${panel} pb-6 pt-8 lg:col-span-5`}>
        {memberSections(data).map(([title, Icon, rows]) => <React.Fragment key={title}>
          <SectionTag icon={Icon}>{title}</SectionTag>
          <DetailRows rows={rows} cols="grid-cols-2" />
        </React.Fragment>)}
      </section>

      <div className="flex flex-col gap-6 lg:col-span-7">
        <section className={`${panel} pb-4 pt-8`}>
          <div className="flex flex-wrap items-center justify-between gap-3 pr-2">
            <SectionTag icon={MapPin}>Address</SectionTag>
            {/* Members can't edit their own records; changes go through an administrator. */}
            <p className="inline-flex items-center gap-1.5 text-[12px] text-[#5a5a5a]">
              <Info size={14} strokeWidth={2} className="shrink-0 text-[#2a5ab0]" /> To update your information, contact your administrator.
            </p>
          </div>
          <DetailRows rows={addressRows(data)} cols="grid-cols-[32.5%_1fr]" />
          <SectionTag icon={Contact}>Contact Information</SectionTag>
          <DetailRows rows={contactRows(data)} cols="grid-cols-[32.5%_1fr]" />
        </section>

        <section className={`${panel} flex-1 pb-14 pt-8`}>
          <SectionTag icon={History}>Coverage History</SectionTag>
          {!data.coverage.length && <p className="mt-6 pl-6 text-[12px] text-[#5a5a5a]">No coverage history on record.</p>}
          {data.coverage.length > 0 && <>
          <div className="mt-[22px] flex items-center pl-6">
            <span className="rounded-sm bg-[#e4edf6] px-2.5 py-0.5 text-[13px] font-medium text-[#1f1f1f]">LATEST</span>
            <span className="ml-5 flex-1 border-t border-dashed border-[#cfd8e3]" />
          </div>
          <ol className="ml-[50px] mt-[39px] text-[#1f1f1f]">
            {data.coverage.map(({ effectivityDate, reportingDate, employer }, i) => <li key={i} className="relative border-l border-[#d9d9d9] pb-[33px] pl-[30px]">
              <span className="absolute -left-[6.5px] top-px h-3 w-3 rounded-full bg-[#4a47c4] ring-[3px] ring-[#e1e0f7]" />
              <div className="grid grid-cols-[156px_auto] text-[11px] uppercase leading-[14px]">
                <span>Effectivity Date</span><span>Reporting Date</span>
                <span className="text-[12px] normal-case leading-[18px]">{formatDate(effectivityDate)}</span><span className="text-[12px] normal-case leading-[18px]">{formatDate(reportingDate)}</span>
              </div>
              <div className="mt-[7px] flex items-center gap-2">
                <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#e9e8fb] text-[12px] text-[#4a47c4]">{employer.name[0]}</span>
                <p className="text-[12px] leading-[18px]">{employer.name}<br /><span className="text-[11px]">{employer.employerNo}</span></p>
              </div>
            </li>)}
            <li className="relative h-[22px]" aria-hidden="true">
              <CircleCheck size={22} strokeWidth={1.4} className="absolute -left-[11px] top-0 bg-white text-[#c4c4c4]" />
            </li>
          </ol>
          </>}
        </section>
      </div>
    </div>
  </MemberPage>
}

// [tab label, API fund code]
const fundTabs = [
  ['Monthly Contributions', 'MONTHLY'], ['SE/VM Contributions', 'SE_VM'], ['Flexi-fund', 'FLEXI_FUND'],
  ['Mandatory Provident Fund', 'MPF'], ['Pension Booster', 'PENSION_BOOSTER'],
]
const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// Contributions card: fund tabs on the left, a paged year-by-month table and its summary on the right.
// Rows come from GET /api/me/contributions?fund=…, already pivoted by year (newest first).
function MyContributions() {
  const [fund, setFund] = useState(fundTabs[0][1])
  const [size, setSize] = useState(10)
  const [pageNo, setPageNo] = useState(0)
  const { data, error, loading } = useApi(`/me/contributions?fund=${fund}`)
  const rows = data?.years ?? []
  const pages = Math.max(1, Math.ceil(rows.length / size))
  const shown = rows.slice(pageNo * size, (pageNo + 1) * size)
  const s = data?.summary
  const summary = [
    ['(A) Total Number of Contributions Displayed', s?.displayed], ['(B) Total Number of Contributions not Displayed', s?.notDisplayed],
    ['Total Number of Contributions Posted (A) + (B)', s?.posted], ['Total Amount of Contributions', s && formatMoney(s.totalAmount)],
  ]
  // [label, target page, accessible name]; page numbers have no name of their own.
  const pager = [['«', 0, 'First page'], ['‹', pageNo - 1, 'Previous page'],
    ...Array.from({ length: pages }, (_, n) => [n + 1, n]), ['›', pageNo + 1, 'Next page'], ['»', pages - 1, 'Last page']]

  return <MemberPage tab="My Contributions" crumb="Contributions">
    <section className="mt-[22px] rounded-md bg-white px-4 pb-12 pt-7 shadow-[0_2px_8px_rgba(30,60,110,.07)] sm:px-8">
      <h2 className="flex items-center gap-3 border-b border-[#e9ecef] pb-1.5 pl-4 text-[16px] font-medium text-[#1f1f1f]">
        <HandCoins size={18} strokeWidth={2} /> Contributions
      </h2>

      <div className="mt-10 flex flex-col md:flex-row">
        <div role="tablist" aria-orientation="vertical" aria-label="Contribution type" className="flex shrink-0 flex-col md:w-[249px]">
          {fundTabs.map(([name, code]) => <button key={code} type="button" role="tab" aria-selected={code === fund} aria-controls="contributions-pane"
            onClick={() => { setFund(code); setPageNo(0) }}
            className={`flex h-[34px] items-center pl-6 text-left text-[12px] uppercase first:rounded-tl-md ${code === fund ? 'bg-[#f6f7f7] text-[#1f1f1f]' : 'border-t border-white bg-[#dbeaf7] text-[#2a5ab0] hover:bg-[#cfe2f3]'}`}>
            {name}
          </button>)}
        </div>

        <div id="contributions-pane" role="tabpanel" className="min-w-0 flex-1 rounded-b-md bg-[#f6f7f7] px-4 pb-6 pt-8 md:rounded-r-md md:rounded-bl-none md:pl-9 md:pr-[35px]">
          <label className="inline-flex items-center gap-2 text-[12px] text-[#1f1f1f]">
            <span className="relative">
              <select value={size} onChange={e => { setSize(Number(e.target.value)); setPageNo(0) }}
                className="h-[30px] w-[69px] appearance-none rounded border border-[#ced4da] bg-white pl-2 text-[13px] text-[#1f1f1f]">
                {[10, 25, 50, 100].map(n => <option key={n}>{n}</option>)}
              </select>
              <ChevronDown size={14} strokeWidth={2} aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
            </span>
            entries per page
          </label>

          <div className="mt-[9px] overflow-x-auto">
            <table className="w-full min-w-[900px] table-fixed text-[12px] leading-[18px] text-[#1f1f1f]">
              <thead className="bg-[#e3f0fa] uppercase tracking-[.08em]">
                <tr>{['Year', ...monthNames].map((m, i) => <th key={m} scope="col" className={`h-[34px] font-normal ${i ? '' : 'w-[74px]'}`}>{m}</th>)}</tr>
              </thead>
              <tbody>
                {shown.map(({ year, months }, i) => <tr key={year} className={i % 2 ? '' : 'bg-[#e9eaeb]'}>
                  <th scope="row" className={`h-[35px] font-normal ${i % 2 ? 'bg-[#e5e7e9]' : 'bg-[#d6d9dc]'}`}>{year}</th>
                  {months.map((v, m) => <td key={m} className="pr-2 text-right">{formatMoney(v)}</td>)}
                </tr>)}
                {!shown.length && <tr><td colSpan={13} className="h-[35px] bg-[#e9eaeb] text-center">
                  {loading ? 'Loading…' : error ? error.message : 'No data available in table'}
                </td></tr>}
              </tbody>
            </table>
          </div>

          <div className="mt-[11px] flex flex-wrap items-center justify-between gap-3 text-[12px] text-[#1f1f1f]">
            <p>Showing {rows.length ? pageNo * size + 1 : 0} to {pageNo * size + shown.length} of {rows.length} entries</p>
            <nav aria-label="Pagination" className="flex items-center gap-[3px] text-[13px]">
              {pager.map(([label, target, name]) => {
                const current = !name && target === pageNo
                const disabled = !!name && (target < 0 || target >= pages || target === pageNo)
                return <button key={name ?? label} type="button" disabled={disabled} aria-label={name} aria-current={current ? 'page' : undefined}
                  onClick={() => setPageNo(target)}
                  className={`h-[35px] min-w-[35px] rounded px-2 ${current ? 'bg-[#2e4b9f] text-[15px] text-white' : 'text-[#2a5ab0] hover:bg-[#e3f0fa] disabled:text-[#b8b8b8] disabled:hover:bg-transparent'}`}>
                  {label}
                </button>
              })}
            </nav>
          </div>

          <p className="mt-[67px] inline-block rounded-t-sm bg-[#d9e8f5] px-1.5 text-[11px] uppercase leading-[17px] text-[#2a4a7a]">Summary</p>
          <table className="w-full border border-[#e6e6e6] text-[12px] text-[#1f1f1f]">
            <tbody className="divide-y divide-[#e6e6e6]">
              {summary.map(([label, value], i) => <tr key={label} className={`h-8 ${i % 2 ? '' : 'bg-[#e9eaeb]'}`}>
                <th scope="row" className="w-[41.7%] border-r border-[#e6e6e6] pl-[13px] pr-3 text-left font-normal">{label}</th>
                <td className="pl-3">{value}</td>
              </tr>)}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  </MemberPage>
}

const memberPages = { 'member-details': MemberDetails, 'my-contributions': MyContributions }

// Dashboard card: monthly contribution totals from the same endpoint as My Contributions.
function ContributionsCard() {
  const { data, error } = useApi('/me/contributions?fund=MONTHLY')
  const asOf = new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
  return <Card>
    <CardTitle icon={HandCoins}>View Contributions</CardTitle>
    <CardImage icon={Monitor} />
    {error ? <LoadError error={error} /> : <>
      <div className="mt-4 flex items-start justify-between gap-4">
        <div>
          <p className="text-[26px] font-normal leading-tight text-[#1f1f1f]">{data ? `₱ ${formatMoney(data.summary.totalAmount)}` : '₱ …'}</p>
          <p className="text-[11px] text-[#1f1f1f]">Total amount of contributions</p>
        </div>
        <a href={routes['My Contributions']} className="mt-0.5 whitespace-nowrap rounded bg-[#2b4b9b] px-2 py-1 text-[14.5px] font-normal leading-[22px] text-white hover:bg-[#233f86]">View Contributions</a>
      </div>
      <div className="mt-6 flex items-center gap-2">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-[#a3d9b8] bg-[#e1f5e8] text-[11.5px] text-[#157347]">{data?.summary.posted ?? '…'}</span>
        <div>
          <p className="flex items-center gap-1 text-[16px] font-normal leading-tight text-[#157347]"><ArrowUp size={16} strokeWidth={1.8} /> Total number of contribution posted</p>
          <p className="text-[10px] uppercase text-[#555]">As of {asOf}</p>
        </div>
      </div>
    </>}
  </Card>
}

export default function Dashboard({ page = 'home' }) {
  const { me, error } = useSession('MEMBER') // signed out -> /login; admins -> /admin
  const [open, setOpen] = useState(false)
  const [menu, setMenu] = useState(null)
  const navRef = useRef(null)

  // Close the open dropdown on an outside click or Escape.
  useEffect(() => {
    if (!menu) return
    const onDown = e => { if (!navRef.current?.contains(e.target)) setMenu(null) }
    const onKey = e => { if (e.key === 'Escape') setMenu(null) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [menu])
  const clock = useClock()
  // Member Information pages center the header in the same 1540px frame as their content; the dashboard runs full width.
  const Page = memberPages[page]
  const boxed = Boolean(Page)
  const path = page === 'home' ? routes.Dashboard : `/${page}`

  if (!me) return <div className="flex min-h-screen items-center justify-center bg-[#e8f4fb] px-4 font-sans">
    {error ? <LoadError error={error} /> : <Loading />}
  </div>

  return (
    <MeContext.Provider value={me}>
    <div className="min-h-screen bg-[#e8f4fb] font-sans">
      {/* Top bar */}
      <header className="relative z-10 bg-[#f8f7fc] font-dash text-[#2a3f8f] shadow-[0_3px_8px_rgba(30,50,110,.08)]">
        <div className={`flex h-[55px] items-center justify-between gap-4 px-4 ${boxed ? 'mx-auto max-w-[1540px] sm:pl-6 sm:pr-3.5' : 'sm:pl-[34px] sm:pr-6'}`}>
          <div className="flex items-center gap-2.5">
            {/* Placeholder logo: replace public/brand-logo.svg with your own file. */}
            <img src="/favicon.svg.png" alt="" className="h-[40px] w-auto shrink-0" />
            <div className="font-sans leading-none">
              <p className="text-[9px] font-medium uppercase tracking-[.14em] text-[#000000]">Republic of the Philippines</p>
              <p className="mt-1 text-[14.5px] font-black uppercase tracking-[-.01em] text-[#1f3a93]">Social Security System</p>
            </div>
          </div>
          <div className="flex items-center gap-4 sm:gap-[21px]">
            <span className="hidden h-[41px] items-center gap-2.5 whitespace-nowrap rounded-md bg-[#fbebe3] px-3.5 text-[14.5px] font-medium text-[#2a3f8f] md:flex">
              <CalendarDays size={19} strokeWidth={2.2} className="text-[#2e4fb0]" /> {clock}
            </span>
            <button aria-label="Updates" className="hidden text-[#1f3a93] hover:text-brand sm:block"><Layers size={24} strokeWidth={2.2} /></button>
            <button aria-label="Notifications" className="hidden text-[#1f3a93] hover:text-brand sm:block"><Bell size={21} strokeWidth={2.2} fill="currentColor" /></button>
            <span className="rounded-full ring-2 ring-white"><Avatar size={38} /></span>
            <button onClick={() => setOpen(!open)} aria-label="Menu" className="text-[#1f3a93] nav:hidden">{open ? <X size={22} /> : <Menu size={22} />}</button>
          </div>
        </div>

        {/* Primary nav */}
        <nav ref={navRef} className={`border-t border-[#e9e8f0] ${open ? 'block' : 'hidden'} nav:block`} aria-label="Dashboard navigation">
          <ul className={`flex flex-col px-4 sm:px-[34px] nav:h-[54px] nav:flex-row nav:items-center nav:gap-7 min-[1500px]:gap-[54px] ${boxed ? 'mx-auto max-w-[1540px]' : 'nav:pl-[46px]'}`}>
            {navItems.map(([label, Icon, children], i) => {
              const trigger = 'flex items-center gap-2.5 whitespace-nowrap rounded-md py-2.5 text-[16px] font-medium text-[#2a3f8f] transition-colors nav:-mx-3 nav:px-3 nav:py-1.5'
              if (!children) return <li key={label} className={i === 0 ? 'nav:min-w-[134px]' : undefined}>
                <a href={routes[label] ?? '#'} aria-current={routes[label] === path ? 'page' : undefined} className={`${trigger} hover:text-brand`}>
                  <Icon size={19} strokeWidth={2.1} className="shrink-0 text-[#2e4fb0]" /> {label}
                </a>
              </li>
              const expanded = menu === label
              const current = children.some(([sub]) => routes[sub] === path)
              const id = `menu-${i}`
              return <li key={label} className="relative">
                <button type="button" aria-expanded={expanded} aria-controls={id} onClick={() => setMenu(expanded ? null : label)}
                  className={`${trigger} w-full ${expanded || current ? 'bg-[#dbe8f5]' : 'hover:bg-[#dbe8f5]/60'}`}>
                  <Icon size={19} strokeWidth={2.1} className="shrink-0 text-[#2e4fb0]" /> {label}
                  <ChevronDown size={15} strokeWidth={2} aria-hidden="true" className="-ml-1 shrink-0 text-[#4a5c9a]" />
                </button>
                <ul id={id} hidden={!expanded}
                  className="z-20 pb-2 pl-7 nav:absolute nav:left-0 nav:top-full nav:mt-0.5 nav:w-80 nav:rounded-md nav:bg-white nav:py-1 nav:pl-0 nav:shadow-[0_4px_18px_rgba(20,40,90,.14)]">
                  {children.map(([sub, SubIcon, disabled]) => <li key={sub}>
                    {disabled
                      ? <span aria-disabled="true" className="flex min-h-[38px] cursor-not-allowed items-center gap-3 px-[18px] py-1.5 text-[16px] leading-[18px] text-[#9a9a9a]">
                          <SubIcon size={19} strokeWidth={2} className="shrink-0" /> {sub}
                        </span>
                      : <a href={routes[sub] ?? '#'} aria-current={routes[sub] === path ? 'page' : undefined} onClick={() => setMenu(null)} className="flex min-h-[38px] items-center gap-3 px-[18px] py-1.5 text-[16px] leading-[18px] text-[#2a3f8f] transition-colors hover:text-[#2e9bd6]">
                          <SubIcon size={19} strokeWidth={2} className="shrink-0" /> {sub}
                        </a>}
                  </li>)}
                </ul>
              </li>
            })}
            <li>
              <button type="button" onClick={signOut} className="flex items-center gap-2.5 whitespace-nowrap py-2.5 text-[16px] font-medium text-[#2a3f8f] transition-colors hover:text-brand">
                <LogOut size={19} strokeWidth={2.1} className="shrink-0 text-[#2e4fb0]" /> Sign Out
              </button>
            </li>
          </ul>
        </nav>
      </header>

      {Page ? <Page /> : <main className="space-y-6 px-4 pt-8 sm:px-[26px] sm:pt-[62px]">

        {/* Welcome hero */}
        <section className="rounded-md bg-white px-5 pb-10 pt-6 shadow-[0_2px_8px_rgba(30,60,110,.07)] sm:px-10 sm:pb-12 sm:pt-[30px]">
          <h1 className="text-[26px] font-normal leading-tight text-[#2a4fa0] sm:text-[30px]">Mabuting araw!</h1>
          <p className="mt-4 max-w-[690px] text-[14.5px] leading-[18px] text-[#1f1f1f]">We're thrilled to present our improved Member Portal designed with you in mind. Experience a seamless journey as you access your account information, benefits, and more - all at your fingertips.</p>
          <div className="mt-12 flex flex-col gap-5 sm:ml-[13px] sm:mt-[52px] sm:flex-row sm:items-center sm:gap-[26px]">
            <Avatar size={86} />
            <MemberIdentity />
          </div>
        </section>

        {/* Three cards */}
        <div className="grid gap-6 lg:grid-cols-3">
          <ContributionsCard />

          <Card>
            <CardTitle icon={Calculator}>Pay Contributions</CardTitle>
            <div className="pt-4">
              <PrnNotice>You don't have a generated PRN to pay your contribution yet. You can create one by</PrnNotice>
            </div>
          </Card>

          <Card>
            <CardTitle icon={Smartphone}>Pay Loans</CardTitle>
            <CardImage icon={Smartphone} />
            <div className="mt-4">
              <PrnNotice>Are you planning to pay for your loan? You haven't generated a PRN for payment yet. You can create one by</PrnNotice>
            </div>
          </Card>
        </div>

        {/* Services carousel + Quick Links */}
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2"><Card>
            <CardTitle icon={Pointer} tone="bg-[#fde7c4] text-[#f39c12]">Services</CardTitle>
            <ServicesCarousel items={services} />
          </Card></div>

          <Card>
            <CardTitle icon={Link2}>Quick Links</CardTitle>
            <ul className="mt-5 space-y-6 sm:pl-1.5">
              {quickLinks.map(([label, Icon]) => (
                <li key={label}>
                  <a href="#" className="group flex items-center gap-3 text-[17px] font-normal leading-[18px] text-[#1a5fd6]">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-[#d3e6f5]">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#e6f1fa] text-[#2b4b9b]"><Icon size={20} strokeWidth={2} /></span>
                    </span>
                    <span className="max-w-[255px] group-hover:underline">{label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </main>}

      <footer className="flex flex-col items-center justify-between gap-3 px-4 pb-4 pt-12 text-[12px] sm:flex-row sm:px-[26px] sm:pt-[62px]">
        <p className="text-[#555]">SSS Copyright © 2024 Terms of Service<span className="mx-1.5">·</span>
          <a href="/" className="text-[#1f3a8a] hover:underline">Terms of Service</a>
          <span className="mx-1 border-l border-[#b8b8b8]" />
          <a href="/" className="text-[#1f3a8a] hover:underline">Data Privacy Notice</a>
        </p>
        <div className="flex gap-2.5">{socials.map(([name, Icon]) => (
          <a key={name} href="#" aria-label={name} className="flex h-[15px] w-[15px] items-center justify-center rounded-[3px] bg-[#2b5ab8] text-white hover:bg-[#1f3a8a]">
            <Icon size={10} strokeWidth={2.4} />
          </a>
        ))}</div>
      </footer>
    </div>
    </MeContext.Provider>
  )
}
