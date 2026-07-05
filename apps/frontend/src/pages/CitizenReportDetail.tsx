import { useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import LocaleLink from '@/components/LocaleLink'
import { currentUser } from '@/lib/auth'
import { useSocket } from '@/hooks/useSocket'
import { useReportDetail } from '@/lib/queries/useMyReports'
import StatusBadge from '@/components/shared/StatusBadge'
import SeverityBadge from '@/components/shared/SeverityBadge'
import BeforeAfterViewer from '@/components/shared/BeforeAfterViewer'
import ReportProgressStepper from '@/components/shared/ReportProgressStepper'
import { Skeleton } from '@/components/ui/skeleton'
import { ArrowLeft } from 'lucide-react'

export default function CitizenReportDetail() {
  const { id } = useParams<{ id: string }>()
  const { t } = useTranslation('CitizenDashboard')
  const { t: tc } = useTranslation('Common')
  const user = currentUser()
  const socket = useSocket(user?.id)
  const queryClient = useQueryClient()
  const { data: report, isLoading, isError } = useReportDetail(id!)

  // This page previously had no socket wiring at all - a citizen had to manually refresh to see
  // their own report progress. Listeners are scoped to this specific report (matching the guard
  // pattern already used in ReportForm.tsx) so they don't stomp on other reports' cache entries.
  useEffect(() => {
    const refresh = (payload: { reportId: string }) => {
      if (payload.reportId === id) queryClient.invalidateQueries({ queryKey: ['reports', id] })
    }
    socket.on('report:verified', refresh)
    socket.on('report:rejected', refresh)
    socket.on('task:completed', refresh)
    return () => { socket.off('report:verified', refresh); socket.off('report:rejected', refresh); socket.off('task:completed', refresh) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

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
        <LocaleLink to="/dashboard/citizen" className="btn border border-slate-300 mt-3">{tc('back')}</LocaleLink>
      </div>
    )
  }

  const history = [...(report.statusHistory || [])].sort((a, b) => new Date(a.changedAt).getTime() - new Date(b.changedAt).getTime())

  return (
    <div className="grid gap-5">
      <LocaleLink to="/dashboard/citizen" className="flex w-fit items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft size={16} aria-hidden="true" />{tc('back')}
      </LocaleLink>

      <header className="card grid gap-2 p-5">
        <h1 className="font-heading text-2xl font-black">{report.title}</h1>
        <div className="flex flex-wrap gap-2">
          <SeverityBadge severity={report.severity} />
          <StatusBadge status={report.status} />
        </div>
        <p>{report.description}</p>
        {report.reporterCount > 1 && <p className="text-sm text-slate-500">{t('othersReported', { count: report.reporterCount - 1 })}</p>}
        {report.aiVerificationScore != null && (
          <p className="text-sm text-slate-500">{t('aiAuthentic')} ({Math.round(report.aiVerificationScore)}%)</p>
        )}
      </header>

      <div className="card p-4">
        <ReportProgressStepper status={report.status} />
      </div>

      {report.task && (report.task.beforeImageUrl || report.task.afterImageUrl) && (
        <div className="card p-4">
          <h2 className="mb-3 font-heading text-xl font-bold">{tc('viewDetails')}</h2>
          <BeforeAfterViewer beforeUrl={report.task.beforeImageUrl} afterUrl={report.task.afterImageUrl} beforeLabel={t('beforePhoto')} afterLabel={t('afterPhoto')} />
        </div>
      )}

      <div className="card p-4">
        <h2 className="mb-3 font-heading text-xl font-bold">{t('statusHistory')}</h2>
        <ol className="grid gap-3 border-l-2 border-slate-300 pl-4">
          {history.map(entry => (
            <li key={entry.id} className="relative">
              <span className="absolute -left-[1.35rem] top-1 h-2.5 w-2.5 rounded-full bg-civic-accent" aria-hidden="true" />
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={entry.status} />
                <time className="text-xs text-slate-500" dateTime={entry.changedAt}>{new Date(entry.changedAt).toLocaleString()}</time>
              </div>
              {entry.note && <p className="text-sm text-slate-600">{entry.note}</p>}
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
