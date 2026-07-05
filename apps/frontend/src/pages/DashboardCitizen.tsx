import { Suspense, lazy, useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import LocaleLink from '@/components/LocaleLink'
import { currentUser } from '@/lib/auth'
import { useSocket } from '@/hooks/useSocket'
import { useMyReports } from '@/lib/queries/useMyReports'
import { useCitizenAnalytics } from '@/lib/queries/useCitizenAnalytics'
import TrustScoreChart from '@/components/charts/TrustScoreChart'
import StatusBadge from '@/components/shared/StatusBadge'
import SeverityBadge from '@/components/shared/SeverityBadge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
const IssueMap = lazy(() => import('@/components/maps/IssueMap'))

export default function DashboardCitizen() {
  const { t } = useTranslation('CitizenDashboard')
  const { t: tc } = useTranslation('Common')
  const user = currentUser()
  const socket = useSocket(user?.id)
  const queryClient = useQueryClient()
  const { data: reports = [], isLoading } = useMyReports()
  const { data: stats } = useCitizenAnalytics(user?.id)

  useEffect(() => {
    const refresh = () => {
      queryClient.invalidateQueries({ queryKey: ['reports', 'my'] })
      queryClient.invalidateQueries({ queryKey: ['analytics', 'citizen', user?.id] })
    }
    socket.on('report:verified', refresh)
    socket.on('report:rejected', refresh)
    socket.on('task:completed', refresh)
    return () => { socket.off('report:verified', refresh); socket.off('report:rejected', refresh); socket.off('task:completed', refresh) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const trustScore = stats?.user?.trustScore ?? user?.trustScore ?? 0
  const rewardPoints = stats?.user?.rewardPoints ?? user?.rewardPoints ?? 0
  const reportCount = stats?.reportCount ?? reports.length
  const badgeKey = trustScore > 150 ? 'trustBadgeGold' : trustScore > 50 ? 'trustBadgeSilver' : 'trustBadgeBronze'

  return (
    <div className="grid gap-5">
      <header className="card p-5">
        <h1 className="font-heading text-3xl font-black">{t('greeting', { name: user?.name || 'Citizen' })}</h1>
        <p>{t(badgeKey)} · {t('rewardPoints', { points: rewardPoints })} · {t('reportsSubmitted', { count: reportCount })}</p>
      </header>

      <div className="card p-4">
        <TrustScoreChart reportCount={reportCount} genuineRate={stats?.genuineRate ?? 0} rewardPoints={rewardPoints} trustScore={trustScore} />
      </div>

      <div className="card p-4">
        <h2 className="mb-3 font-heading text-xl font-bold">{t('myReports')}</h2>
        {isLoading && <p role="status">{t('myReports')}...</p>}
        {!isLoading && reports.length === 0 && (
          <div className="grid gap-3 py-6 text-center">
            <p>{t('noReports')}</p>
            <LocaleLink to="/report" className="btn btn-primary mx-auto">{t('reportIssueCta')}</LocaleLink>
          </div>
        )}

        {reports.length > 0 && (
          <>
            <Table className="hidden md:table">
              <TableHeader>
                <TableRow>
                  <TableHead>{t('colIssue')}</TableHead>
                  <TableHead>{t('colCategory')}</TableHead>
                  <TableHead>{t('colSeverity')}</TableHead>
                  <TableHead>{t('colStatus')}</TableHead>
                  <TableHead>{t('colDate')}</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {reports.map(r => (
                  <TableRow key={r.id}>
                    <TableCell>
                      {r.title}
                      {r.reporterCount > 1 && <p className="text-xs text-slate-500">{t('othersReported', { count: r.reporterCount - 1 })}</p>}
                    </TableCell>
                    <TableCell>{r.issueCategory}</TableCell>
                    <TableCell><SeverityBadge severity={r.severity} /></TableCell>
                    <TableCell><StatusBadge status={r.status} /></TableCell>
                    <TableCell>{new Date(r.createdAt).toLocaleDateString()}</TableCell>
                    <TableCell><LocaleLink to={`/dashboard/citizen/reports/${r.id}`} className="text-civic-accent underline">{tc('viewDetails')}</LocaleLink></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <ul className="grid gap-3 md:hidden">
              {reports.map(r => (
                <li key={r.id} className="card grid gap-2 p-3">
                  <p className="font-bold">{r.title}</p>
                  <div className="flex flex-wrap gap-2">
                    <SeverityBadge severity={r.severity} />
                    <StatusBadge status={r.status} />
                  </div>
                  {r.reporterCount > 1 && <p className="text-xs text-slate-500">{t('othersReported', { count: r.reporterCount - 1 })}</p>}
                  <Button asChild variant="outline" size="sm">
                    <LocaleLink to={`/dashboard/citizen/reports/${r.id}`}>{tc('viewDetails')}</LocaleLink>
                  </Button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      {reports.length > 0 && (
        <div className="card p-4">
          <h2 className="mb-3 font-heading text-xl font-bold">{t('yourReportsMap')}</h2>
          <Suspense fallback={<Skeleton className="h-64 w-full" />}>
            <IssueMap reports={reports.map(r => ({ id: r.id, title: r.title, latitude: r.latitude, longitude: r.longitude, severity: r.severity, status: r.status }))} />
          </Suspense>
        </div>
      )}

      <div className="card p-4">
        <h2 className="mb-2 font-heading text-xl font-bold">{t('badgesTitle')}</h2>
        <p className="text-slate-500">{t('badgesComingSoon')}</p>
      </div>
    </div>
  )
}
