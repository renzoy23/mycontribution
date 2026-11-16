import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useApi } from '../lib/api'
import { formatDateTime } from '../lib/format'
import { query, useDebounced } from './hooks'
import { Alert, Badge, ButtonLink, Card, Field, PageHeader, Pagination, SearchBox, Table } from './ui'

const roleOptions = [{ value: '', label: 'All roles' }, { value: 'ADMIN', label: 'Admins' }, { value: 'MEMBER', label: 'Members' }]
const statusOptions = [{ value: '', label: 'Any status' }, { value: 'ACTIVE', label: 'Active' }, { value: 'LOCKED', label: 'Locked' }, { value: 'DISABLED', label: 'Disabled' }]

export default function UsersPage() {
  const [search, setSearch] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const q = useDebounced(search.trim())
  const { data, error, loading } = useApi(`/admin/users${query({ q, role, status, page, pageSize: 20 })}`)
  const filter = setter => value => { setter(value); setPage(1) }

  return <>
    <PageHeader title="Accounts" subtitle="Login accounts. Member accounts are created from a member's record."
      actions={<ButtonLink to="/admin/users/new"><Plus size={16} /> New admin account</ButtonLink>} />
    <Card>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <SearchBox value={search} onChange={filter(setSearch)} placeholder="Search username, email, ID number or last name" />
        <Field label="Role" name="role" type="select" options={roleOptions} value={role} onChange={filter(setRole)} className="w-40" />
        <Field label="Status" name="status" type="select" options={statusOptions} value={status} onChange={filter(setStatus)} className="w-40" />
      </div>
      {error && <div className="mb-4"><Alert>{error.message}</Alert></div>}
      <Table columns={['Username', 'Role', 'Member', 'Status', 'Last sign-in']} loading={loading} empty="No accounts match.">
        {data?.items.map(u => <tr key={u.id} className="hover:bg-[#f7faff]">
          <td className="px-4 py-3"><Link to={`/admin/users/${u.id}`} className="font-semibold text-[#2a5ab0] hover:underline">{u.username}</Link>
            {u.mustChangePassword && <span className="ml-2 text-[11.5px] text-[#8a5300]">temporary password</span>}</td>
          <td className="px-4 py-3"><Badge value={u.role} /></td>
          <td className="px-4 py-3">{u.member ? <Link to={`/admin/members/${u.member.id}`} className="text-[#2a5ab0] hover:underline">{u.member.name}</Link> : '—'}</td>
          <td className="px-4 py-3"><Badge value={u.status} /></td>
          <td className="px-4 py-3 text-[#5a6478]">{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : 'Never'}</td>
        </tr>)}
      </Table>
      {data && <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />}
    </Card>
  </>
}
