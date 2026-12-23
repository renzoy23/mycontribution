import React, { useMemo, useState } from 'react'
import { Pencil, Plus } from 'lucide-react'
import { api, useApi } from '../lib/api'
import { formatDateTime, formatMoney } from '../lib/format'
import { Alert, Button, Card, Field } from './ui'

// The member's contribution grid, as the member sees it on My Contributions, but editable one year
// row at a time. The server decides what each month's change means (new, corrected, voided,
// re-posted) and requires a reason for corrections and voids.

export const funds = [
  ['MONTHLY', 'Monthly Contributions'], ['SE_VM', 'SE/VM Contributions'], ['FLEXI_FUND', 'Flexi-fund'],
  ['MPF', 'Mandatory Provident Fund'], ['PENSION_BOOSTER', 'Pension Booster'],
]
const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const emptyMonths = Array(12).fill(null)

// '1,950.50' or '1950.5' -> 1950.5; blank -> 0; anything else -> NaN.
const parseAmount = text => {
  const clean = String(text ?? '').replace(/,/g, '').trim()
  if (!clean) return 0
  return /^\d{1,10}(\.\d{1,2})?$/.test(clean) ? Number(clean) : NaN
}
const postedAmount = cell => (cell?.status === 'POSTED' ? cell.amount : '')

