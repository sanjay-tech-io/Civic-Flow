'use client'
import { useTranslations } from 'next-intl'
import { LogOut, Moon, Shield, User as UserIcon, WifiOff } from 'lucide-react'
import { Link, usePathname, useRouter } from '@/i18n/routing'
import { currentUser, logout } from '@/lib/auth'
import { useOfflineSync } from '@/hooks/useOfflineSync'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import NotificationBell from './NotificationBell'

const DASHBOARD_PATH_BY_ROLE: Record<string, string> = {
  CITIZEN: '/dashboard/citizen',
  WORKER: '/dashboard/worker',
  MUNICIPAL_OFFICER: '/dashboard/municipal',
  ADMIN: '/dashboard/admin',
  SUPER_ADMIN: '/dashboard/admin'
}

export default function Navbar() {
  const t = useTranslations('Nav')
  const user = currentUser()
  const { pendingCount, syncing } = useOfflineSync()
  const pathname = usePathname()
  const router = useRouter()

  function switchLocale(locale: 'en' | 'ta') {
    router.replace(pathname, { locale })
  }

  return (
    <nav className="sticky top-0 z-40 border-b border-slate-800 bg-slate-950/85 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-heading text-lg font-black">
          <Shield className="text-civic-primary" />{t('brand')}
        </Link>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {pendingCount > 0 && (
            <span className="badge bg-civic-warning text-black" role="status" title="Reports saved offline, pending sync">
              <WifiOff size={14} className="mr-1 inline" />{syncing ? t('syncing') : t('pendingSync', { count: pendingCount })}
            </span>
          )}

          {user?.role === 'CITIZEN' && <Link href="/report" className="btn border border-slate-700">{t('report')}</Link>}
          {user && (
            <Link href={DASHBOARD_PATH_BY_ROLE[user.role] || '/dashboard/citizen'} className="btn border border-slate-700">
              {user.role === 'WORKER' ? t('tasks') : t('dashboard')}
            </Link>
          )}
          {(user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN') && (
            <Link href="/dashboard/admin" className="btn border border-slate-700">{t('admin')}</Link>
          )}

          <div className="flex items-center gap-1" role="group" aria-label={t('language')}>
            <button className="btn border border-slate-700 px-2" onClick={() => switchLocale('en')} aria-label="English">EN</button>
            <button className="btn border border-slate-700 px-2" onClick={() => switchLocale('ta')} aria-label="தமிழ்">TA</button>
          </div>

          {user && <NotificationBell />}

          <Button variant="outline" size="icon" className="min-h-11 min-w-11" onClick={() => document.documentElement.classList.toggle('hc')} aria-label={t('toggleHighContrast')}>
            <Moon size={16} />
          </Button>

          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" className="min-h-11 min-w-11" aria-label={user.name}>
                  <UserIcon size={16} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>{user.name}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => { logout(); router.push('/login'); router.refresh() }}>
                  <LogOut size={16} className="mr-2" />{t('logout')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Link href="/login" className="btn btn-primary">{t('login')}</Link>
          )}
        </div>
      </div>
    </nav>
  )
}
