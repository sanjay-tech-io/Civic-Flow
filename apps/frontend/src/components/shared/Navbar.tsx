import { useTranslation } from 'react-i18next'
import { useLocation, useParams } from 'react-router-dom'
import { LogOut, Moon, Shield, User as UserIcon, WifiOff } from 'lucide-react'
import LocaleLink from '@/components/LocaleLink'
import { useLocaleSwitch } from '@/hooks/useLocaleSwitch'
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
  const { t } = useTranslation('Nav')
  const user = currentUser()
  const { pendingCount, syncing } = useOfflineSync()
  const location = useLocation()
  const { locale } = useParams<{ locale: string }>()
  const switchLocale = useLocaleSwitch()

  // next-intl's usePathname() returned the path WITHOUT the locale segment - replicate that so
  // nav-pill active-state comparisons against un-prefixed hrefs (e.g. "/dashboard/citizen")
  // keep working unchanged.
  const pathname = locale ? location.pathname.slice(`/${locale}`.length) || '/' : location.pathname

  const navLinks: { href: string; label: string }[] = []
  if (user?.role === 'CITIZEN') navLinks.push({ href: '/report', label: t('report') })
  if (user) navLinks.push({ href: DASHBOARD_PATH_BY_ROLE[user.role] || '/dashboard/citizen', label: user.role === 'WORKER' ? t('tasks') : t('dashboard') })
  if (user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN') navLinks.push({ href: '/dashboard/admin', label: t('admin') })

  return (
    <nav className="sticky top-0 z-40 border-b border-slate-200 bg-white/85 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <LocaleLink to="/" className="flex items-center gap-2 font-heading text-lg font-black text-slate-900">
          <Shield className="text-civic-accent" />{t('brand')}
        </LocaleLink>

        {navLinks.length > 0 && (
          <div className="nav-pill-group flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 p-1" role="group">
            {navLinks.map(link => {
              const active = pathname === link.href
              return (
                <LocaleLink
                  key={link.href}
                  to={link.href}
                  className={`nav-pill rounded-full px-4 py-1.5 text-sm font-bold transition-colors ${active ? 'nav-pill-active border border-civic-accent/60 bg-civic-accent/15 text-civic-accent' : 'text-slate-600 hover:text-slate-900'}`}
                >
                  {link.label}
                </LocaleLink>
              )
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 text-sm">
          {pendingCount > 0 && (
            <span className="badge bg-civic-warning text-black" role="status" title="Reports saved offline, pending sync">
              <WifiOff size={14} className="mr-1 inline" />{syncing ? t('syncing') : t('pendingSync', { count: pendingCount })}
            </span>
          )}

          <div className="flex items-center gap-1 rounded-full border border-slate-200 p-1" role="group" aria-label={t('language')}>
            <button className="min-h-9 min-w-9 rounded-full px-2 text-xs font-bold text-slate-600 hover:text-slate-900" onClick={() => switchLocale('en')} aria-label="English">EN</button>
            <button className="min-h-9 min-w-9 rounded-full px-2 text-xs font-bold text-slate-600 hover:text-slate-900" onClick={() => switchLocale('ta')} aria-label="தமிழ்">TA</button>
          </div>

          {user && <NotificationBell />}

          <Button variant="outline" size="icon" onClick={() => document.documentElement.classList.toggle('hc')} aria-label={t('toggleHighContrast')}>
            <Moon size={16} />
          </Button>

          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" aria-label={user.name}>
                  <UserIcon size={16} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>{user.name}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => { logout(); window.location.href = `/${locale}/login` }}>
                  <LogOut size={16} className="mr-2" />{t('logout')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button asChild size="lg" className="h-10 px-5 text-sm">
              <LocaleLink to="/login">{t('login')}</LocaleLink>
            </Button>
          )}
        </div>
      </div>
    </nav>
  )
}
