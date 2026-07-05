import { Bot, Radio, Accessibility } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import LocaleLink from '@/components/LocaleLink'
import { usePublicStats } from '@/lib/queries/useAnalytics'
import { Button } from '@/components/ui/button'
import LandingStats from '@/components/shared/LandingStats'
import ReportProgressStepper from '@/components/shared/ReportProgressStepper'

export default function Landing() {
  const { t } = useTranslation('Landing')
  const { data: stats } = usePublicStats()

  const features: [typeof Bot, string][] = [
    [Bot, t('features.aiVerification')],
    [Radio, t('features.realtimeTracking')],
    [Accessibility, t('features.accessibility')]
  ]
  const statLines = [t('stats.fasterResolution'), t('stats.higherClosure'), t('stats.lessDuplication')]

  return (
    <div className="grid gap-10">
      <section className="card p-8 pt-12 md:p-12">
        <div className="badge inline-flex items-center gap-2 border border-civic-accent/30 bg-civic-accent/10 px-4 py-1.5 text-civic-accent">
          <span className="h-1.5 w-1.5 rounded-full bg-civic-accent" aria-hidden="true" />{t('title')}
        </div>
        <h1 className="mt-6 max-w-4xl font-heading text-5xl font-black leading-[1.05] tracking-tight md:text-6xl">{t('tagline')}</h1>
        <LandingStats stats={stats ?? null} />
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg"><LocaleLink to="/report">{t('reportCta')}</LocaleLink></Button>
          <Button asChild size="lg" variant="outline"><LocaleLink to="/login">{t('loginCta')}</LocaleLink></Button>
        </div>
        <div className="mt-12 max-w-3xl">
          <ReportProgressStepper />
        </div>
      </section>
      <section className="grid gap-4 md:grid-cols-3">
        {features.map(([Icon, title]) => (
          <div className="card p-5" key={title}><Icon className="text-civic-accent" /><h2 className="mt-3 font-heading text-xl font-bold">{title}</h2></div>
        ))}
      </section>
      <section className="grid gap-4 md:grid-cols-3">
        {statLines.map(k => <div className="card p-6 text-center font-heading text-2xl font-black" key={k}>{k}</div>)}
      </section>
      <footer className="pb-8 text-center text-slate-500">{t('footer')}</footer>
    </div>
  )
}
