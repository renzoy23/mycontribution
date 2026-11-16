import React, { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useApi } from '../lib/api'
import { formatDate } from '../lib/format'
import AccountPanel from './AccountPanel'
import { Alert, Card, LoadState, PageHeader, TempPasswordNotice } from './ui'

export default function UserDetailPage() {
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { data: user, error, reload } = useApi(`/admin/users/${id}`)

  // Temporary password from the create page: shown this visit only, removed from history.
  const [created] = useState(location.state)
  useEffect(() => {
    if (location.state) navigate(location.pathname, { replace: true, state: null })
  }, [location, navigate])

  return <>
    <PageHeader title={user?.username ?? 'Account'} back={{ to: '/admin/users', label: 'Accounts' }}
      subtitle={user && `Created ${formatDate(user.createdAt)}${user.createdBy ? ` by ${user.createdBy}` : ''}`} />
    {created?.temporaryPassword && user && <div className="mb-5 space-y-3">
      <Alert tone="success">Account created.</Alert>
      <TempPasswordNotice username={user.username} password={created.temporaryPassword} />
    </div>}
    {user ? <Card><AccountPanel user={user} onChanged={reload} /></Card> : <LoadState error={error} />}
  </>
}
