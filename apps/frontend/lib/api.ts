const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1'
export function token() { if (typeof window === 'undefined') return ''; return localStorage.getItem('accessToken') || '' }
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> { const res = await fetch(`${API}${path}`, { ...init, headers: { 'content-type':'application/json', authorization: token() ? `Bearer ${token()}` : '', ...(init.headers||{}) }, credentials:'include' }); if (!res.ok) throw new Error(await res.text()); return res.json() }
export { API }
