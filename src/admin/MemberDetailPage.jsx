import React, { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { api, useApi } from '../lib/api'
import { formatDate } from '../lib/format'
import AccountPanel from './AccountPanel'
import ContributionsTab from './ContributionsTab'
import { useForm } from './hooks'
import { addressFields, addressSlots, formToMember, idCardFields, memberFieldGroups, memberToForm } from './memberForm'
import { Alert, Badge, Button, Card, Field, FormGrid, LoadState, PageHeader, Table, TempPasswordNotice } from './ui'

const tabs = [['profile', 'Profile'], ['address', 'Address & contact'], ['id-card', 'ID card'], ['coverage', 'Coverage history'], ['contributions', 'Contributions'], ['account', 'Login account']]

// One member's record, edited section by section. Each section saves on its own and reloads the record.
export default function MemberDetailPage() {
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab = tabs.some(([key]) => key === params.get('tab')) ? params.get('tab') : 'profile'
  const { data, error, reload } = useApi(`/admin/members/${id}`)

  // A just-created member arrives with its temporary password in navigation state. Keep it in memory
  // for this visit only, and drop it from browser history so Back/Reload never shows it again.
  const [created] = useState(location.state)
  useEffect(() => {
    if (location.state) navigate(location.pathname + location.search, { replace: true, state: null })
  }, [location, navigate])

  if (!data) return <><PageHeader title="Member" back={{ to: '/admin/members', label: 'Members' }} /><LoadState error={error} /></>
  const { member, account } = data

  return <>
    <PageHeader title={member.name} back={{ to: '/admin/members', label: 'Members' }}
      subtitle={<span className="flex flex-wrap items-center gap-3">
        <span className="font-mono">{member.memberNo}</span>
        {account ? <span className="flex items-center gap-1.5">Login: {account.username} <Badge value={account.status} /></span> : <Badge value="NONE" label="No login account" />}
        <span>Updated {formatDate(member.updatedAt)}</span>
      </span>} />

    {created?.created && <div className="mb-5 space-y-3">
      <Alert tone="success">Member created.</Alert>
      <TempPasswordNotice username={created.username} password={created.temporaryPassword} />
    </div>}

    <div role="tablist" aria-label="Member sections" className="mb-5 flex gap-1 overflow-x-auto border-b border-[#dde5f0]">
      {tabs.map(([key, label]) => <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setParams({ tab: key }, { replace: true })}
        className={`-mb-px whitespace-nowrap border-b-2 px-3.5 py-2.5 text-[13.5px] font-semibold ${tab === key ? 'border-[#2b4b9b] text-[#2b4b9b]' : 'border-transparent text-[#5a6478] hover:text-[#2b4b9b]'}`}>
        {label}
      </button>)}
    </div>

    <div role="tabpanel">
      {tab === 'profile' && <ProfileTab id={id} member={member} onSaved={reload} />}
      {tab === 'address' && <AddressTab id={id} data={data} onSaved={reload} />}
      {tab === 'id-card' && <IdCardTab id={id} idCard={data.idCard} onSaved={reload} />}
      {tab === 'coverage' && <CoverageTab id={id} data={data} onSaved={reload} />}
      {tab === 'contributions' && <ContributionsTab memberId={id} />}
      {tab === 'account' && <AccountTab id={id} member={member} account={account} onSaved={reload} />}
    </div>
  </>
}

// Save button row with the outcome next to it.
function SaveRow({ form, saved, label = 'Save changes' }) {
  return <div className="mt-5 flex flex-wrap items-center gap-3">
    <Button type="submit" busy={form.busy}>{label}</Button>
    {saved && !form.error && <span role="status" className="text-[13px] text-[#14653a]">Saved.</span>}
  </div>
}

function useSaved() {
  const [saved, setSaved] = useState(false)
  useEffect(() => {
    if (!saved) return
    const t = setTimeout(() => setSaved(false), 3000)
    return () => clearTimeout(t)
  }, [saved])
  return [saved, setSaved]
}

function ProfileTab({ id, member, onSaved }) {
  const form = useForm(memberToForm(member))
  const [saved, setSaved] = useSaved()
  const onSubmit = e => {
    e.preventDefault()
    form.submit(async v => {
      const updated = await api(`/admin/members/${id}`, { method: 'PATCH', body: formToMember(v) })
      form.reset(memberToForm(updated.member)) // shows the server's normalized values
      setSaved(true)
      onSaved()
    })
  }
  return <form onSubmit={onSubmit} noValidate className="space-y-6">
    <Alert>{form.error}</Alert>
    {memberFieldGroups.map(([title, fields]) => <Card key={title} title={title}>
      <FormGrid>{fields.map(f => <Field key={f.name} {...f} {...form.field(f.name)} />)}</FormGrid>
    </Card>)}
    <SaveRow form={form} saved={saved} />
  </form>
}

