import { Bot, Radio, Accessibility } from 'lucide-react'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { Link } from '@/i18n/routing'
import { api } from '@/lib/api'

async function getPublicStats() {
  try {
    return await api<{ totalResolved: number; inProgress: number; avgResolutionHours: number }>('/analytics/public')
  } catch {
    return null
  }
}

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('Landing')
  const stats = await getPublicStats()

  const steps = ['report', 'verify', 'assign', 'fix', 'validate'] as const
  const features: [typeof Bot, string][] = [
    [Bot, t('features.aiVerification')],
    [Radio, t('features.realtimeTracking')],
    [Accessibility, t('features.accessibility')]
  ]
  const statLines = [t('stats.fasterResolution'), t('stats.higherClosure'), t('stats.lessDuplication')]

  return (
    <div className="grid gap-10">
      <section className="relative min-h-[72vh] overflow-hidden rounded-lg bg-[radial-gradient(circle_at_20%_20%,#0EA5E933,transparent_35%),linear-gradient(135deg,#0F172A,#111827)] p-8 pt-20">
        <div className="max-w-3xl">
          <h1 className="font-heading text-5xl font-black tracking-normal md:text-7xl">{t('title')}</h1>
          <p className="mt-4 text-2xl text-slate-200">{t('tagline')}</p>
          {stats && (
            <p className="mt-2 text-slate-400">
              {stats.totalResolved} reports resolved · {stats.inProgress} in progress · avg {stats.avgResolutionHours}h to resolve
            </p>
          )}
          <div className="mt-8 flex flex-wrap gap-3">
            <Link className="btn btn-primary" href="/report">{t('reportCta')}</Link>
            <Link className="btn border border-slate-600" href="/login">{t('loginCta')}</Link>
          </div>
        </div>
        <div className="absolute bottom-5 left-8 right-8 grid grid-cols-5 gap-2 text-sm">
          {steps.map((s, i) => (
            <div className="rounded-md border border-slate-700 bg-slate-950/60 p-3" key={s}>{i + 1}. {t(`steps.${s}`)}</div>
          ))}
        </div>
      </section>
      <section className="grid gap-4 md:grid-cols-3">
        {features.map(([Icon, title]) => (
          <div className="card p-5" key={title}><Icon className="text-civic-primary" /><h2 className="mt-3 font-heading text-xl font-bold">{title}</h2></div>
        ))}
      </section>
      <section className="grid gap-4 md:grid-cols-3">
        {statLines.map(k => <div className="card p-6 text-center font-heading text-2xl font-black" key={k}>{k}</div>)}
      </section>
      <footer className="pb-8 text-center text-slate-400">{t('footer')}</footer>
    </div>
  )
}
