import { getTranslations, setRequestLocale } from 'next-intl/server'
import ReportForm from '@/components/forms/ReportForm'

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('Report')
  return (
    <div className="grid gap-5">
      <h1 className="font-heading text-3xl font-black">{t('pageTitle')}</h1>
      <ReportForm />
    </div>
  )
}
