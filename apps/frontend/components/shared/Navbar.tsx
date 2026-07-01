'use client'
import Link from 'next/link'
import { LogOut, Moon, Shield, WifiOff } from 'lucide-react'
import { currentUser, logout } from '@/lib/auth'
import { useOfflineSync } from '@/hooks/useOfflineSync'
import NotificationBell from './NotificationBell'

export default function Navbar() {
  const user = currentUser()
  const { pendingCount, syncing } = useOfflineSync()
  return (
    <nav className="sticky top-0 z-40 border-b border-slate-800 bg-slate-950/85 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-heading text-lg font-black">
          <Shield className="text-civic-primary" />CivicFlow AI
        </Link>
        <div className="flex items-center gap-2 text-sm">
          {pendingCount > 0 && (
            <span className="badge bg-civic-warning text-black" role="status" title="Reports saved offline, pending sync">
              <WifiOff size={14} className="mr-1 inline" />{syncing ? 'Syncing...' : `${pendingCount} pending`}
            </span>
          )}
          <Link href="/report" className="btn border border-slate-700">Report</Link>
          <Link href="/dashboard/citizen" className="btn border border-slate-700">Dashboard</Link>
          {user && <NotificationBell />}
          <button className="btn border border-slate-700" onClick={() => document.documentElement.classList.toggle('hc')} aria-label="Toggle high contrast mode">
            <Moon size={16} />
          </button>
          {user && <button className="btn border border-slate-700" onClick={logout} aria-label="Logout"><LogOut size={16} /></button>}
        </div>
      </div>
    </nav>
  )
}
