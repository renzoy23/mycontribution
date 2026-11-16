import React, { useState } from 'react'
import { Pencil, Plus } from 'lucide-react'
import { api, useApi } from '../lib/api'
import { query, useDebounced, useForm } from './hooks'
import { Alert, Button, Card, Field, FormGrid, PageHeader, SearchBox, Table } from './ui'

const empty = { employerNo: '', name: '' }

// Employers referenced by coverage history (and contributions in the next step). One form adds or edits.
export default function EmployersPage() {
  const [search, setSearch] = useState('')
  const q = useDebounced(search.trim())
  const { data, error, loading, reload } = useApi(`/admin/employers${query({ q })}`)
  const form = useForm(empty)
  const [editing, setEditing] = useState(null)
  const [saved, setSaved] = useState('')

  const startEdit = e => { setEditing(e.id); setSaved(''); form.reset({ employerNo: e.employerNo, name: e.name }) }
  const cancel = () => { setEditing(null); form.reset(empty) }

  const onSubmit = e => {
    e.preventDefault()
    form.submit(async v => {
      if (editing) await api(`/admin/employers/${editing}`, { method: 'PATCH', body: v })
      else await api('/admin/employers', { method: 'POST', body: v })
      setSaved(editing ? 'Employer updated.' : 'Employer added.')
      cancel()
      reload()
    })
  }

  return <>
    <PageHeader title="Employers" subtitle="Employers that coverage history entries refer to." />
    <div className="space-y-6">
      <form onSubmit={onSubmit} noValidate>
        <Card title={editing ? 'Edit employer' : 'Add employer'}>
          <div className="mb-4 space-y-3"><Alert>{form.error}</Alert><Alert tone="success">{saved}</Alert></div>
          <FormGrid>
            <Field label="Employer ID number" required placeholder="00-0000000-0" {...form.field('employerNo')} />
            <Field label="Employer name" required upper {...form.field('name')} />
          </FormGrid>
          <div className="mt-5 flex gap-2">
            <Button type="submit" busy={form.busy}>{editing ? 'Save employer' : <><Plus size={15} /> Add employer</>}</Button>
            {editing && <Button tone="secondary" onClick={cancel}>Cancel</Button>}
          </div>
        </Card>
      </form>

      <Card>
        <div className="mb-4"><SearchBox value={search} onChange={setSearch} placeholder="Search employer name or ID number" /></div>
        {error && <div className="mb-4"><Alert>{error.message}</Alert></div>}
        <Table columns={['Employer ID', 'Name', 'Coverage entries', '']} loading={loading && !data} empty={q ? 'No employers match.' : 'No employers yet.'}>
          {data?.items.map(e => <tr key={e.id} className={editing === e.id ? 'bg-[#f3f7fc]' : ''}>
            <td className="px-4 py-3 font-mono text-[12.5px]">{e.employerNo}</td>
            <td className="px-4 py-3 font-semibold">{e.name}</td>
            <td className="px-4 py-3">{e.coverageCount}</td>
            <td className="px-4 py-3 text-right">
              <button type="button" onClick={() => startEdit(e)} aria-label={`Edit ${e.name}`} className="rounded p-1.5 text-[#2a5ab0] hover:bg-[#eef3fb]"><Pencil size={15} /></button>
            </td>
          </tr>)}
        </Table>
      </Card>
    </div>
  </>
}
