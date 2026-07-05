import { useEffect } from 'react'
import { Outlet, useParams } from 'react-router-dom'
import i18n from '@/i18n'
import { SUPPORTED_LOCALES } from '@/i18n'
import Navbar from '@/components/shared/Navbar'
import ServiceWorkerRegistration from '@/components/shared/ServiceWorkerRegistration'
import RouteErrorBoundary from '@/components/RouteErrorBoundary'
import NotFound from '@/pages/NotFound'

// Replaces app/[locale]/layout.tsx. Login/register render inside this exact same shell as the
// dashboards (confirmed during the Phase 7 audit - there's no separate (auth) layout in the
// current app), so this is the only layout in the whole router tree.
export default function LocaleLayout() {
  const { locale } = useParams<{ locale: string }>()
  const validLocale = !!locale && (SUPPORTED_LOCALES as readonly string[]).includes(locale)

  useEffect(() => {
    if (!validLocale || !locale) return
    i18n.changeLanguage(locale)
    document.documentElement.lang = locale
  }, [locale, validLocale])

  if (!validLocale) return <NotFound />

  return (
    <>
      <ServiceWorkerRegistration />
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-6">
        <RouteErrorBoundary>
          <Outlet />
        </RouteErrorBoundary>
      </main>
    </>
  )
}
