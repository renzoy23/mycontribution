import React from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useForm } from './hooks'
import { Alert, Button, Card, Field, FormGrid, PageHeader } from './ui'

// Creates another ADMIN account. (Member accounts are created from the member's record.)
export default function NewAdminPage() {
  const navigate = useNavigate()
  const form = useForm({ username: '', email: '' })

  const onSubmit = e => {
    e.preventDefault()
    form.submit(async v => {
      const created = await api('/admin/users', { method: 'POST', body: { ...v, role: 'ADMIN' } })
      navigate(`/admin/users/${created.user.id}`, { replace: true, state: { temporaryPassword: created.temporaryPassword } })
    })
  }

  return <form onSubmit={onSubmit} noValidate>
    <PageHeader title="New admin account" back={{ to: '/admin/users', label: 'Accounts' }} />
    <Card>
      <p className="mb-4 max-w-2xl text-[13px] leading-5 text-[#5a6478]">Admins can create accounts, edit every member record and, from the next step, enter contributions. A temporary password is shown once after saving; the new admin must change it at first sign-in.</p>
      <Alert>{form.error}</Alert>
      <FormGrid>
        <Field label="Username" required autoComplete="off" hint="3–32 characters: letters, digits, . _ -" {...form.field('username')} />
        <Field label="Email (optional)" type="email" autoComplete="off" {...form.field('email')} />
      </FormGrid>
      <div className="mt-5 flex gap-2">
        <Button type="submit" busy={form.busy}>Create admin</Button>
        <Button tone="secondary" onClick={() => navigate('/admin/users')}>Cancel</Button>
      </div>
    </Card>
  </form>
}