const addressesToForm = data => Object.fromEntries(addressSlots.flatMap(([slot]) => addressFields.map(f => [`${slot}.${f.name}`, data.addresses[slot]?.[f.name] ?? ''])))
const contactToForm = data => ({ landline: data.contact.landline ?? '', mobile: data.contact.mobile ?? '', email: data.contact.email ?? '' })
const idCardToForm = idCard => Object.fromEntries(idCardFields.map(f => [f.name, idCard?.[f.name] ?? '']))

function AddressTab({ id, data, onSaved }) {
  const addresses = useForm(addressesToForm(data))
  const contact = useForm(contactToForm(data))
  const [savedAddresses, setSavedAddresses] = useSaved()
  const [savedContact, setSavedContact] = useSaved()

  const saveAddresses = e => {
    e.preventDefault()
    addresses.submit(async v => {
      const body = Object.fromEntries(addressSlots.map(([slot]) => [slot, Object.fromEntries(addressFields.map(f => [f.name, v[`${slot}.${f.name}`]]))]))
      addresses.reset(addressesToForm(await api(`/admin/members/${id}/addresses`, { method: 'PUT', body })))
      setSavedAddresses(true)
      onSaved()
    })
  }
  const saveContact = e => {
    e.preventDefault()
    contact.submit(async v => {
      contact.reset(contactToForm(await api(`/admin/members/${id}/contact`, { method: 'PUT', body: v })))
      setSavedContact(true)
      onSaved()
    })
  }

  return <div className="space-y-6">
    <form onSubmit={saveAddresses} noValidate>
      <Card title="Addresses">
        <Alert>{addresses.error}</Alert>
        <div className="space-y-6">
          {addressSlots.map(([slot, title]) => <fieldset key={slot}>
            <legend className="mb-3 text-[13px] font-semibold text-[#2a3f8f]">{title}</legend>
            <FormGrid>{addressFields.map(f => <Field key={f.name} {...f} upper {...addresses.field(`${slot}.${f.name}`)} />)}</FormGrid>
          </fieldset>)}
        </div>
        <p className="mt-4 text-[12px] text-[#6b7280]">Leave every field of an address blank to remove it.</p>
        <SaveRow form={addresses} saved={savedAddresses} label="Save addresses" />
      </Card>
    </form>

    <form onSubmit={saveContact} noValidate>
      <Card title="Contact information">
        <Alert>{contact.error}</Alert>
        <FormGrid>
          <Field label="Landline" {...contact.field('landline')} />
          <Field label="Mobile" placeholder="0900-000-0000" {...contact.field('mobile')} />
          <Field label="Email address" type="email" {...contact.field('email')} />
        </FormGrid>
        <SaveRow form={contact} saved={savedContact} label="Save contact" />
      </Card>
    </form>
  </div>
}

function IdCardTab({ id, idCard, onSaved }) {
  const form = useForm(idCardToForm(idCard))
  const [saved, setSaved] = useSaved()
  const onSubmit = e => {
    e.preventDefault()
    form.submit(async v => {
      form.reset(idCardToForm((await api(`/admin/members/${id}/id-card`, { method: 'PUT', body: v })).idCard))
      setSaved(true)
      onSaved()
    })
  }
  return <form onSubmit={onSubmit} noValidate>
    <Card title="Member ID card">
      <Alert>{form.error}</Alert>
      <FormGrid>{idCardFields.map(f => <Field key={f.name} {...f} {...form.field(f.name)} />)}</FormGrid>
      <p className="mt-4 text-[12px] text-[#6b7280]">Leave every field blank to remove the ID card record.</p>
      <SaveRow form={form} saved={saved} />
    </Card>
  </form>
}

const emptyCoverage = { employerId: '', effectivityDate: '', reportingDate: '' }

