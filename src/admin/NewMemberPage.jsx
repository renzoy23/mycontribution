import React from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useForm } from './hooks'
import { emptyMember, formToMember, memberFieldGroups } from './memberForm'
import { Alert, Button, Card, Field, FormGrid, PageHeader } from './ui'

// Creates a member record and, by default, their login account. The temporary password is
// handed to the member page through navigation state so it's shown once and not kept in the URL.
export default function NewMemberPage() {
  const navigate = useNavigate()
  const form = useForm({ ...emptyMember, createAccount: true, 'account.username': '', 'account.email': '' })
  const { values, field } = form

  const onSubmit = e => {
    e.preventDefault()
    form.submit(async v => {
      const body = { ...formToMember(v), account: v.createAccount ? { username: v['account.username'], email: v['account.email'] } : null }
      const created = await api('/admin/members', { method: 'POST', body })
      navigate(`/admin/members/${created.member.id}`, {
        replace: true,
        state: { created: true, temporaryPassword: created.temporaryPassword, username: created.account?.username },
      })
    })
  }

  return <form onSubmit={onSubmit} noValidate>
    <PageHeader title="New member" back={{ to: '/admin/members', label: 'Members' }} />
    <div className="space-y-6">
      <Alert>{form.error}</Alert>
      {memberFieldGroups.map(([title, fields]) => <Card key={title} title={title}>
        <FormGrid>{fields.map(f => <Field key={f.name} {...f} {...field(f.name)} />)}</FormGrid>
      </Card>)}

      <Card title="Login account">
        <Field type="checkbox" label="Create a login account for this member now" className="!pt-0" {...field('createAccount')} />
        {values.createAccount && <div className="mt-4"><FormGrid>
          <Field label="Username" required autoComplete="off" hint="3–32 characters: letters, digits, . _ -" {...field('account.username')} />
          <Field label="Email (optional)" type="email" autoComplete="off" {...field('account.email')} />
        </FormGrid>
        <p className="mt-3 text-[12.5px] text-[#5a6478]">A temporary password is generated and shown once after saving. The member must change it at first sign-in.</p></div>}
      </Card>

      <div className="flex gap-2">
        <Button type="submit" busy={form.busy}>Create member</Button>
        <Button tone="secondary" onClick={() => navigate('/admin/members')}>Cancel</Button>
      </div>
    </div>
  </form>
}
