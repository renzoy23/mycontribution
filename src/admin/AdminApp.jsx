import React from 'react'
import { BrowserRouter, Navigate, NavLink, Outlet, Route, Routes } from 'react-router-dom'
import { Building2, KeyRound, LogOut, ShieldCheck, UserCog, Users } from 'lucide-react'
import { signOut, useSession } from '../lib/api'
import { AdminContext } from './hooks'
import { LoadState, PageHeader } from './ui'
import MembersPage from './MembersPage'
import NewMemberPage from './NewMemberPage'
import MemberDetailPage from './MemberDetailPage'
import UsersPage from './UsersPage'
import NewAdminPage from './NewAdminPage'
import UserDetailPage from './UserDetailPage'
import EmployersPage from './EmployersPage'

// Admin console, everything under /admin. The server enforces ADMIN on every /api/admin call;
// this only routes and hides the console from anyone else.
export default function AdminApp() {
  return <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
    <Routes>
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Navigate to="members" replace />} />
        <Route path="members" element={<MembersPage />} />
        <Route path="members/new" element={<NewMemberPage />} />
        <Route path="members/:id" element={<MemberDetailPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="users/new" element={<NewAdminPage />} />
        <Route path="users/:id" element={<UserDetailPage />} />
        <Route path="employers" element={<EmployersPage />} />
        <Route path="*" element={<PageHeader title="Page not found" back={{ to: '/admin/members', label: 'Members' }} />} />
      </Route>
    </Routes>
  </BrowserRouter>
}

const nav = [['members', 'Members', Users], ['users', 'Accounts', UserCog], ['employers', 'Employers', Building2]]

function AdminLayout() {
  const { me, error } = useSession('ADMIN') // signed out -> /login; members -> /dashboard
  if (!me) return <div className="flex min-h-screen items-center justify-center bg-[#eef4fa] px-4 font-dash"><LoadState error={error} /></div>

  const link = ({ isActive }) => `flex items-center gap-2.5 whitespace-nowrap rounded-md px-3 py-2 text-[14px] font-semibold transition-colors ${isActive ? 'bg-[#2b4b9b] text-white' : 'text-[#2a3f8f] hover:bg-[#dfe9f6]'}`

  return <AdminContext.Provider value={me}>
    <div className="min-h-screen bg-[#eef4fa] font-dash text-[#1f1f1f]">
      <header className="border-b border-[#dde5f0] bg-white">
        <div className="mx-auto flex h-14 max-w-[1400px] items-center justify-between gap-4 px-4 sm:px-6">
          <a href="/admin" className="flex items-center gap-2">
            <span className="rounded-md border-2 border-brand px-2 py-0.5 text-[15px] font-extrabold tracking-tight text-brand">Demo<span className="text-brand-btn">Portal</span></span>
            <span className="text-[13px] font-semibold uppercase tracking-[.12em] text-[#5a6478]">Admin</span>
          </a>
          <div className="flex items-center gap-4 text-[13.5px]">
            <span className="hidden text-[#5a6478] sm:inline">Signed in as <strong className="text-[#1f2a4d]">{me.username}</strong></span>
            {me.otp?.available !== false && <a href="/setup-otp" className="flex items-center gap-1.5 text-[#2a3f8f] hover:underline"><ShieldCheck size={15} /> <span className="hidden sm:inline">Two-step verification</span></a>}
            <a href="/change-password" className="flex items-center gap-1.5 text-[#2a3f8f] hover:underline"><KeyRound size={15} /> <span className="hidden sm:inline">Change password</span></a>
            <button type="button" onClick={signOut} className="flex items-center gap-1.5 text-[#2a3f8f] hover:underline"><LogOut size={15} /> Sign out</button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1400px] flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row lg:py-8">
        <nav aria-label="Admin" className="flex gap-1 overflow-x-auto lg:w-52 lg:shrink-0 lg:flex-col">
          {nav.map(([to, label, Icon]) => <NavLink key={to} to={to} className={link}><Icon size={17} /> {label}</NavLink>)}
        </nav>
        <main className="min-w-0 flex-1"><Outlet /></main>
      </div>
    </div>
  </AdminContext.Provider>
}