function CoverageTab({ id, data, onSaved }) {
  const { data: employers } = useApi('/admin/employers')
  const form = useForm(emptyCoverage)
  const [editing, setEditing] = useState(null) // coverage id being edited, or null when adding
  const [error, setError] = useState('')

  const startEdit = row => {
    setEditing(row.id)
    form.reset({ employerId: String(row.employer.id), effectivityDate: row.effectivityDate, reportingDate: row.reportingDate })
  }
  const cancel = () => { setEditing(null); form.reset(emptyCoverage) }

  const onSubmit = e => {
    e.preventDefault()
    form.submit(async v => {
      const body = { ...v, employerId: v.employerId ? Number(v.employerId) : undefined }
      if (editing) await api(`/admin/members/${id}/coverage/${editing}`, { method: 'PATCH', body })
      else await api(`/admin/members/${id}/coverage`, { method: 'POST', body })
      cancel()
      onSaved()
    })
  }

  const remove = async row => {
    if (!window.confirm(`Delete the coverage entry for ${row.employer.name} effective ${formatDate(row.effectivityDate)}?`)) return
    setError('')
    try {
      await api(`/admin/members/${id}/coverage/${row.id}`, { method: 'DELETE' })
      if (editing === row.id) cancel()
      onSaved()
    } catch (err) {
      setError(err.message)
    }
  }

  const employerOptions = [{ value: '', label: employers ? 'Choose an employer…' : 'Loading…' },
    ...(employers?.items ?? []).map(e => ({ value: String(e.id), label: `${e.name} (${e.employerNo})` }))]

  return <div className="space-y-6">
    <form onSubmit={onSubmit} noValidate>
      <Card title={editing ? 'Edit coverage entry' : 'Add coverage entry'}>
        <Alert>{form.error}</Alert>
        <FormGrid>
          <Field label="Employer" required type="select" options={employerOptions} {...form.field('employerId')}
            hint={employers && !employers.items.length ? 'Add employers on the Employers page first.' : undefined} />
          <Field label="Effectivity date" required type="date" {...form.field('effectivityDate')} />
          <Field label="Reporting date" required type="date" {...form.field('reportingDate')} />
        </FormGrid>
        <div className="mt-5 flex gap-2">
          <Button type="submit" busy={form.busy}>{editing ? 'Save entry' : <><Plus size={15} /> Add entry</>}</Button>
          {editing && <Button tone="secondary" onClick={cancel}>Cancel</Button>}
        </div>
      </Card>
    </form>

    <Card title="Coverage history" actions={<span className="text-[12.5px] text-[#5a6478]">Newest first. The newest employer is shown as “Latest ER”.</span>}>
      <Alert>{error}</Alert>
      <Table columns={['Effectivity date', 'Reporting date', 'Employer', 'Employer ID', '']} empty="No coverage history yet.">
        {data.coverage.map((row, i) => <tr key={row.id} className={editing === row.id ? 'bg-[#f3f7fc]' : ''}>
          <td className="px-4 py-3">{formatDate(row.effectivityDate)} {i === 0 && <Badge value="MEMBER" label="Latest" />}</td>
          <td className="px-4 py-3">{formatDate(row.reportingDate)}</td>
          <td className="px-4 py-3">{row.employer.name}</td>
          <td className="px-4 py-3 font-mono text-[12.5px]">{row.employer.employerNo}</td>
          <td className="px-4 py-3 text-right">
            <span className="inline-flex gap-1">
              <button type="button" onClick={() => startEdit(row)} aria-label="Edit entry" className="rounded p-1.5 text-[#2a5ab0] hover:bg-[#eef3fb]"><Pencil size={15} /></button>
              <button type="button" onClick={() => remove(row)} aria-label="Delete entry" className="rounded p-1.5 text-[#b42318] hover:bg-[#fdf0f0]"><Trash2 size={15} /></button>
            </span>
          </td>
        </tr>)}
      </Table>
    </Card>
  </div>
}

function AccountTab({ id, member, account, onSaved }) {
  const form = useForm({ username: '', email: '' })
  const [created, setCreated] = useState(null)
  const { data: user, reload } = useApi(account ? `/admin/users/${account.id}` : null)

  const onSubmit = e => {
    e.preventDefault()
    form.submit(async v => {
      const result = await api('/admin/users', { method: 'POST', body: { ...v, role: 'MEMBER', memberId: Number(id) } })
      setCreated(result)
      onSaved()
    })
  }

  if (account) return <Card title="Login account">
    {created && <div className="mb-5"><TempPasswordNotice username={created.user.username} password={created.temporaryPassword} /></div>}
    {user ? <AccountPanel user={user} showMemberLink={false} onChanged={() => { reload(); onSaved() }} /> : <LoadState />}
  </Card>

  return <form onSubmit={onSubmit} noValidate>
    <Card title="Create a login account">
      <p className="mb-4 text-[13px] text-[#5a6478]">{member.name} has no login account yet. Create one so they can view their records. A temporary password is shown once after saving.</p>
      <Alert>{form.error}</Alert>
      <FormGrid>
        <Field label="Username" required autoComplete="off" hint="3–32 characters: letters, digits, . _ -" {...form.field('username')} />
        <Field label="Email (optional)" type="email" autoComplete="off" {...form.field('email')} />
      </FormGrid>
      <div className="mt-5"><Button type="submit" busy={form.busy}>Create account</Button></div>
    </Card>
  </form>
}
