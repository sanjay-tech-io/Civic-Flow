import './globals.css'
import type { Metadata, Viewport } from 'next'
import { DM_Sans, Sora } from 'next/font/google'
import { getLocale } from 'next-intl/server'

const sora = Sora({ subsets: ['latin'], variable: '--font-heading' })
const dm = DM_Sans({ subsets: ['latin'], variable: '--font-body' })

export const metadata: Metadata = {
  title: 'CivicFlow AI',
  description: 'Smart municipal issue reporting and automation',
  manifest: '/manifest.json',
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'CivicFlow' },
  icons: { icon: '/icons/icon-192.png', apple: '/icons/icon-192.png' }
}

// themeColor lives on a separate viewport export as of Next 14.2 - putting it in metadata
// triggers a build-time "Unsupported metadata" warning on every page.
export const viewport: Viewport = { themeColor: '#0EA5E9' }

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale()
  return (
    <html lang={locale} className="dark">
      <body className={`${sora.variable} ${dm.variable}`}>{children}</body>
    </html>
  )
}
