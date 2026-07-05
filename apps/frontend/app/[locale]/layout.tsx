import { getMessages, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { routing } from '@/i18n/routing'
import Navbar from '@/components/shared/Navbar'
import ServiceWorkerRegistration from '@/components/shared/ServiceWorkerRegistration'
import Providers from './providers'

export function generateStaticParams() {
  return routing.locales.map(locale => ({ locale }))
}

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params
  if (!routing.locales.includes(locale as (typeof routing.locales)[number])) notFound()
  setRequestLocale(locale)
  const messages = await getMessages()

  return (
    <Providers locale={locale} messages={messages}>
      <ServiceWorkerRegistration />
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
    </Providers>
  )
}
