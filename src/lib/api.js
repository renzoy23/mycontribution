import { useEffect, useState } from 'react'

// Client for the DemoPortal API (server/). Vite forwards /api to it; the session lives in an httpOnly
// cookie, so nothing here stores tokens. The server enforces every permission; these helpers only route.

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error ?? `Request failed (${status}).`)
    this.status = status
    this.code = body?.code
    this.details = body?.details
  }
}

export async function api(path, { method = 'GET', body } = {}) {
  let res
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, { error: "Can't reach the server. Check your connection and try again.", code: 'NETWORK' })
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(res.status, data)
  return data
}

// Where a signed-in user belongs, given GET /api/auth/me: pending password change, then pending
// sign-in PIN setup, then their home.
export const homeFor = me => (me.passwordChangeRequired ? '/change-password'
  : me.otp?.setupRequired ? '/setup-otp'
  : me.role === 'ADMIN' ? '/admin' : '/dashboard')

// Follows auth errors: signed out -> /login, temporary/expired password -> /change-password,
// sign-in PIN number not set up -> /setup-otp.
function redirectForAuth(error) {
  if (error.status === 401) window.location.replace('/login')
  else if (error.code === 'PASSWORD_CHANGE_REQUIRED') window.location.replace('/change-password')
  else if (error.code === 'OTP_SETUP_REQUIRED') window.location.replace('/setup-otp')
  else return false
  return true
}

// GETs `path` (skips when falsy) and refetches when it changes or on reload(). Auth errors navigate
// away, so `loading` stays true until the browser leaves; other errors land in `error`.
// While reloading the same path, the previous data stays visible. setData(value) replaces the data
// without a request (e.g. with a save response that already holds the fresh state).
export function useApi(path) {
  const [state, setState] = useState({ path: null, version: 0, data: null, error: null })
  const [version, setVersion] = useState(0)
  useEffect(() => {
    if (!path) return
    let live = true
    api(path).then(
      data => { if (live) setState({ path, version, data, error: null }) },
      error => { if (live && !redirectForAuth(error)) setState({ path, version, data: null, error }) },
    )
    return () => { live = false }
  }, [path, version])
  const samePath = Boolean(path) && state.path === path
  return {
    data: samePath ? state.data : null,
    error: samePath ? state.error : null,
    loading: !samePath || state.version !== version,
    reload: () => setVersion(v => v + 1),
    setData: data => setState({ path, version, data, error: null }),
  }
}

// The signed-in user if they may see a `role` page; otherwise sends them where they belong.
export function useSession(role) {
  const { data: me, error } = useApi('/auth/me')
  const allowed = Boolean(me) && homeFor(me) === (role === 'ADMIN' ? '/admin' : '/dashboard')
  useEffect(() => {
    if (me && !allowed) window.location.replace(homeFor(me))
  }, [me, allowed])
  return { me: allowed ? me : null, error }
}

export async function signOut() {
  try {
    await api('/auth/logout', { method: 'POST' })
  } finally {
    window.location.assign('/login')
  }
}