export default function ContributionsTab({ memberId }) {
  const [fund, setFund] = useState('MONTHLY')
  const { data, error, setData } = useApi(`/admin/members/${memberId}/contributions?fund=${fund}`)
  const [editing, setEditing] = useState(null) // year being edited
  const [newYear, setNewYear] = useState(String(new Date().getFullYear()))
  const [yearError, setYearError] = useState('')
  const [notice, setNotice] = useState('')

  // A year being added that has no rows yet appears as an empty row at the right place.
  const rows = useMemo(() => {
    const list = [...(data?.years ?? [])]
    if (editing && !list.some(y => y.year === editing)) list.push({ year: editing, months: emptyMonths, total: '0.00' })
    return list.sort((a, b) => b.year - a.year)
  }, [data, editing])

  const switchFund = code => { setFund(code); setEditing(null); setNotice('') }

  const addYear = () => {
    const y = Number(newYear)
    if (!Number.isInteger(y) || y < 1950 || y > 2100) return setYearError('Enter a year from 1950 to 2100.')
    setYearError('')
    setNotice('')
    setEditing(y)
  }

  // The save response is the fresh grid, so it replaces the data directly (no reload flicker).
  const onSaved = ({ changed, ...grid }) => {
    setData(grid)
    setEditing(null)
    setNotice(changed ? `Saved ${changed} change${changed === 1 ? '' : 's'}.` : 'No changes to save.')
  }

  return <Card title="Contributions" actions={<span className="text-[12.5px] text-[#5a6478]">Shown to the member on My Contributions. Voided entries are hidden from them.</span>}>
    <div>
      <div role="tablist" aria-label="Fund" className="flex flex-wrap gap-1">
        {funds.map(([code, name]) => <button key={code} type="button" role="tab" aria-selected={code === fund} onClick={() => switchFund(code)}
          className={`h-[36px] rounded-t-md px-4 text-[12px] font-semibold uppercase ${code === fund ? 'bg-[#f6f7f7] text-[#1f1f1f]' : 'bg-[#dbeaf7] text-[#2a5ab0] hover:bg-[#cfe2f3]'}`}>
          {name}
        </button>)}
      </div>

      <div role="tabpanel" className="min-w-0 rounded-b-md rounded-tr-md bg-[#f6f7f7] p-4 md:p-6">
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <Field label="Year" name="new-year" type="number" min="1950" max="2100" value={newYear} onChange={setNewYear} error={yearError} className="w-32" />
          <Button tone="secondary" onClick={addYear} disabled={editing !== null}><Plus size={15} /> Add or edit year</Button>
          <div className="ml-auto"><Alert tone="success">{notice}</Alert></div>
        </div>
        {error && <div className="mb-4"><Alert>{error.message}</Alert></div>}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] table-fixed text-[12px] leading-[18px] text-[#1f1f1f]">
            <thead className="bg-[#e3f0fa] uppercase tracking-[.06em]">
              <tr>
                <th scope="col" className="h-[34px] w-[84px] font-semibold">Year</th>
                {monthNames.map(m => <th key={m} scope="col" className="font-semibold">{m}</th>)}
                <th scope="col" className="w-[92px] font-semibold">Total</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => row.year === editing
                ? <YearEditor key={row.year} memberId={memberId} fund={fund} row={row} onCancel={() => setEditing(null)} onSaved={onSaved} />
                : <tr key={row.year} className={i % 2 ? '' : 'bg-[#e9eaeb]'}>
                    <th scope="row" className={`h-[36px] font-normal ${i % 2 ? 'bg-[#e5e7e9]' : 'bg-[#d6d9dc]'}`}>
                      <span className="inline-flex items-center gap-1">{row.year}
                        <button type="button" onClick={() => { setNotice(''); setEditing(row.year) }} disabled={editing !== null} aria-label={`Edit ${row.year}`}
                          className="rounded p-1 text-[#2a5ab0] hover:bg-white disabled:opacity-30"><Pencil size={13} /></button>
                      </span>
                    </th>
                    {row.months.map((cell, m) => <td key={m} className="pr-2 text-right">
                      {cell?.status === 'VOIDED'
                        ? <span title={`Voided: ${cell.voidReason}`} className="cursor-help text-[#9a9a9a] line-through">{formatMoney(cell.amount)}</span>
                        : <span title={cell ? `Encoded by ${cell.encodedBy}, ${formatDateTime(cell.encodedAt)}` : undefined}>{formatMoney(cell?.amount)}</span>}
                    </td>)}
                    <td className="pr-2 text-right font-semibold">{formatMoney(row.total)}</td>
                  </tr>)}
              {!rows.length && <tr><td colSpan={14} className="h-[40px] bg-[#e9eaeb] text-center text-[#5a6478]">
                {data ? 'No contributions for this fund yet. Pick a year above and choose "Add or edit year".' : 'Loading…'}
              </td></tr>}
            </tbody>
          </table>
        </div>

        {data && <table className="mt-6 w-full max-w-xl border border-[#e6e6e6] text-[12.5px]">
          <caption className="mb-1 text-left text-[11px] font-semibold uppercase tracking-wide text-[#2a4a7a]">Summary</caption>
          <tbody className="divide-y divide-[#e6e6e6]">
            {[['Posted contributions', data.summary.posted], ['Total amount posted', formatMoney(data.summary.totalAmount)], ['Voided entries (hidden from the member)', data.summary.voided]]
              .map(([label, value], i) => <tr key={label} className={`h-8 ${i % 2 ? '' : 'bg-[#e9eaeb]'}`}>
                <th scope="row" className="w-2/3 border-r border-[#e6e6e6] pl-3 text-left font-normal">{label}</th>
                <td className="pl-3">{value}</td>
              </tr>)}
          </tbody>
        </table>}
      </div>
    </div>
  </Card>
}

