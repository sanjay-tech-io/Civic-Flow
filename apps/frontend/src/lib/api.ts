const API = import.meta.env.VITE_API_URL || 'http://localhost:4000/api/v1'
// uploads/uploads.routes.ts returns media URLs as backend-relative paths ("/uploads/x.jpg"),
// meant to be served by the Fastify static plugin - not the Next.js origin. Strip the "/api/v1"
// suffix from API to get the backend's own origin for resolving them in <img src>.
const BACKEND_ORIGIN = API.replace(/\/api\/v\d+\/?$/, '')
export function resolveMediaUrl(path?: string | null): string | undefined {
  if (!path) return undefined
  // blob: URLs (from URL.createObjectURL, used for the worker's live-photo preview before it's
  // ever uploaded) and data: URIs are already directly usable as <img src> - only a backend-
  // relative path ("/uploads/x.jpg") needs the origin prefix. Previously only http(s):// was
  // recognized as "already absolute", so a blob: preview got mangled into an invalid URL
  // (BACKEND_ORIGIN + the blob URL string), which is why a worker's own live photo never showed.
  if (/^(https?|blob|data):/.test(path)) return path
  return `${BACKEND_ORIGIN}${path.startsWith('/') ? '' : '/'}${path}`
}
export function token() { if (typeof window === 'undefined') return ''; return localStorage.getItem('accessToken') || '' }

// Access tokens expire in 15 minutes (see apps/backend JWT_EXPIRES_IN). Rather than making
// every caller handle expiry, api() transparently refreshes once via the httpOnly refresh
// cookie (POST /auth/refresh, credentials already 'include') and retries the original
// request. If refresh also fails, the session is genuinely over - clear local state and send
// the user back to login.
let refreshPromise: Promise<string | null> | null = null

async function refreshAccessToken(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API}/auth/refresh`, { method: 'POST', credentials: 'include' })
      .then(async res => {
        if (!res.ok) return null
        const data = await res.json()
        localStorage.setItem('accessToken', data.accessToken)
        localStorage.setItem('user', JSON.stringify(data.user))
        return data.accessToken as string
      })
      .catch(() => null)
      .finally(() => { refreshPromise = null })
  }
  return refreshPromise
}

function clearSessionAndRedirect() {
  localStorage.removeItem('accessToken')
  localStorage.removeItem('user')
  if (typeof window !== 'undefined' && !window.location.pathname.includes('/login')) {
    window.location.href = '/login'
  }
}

export async function api<T>(path: string, init: RequestInit = {}, _retried = false): Promise<T> {
  // Only set content-type: application/json when there's actually a body - Fastify's JSON
  // body parser rejects a request that declares application/json but sends zero bytes
  // (FST_ERR_CTP_EMPTY_JSON_BODY, 400), which every bodyless mutation (e.g. PATCH .../read)
  // was silently hitting.
  const res = await fetch(`${API}${path}`, { ...init, headers: { ...(init.body ? { 'content-type': 'application/json' } : {}), authorization: token() ? `Bearer ${token()}` : '', ...(init.headers||{}) }, credentials:'include' })
  if (res.status === 401 && !_retried) {
    const newToken = await refreshAccessToken()
    if (newToken) return api<T>(path, init, true)
    clearSessionAndRedirect()
  }
  if (!res.ok) throw new Error(await res.text())
  return res.json()
}
// Multipart upload - deliberately not routed through api() above: FormData needs the browser
// to set its own multipart boundary in content-type, which a hardcoded 'content-type: application/json'
// header would break.
export async function uploadFile(file: File | Blob): Promise<{ url: string; mediaType: 'IMAGE' | 'VIDEO' }> {
  const form = new FormData()
  form.append('file', file)
  const res = await fetch(`${API}/uploads`, { method: 'POST', body: form, headers: { authorization: token() ? `Bearer ${token()}` : '' }, credentials: 'include' })
  if (!res.ok) throw new Error(await res.text())
  return res.json()
}
export { API }
