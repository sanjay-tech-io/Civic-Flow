'use client'
import { useParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/routing'
import { useReportDetail } from '@/lib/queries/useMyReports'
import StatusBadge from '@/components/shared/StatusBadge'
import SeverityBadge from '@/components/shared/SeverityBadge'
import BeforeAfterViewer from '@/components/shared/BeforeAfterViewer'
import { Skeleton } from '@/components/ui/skeleton'
import { ArrowLeft } from 'lucide-react'

export default function ReportDetailPage() {
  const { id } = useParams<{ id: string }>()
  const t = useTranslations('CitizenDashboard')
  const tc = useTranslations('Common')
  const { data: report, isLoading, isError } = useReportDetail(id)

  if (isLoading) {
    return (
      <div className="grid gap-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (isError || !report) {
    return (
      <div className="card p-6" role="alert">
        <p>{tc('error')}</p>
        <Link href="/dashboard/citizen" className="btn border border-slate-700 mt-3">{tc('back')}</Link>
      </div>
    )
  }

  const history = [...(report.statusHistory || [])].sort((a, b) => new Date(a.changedAt).getTime() - new Date(b.changedAt).getTime())

  return (
    <div className="grid gap-5">
      <Link href="/dashboard/citizen" className="flex w-fit items-center gap-1 text-sm text-slate-400 hover:text-slate-200">
        <ArrowLeft size={16} aria-hidden="true" />{tc('back')}
      </Link>

      <header className="card grid gap-2 p-5">
        <h1 className="font-heading text-2xl font-black">{report.title}</h1>
        <div className="flex flex-wrap gap-2">
          <SeverityBadge severity={report.severity} />
          <StatusBadge status={report.status} />
        </div>
        <p>{report.description}</p>
        {report.reporterCount > 1 && <p className="text-sm text-slate-400">{t('othersReported', { count: report.reporterCount - 1 })}</p>}
        {report.aiVerificationScore != null && (
          <p className="text-sm text-slate-400">{t('aiAuthentic')} ({Math.round(report.aiVerificationScore)}%)</p>
        )}
      </header>

      {report.task && (report.task.beforeImageUrl || report.task.afterImageUrl) && (
        <div className="card p-4">
          <h2 className="mb-3 font-heading text-xl font-bold">{tc('viewDetails')}</h2>
          <BeforeAfterViewer beforeUrl={report.task.beforeImageUrl} afterUrl={report.task.afterImageUrl} beforeLabel={t('beforePhoto')} afterLabel={t('afterPhoto')} />
        </div>
      )}

      <div className="card p-4">
        <h2 className="mb-3 font-heading text-xl font-bold">{t('statusHistory')}</h2>
        <ol className="grid gap-3 border-l-2 border-slate-700 pl-4">
          {history.map(entry => (
            <li key={entry.id} className="relative">
              <span className="absolute -left-[1.35rem] top-1 h-2.5 w-2.5 rounded-full bg-civic-primary" aria-hidden="true" />
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={entry.status} />
                <time className="text-xs text-slate-500" dateTime={entry.changedAt}>{new Date(entry.changedAt).toLocaleString()}</time>
              </div>
              {entry.note && <p className="text-sm text-slate-300">{entry.note}</p>}
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
