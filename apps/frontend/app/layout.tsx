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
  // Next 14.2's `appleWebApp.capable` only emits the legacy apple-prefixed meta tag; the
  // standard (non-apple-prefixed) tag has no dedicated Metadata field yet, so it's added here.
  other: { 'mobile-web-app-capable': 'yes' },
  icons: { icon: '/icons/icon-192.png', apple: '/icons/icon-192.png' }
}

// themeColor lives on a separate viewport export as of Next 14.2 - putting it in metadata
// triggers a build-time "Unsupported metadata" warning on every page.
export const viewport: Viewport = { themeColor: '#0D9488' }

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale()
  return (
    // No "dark" class - globals.css's :root already defines the light shadcn palette (was
    // previously dead code, since `.dark` on <html> always won). Phase 6 moved the product to
    // a light enterprise theme; the light palette is the only one now used.
    <html lang={locale}>
      <body className={`${sora.variable} ${dm.variable}`}>{children}</body>
    </html>
  )
}
