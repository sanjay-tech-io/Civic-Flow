import { api } from './api'
export async function login(email: string, password: string) { const data:any = await api('/auth/login', { method:'POST', body: JSON.stringify({ email, password }) }); localStorage.setItem('accessToken', data.accessToken); localStorage.setItem('user', JSON.stringify(data.user)); return data }
export function currentUser() { if (typeof window === 'undefined') return null; const raw=localStorage.getItem('user'); return raw?JSON.parse(raw):null }
export function logout() { localStorage.removeItem('accessToken'); localStorage.removeItem('user') }
