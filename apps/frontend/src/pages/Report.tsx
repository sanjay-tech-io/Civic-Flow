import { useTranslation } from 'react-i18next'
import ReportForm from '@/components/forms/ReportForm'

export default function Report() {
  const { t } = useTranslation('Report')
  return (
    <div className="grid gap-5">
      <h1 className="font-heading text-3xl font-black">{t('pageTitle')}</h1>
      <ReportForm />
    </div>
  )
}
