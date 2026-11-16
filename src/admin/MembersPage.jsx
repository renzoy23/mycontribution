import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useApi } from '../lib/api'
import { formatDate } from '../lib/format'
import { query, useDebounced } from './hooks'
import { Alert, Badge, ButtonLink, Card, PageHeader, Pagination, SearchBox, Table } from './ui'

export default function MembersPage() {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const q = useDebounced(search.trim())
  const { data, error, loading } = useApi(`/admin/members${query({ q, page, pageSize: 20 })}`)

  return <>
    <PageHeader title="Members" subtitle="Member records shown on Member Details. Only administrators can change them."
      actions={<ButtonLink to="/admin/members/new"><Plus size={16} /> New member</ButtonLink>} />
    <Card>
      <div className="mb-4"><SearchBox value={search} onChange={v => { setSearch(v); setPage(1) }} placeholder="Search by ID number or name" /></div>
      {error && <div className="mb-4"><Alert>{error.message}</Alert></div>}
      <Table columns={['ID number', 'Name', 'Type', 'ID status', 'Login account', 'Updated']} loading={loading} empty={q ? 'No members match your search.' : 'No members yet.'}>
        {data?.items.map(m => <tr key={m.id} className="hover:bg-[#f7faff]">
          <td className="px-4 py-3 font-mono text-[12.5px]">{m.memberNo}</td>
          <td className="px-4 py-3"><Link to={`/admin/members/${m.id}`} className="font-semibold text-[#2a5ab0] hover:underline">{m.name}</Link></td>
          <td className="px-4 py-3">{m.membershipType ?? '—'}</td>
          <td className="px-4 py-3">{m.idStatus}</td>
          <td className="px-4 py-3">{m.account ? <span className="flex items-center gap-2">{m.account.username} <Badge value={m.account.status} /></span> : <Badge value="NONE" label="None" />}</td>
          <td className="px-4 py-3 text-[#5a6478]">{formatDate(m.updatedAt)}</td>
        </tr>)}
      </Table>
      {data && <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />}
    </Card>
  </>
}
