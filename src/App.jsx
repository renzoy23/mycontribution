import React from 'react'
import Header from './components/Header'
import BannerCarousel from './components/BannerCarousel'
import QuickLinks from './components/QuickLinks'
import Services from './components/Services'
import Bulletin from './components/Bulletin'
import Resources from './components/Resources'
import Footer from './components/Footer'
import Login from './components/Login'
import Dashboard from './components/Dashboard'
import ChangePassword from './components/ChangePassword'
import AdminApp from './admin/AdminApp'
import OtpVerify from './components/otp/OtpVerify'
import SetupOtp from './components/otp/SetupOtp'
import { HOMEPAGE_ONLY } from './lib/buildMode'

export default function App() {
  // Top-level pages switch on pathname; the admin console has its own router under /admin.
  const path = window.location.pathname.replace(/\/+$/, '')
  if (!HOMEPAGE_ONLY) {
    if (path === '/admin' || path.startsWith('/admin/')) return <AdminApp />
    if (path === '/login') return <Login />
    if (path === '/login/verify') return <OtpVerify />
    if (path === '/setup-otp') return <SetupOtp />
    if (path === '/change-password') return <ChangePassword />
    if (path === '/dashboard') return <Dashboard />
    if (path === '/member-details') return <Dashboard page="member-details" />
    if (path === '/my-contributions') return <Dashboard page="my-contributions" />
  }

  return <div className="min-h-screen bg-white">
    <a href="#main" className="sr-only z-[100] bg-white px-4 py-3 text-brand focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to main content</a>
    <Header />
    <main id="main">
      <BannerCarousel />
      <QuickLinks />
      <Services />
      <Bulletin />
      <Resources />
    </main>
    <Footer />
  </div>
}