// One year row in edit mode, plus a second row for the reason, fill helper and buttons.
function YearEditor({ memberId, fund, row, onCancel, onSaved }) {
  const original = row.months.map(postedAmount)
  const [values, setValues] = useState(original)
  const [reason, setReason] = useState('')
  const [fill, setFill] = useState('')
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const amounts = values.map(parseAmount)
  const changed = amounts.map((a, i) => a !== parseAmount(original[i]))
  // Changing or clearing an amount that was posted is a correction and needs a reason.
  const correcting = changed.some((c, i) => c && parseAmount(original[i]) > 0)
  const total = amounts.reduce((sum, a) => sum + (Number.isNaN(a) ? 0 : a), 0)

  const setMonth = (i, v) => setValues(list => list.map((x, j) => (j === i ? v : x)))
  const fillEmpty = () => {
    if (!(parseAmount(fill) > 0)) return setErrors({ fill: 'Enter an amount to fill with.' })
    setErrors({})
    setValues(list => list.map(v => (parseAmount(v) > 0 ? v : fill)))
  }

  async function save() {
    const bad = Object.fromEntries(amounts.flatMap((a, i) => (Number.isNaN(a) ? [[`months.${i}`, 'Invalid amount']] : [])))
    if (correcting && !reason.trim()) bad.reason = 'Give a reason for changing or removing a posted amount.'
    setErrors(bad)
    setError(Object.keys(bad).some(k => k.startsWith('months.')) ? 'Please fix the highlighted months.' : '')
    if (Object.keys(bad).length) return

    setBusy(true)
    try {
      const result = await api(`/admin/members/${memberId}/contributions/${fund}/${row.year}`, { method: 'PUT', body: { months: values, reason } })
      onSaved(result)
    } catch (err) {
      if (err.status === 401) return window.location.replace('/login')
      setErrors(Object.fromEntries((err.details ?? []).map(d => [d.field, d.message])))
      setError(err.message)
      setBusy(false)
    }
  }

  const onKeyDown = e => {
    if (e.key === 'Enter') { e.preventDefault(); save() }
    if (e.key === 'Escape') onCancel()
  }

  return <>
    <tr className="bg-[#fffbea] outline outline-2 outline-[#2b4b9b]">
      <th scope="row" className="h-[44px] bg-[#fff3c4] font-semibold">{row.year}</th>
      {values.map((v, i) => {
        const cell = row.months[i]
        const err = errors[`months.${i}`]
        return <td key={i} className="px-0.5">
          <input value={v} onChange={e => setMonth(i, e.target.value)} onKeyDown={onKeyDown} inputMode="decimal" placeholder="0.00"
            aria-label={`${monthNames[i]} ${row.year}`} aria-invalid={Boolean(err)} title={err ?? (cell?.status === 'VOIDED' ? `Voided: ${cell.voidReason}` : undefined)}
            className={`h-8 w-full rounded border px-1.5 text-right text-[12px] outline-none focus:border-[#2b4b9b] focus:ring-2 focus:ring-[#2b4b9b]/20
              ${err ? 'border-[#d92d20] bg-[#fdf1f2]' : changed[i] ? 'border-[#e0a800] bg-[#fff4cc]' : 'border-[#cfd6e4] bg-white'}`} />
        </td>
      })}
      <td className="pr-2 text-right font-semibold">{formatMoney(total)}</td>
    </tr>
    <tr className="bg-[#fffbea]">
      <td colSpan={14} className="px-3 pb-4 pt-2">
        <div className="flex flex-wrap items-end gap-3">
          <Field label={correcting ? 'Reason for the change (required)' : 'Reason (optional)'} name="contribution-reason" value={reason} onChange={setReason}
            error={errors.reason} required={correcting} className="min-w-[280px] flex-1" placeholder="e.g. Employer remitted a corrected amount" onKeyDown={onKeyDown} />
          <Field label="Fill empty months with" name="contribution-fill" value={fill} onChange={setFill} error={errors.fill} className="w-44" placeholder="1950.00" inputMode="decimal" />
          <Button tone="secondary" onClick={fillEmpty}>Fill</Button>
          <Button busy={busy} onClick={save}>Save {row.year}</Button>
          <Button tone="secondary" onClick={onCancel}>Cancel</Button>
        </div>
        <p className="mt-2 text-[11.5px] text-[#6b7280]">
          Highlighted months have changed. Leave a month blank (or 0) for no contribution; clearing a posted month voids it. Enter saves, Esc cancels.
        </p>
        {error && <div className="mt-2"><Alert>{error}</Alert></div>}
      </td>
    </tr>
  </>
}
