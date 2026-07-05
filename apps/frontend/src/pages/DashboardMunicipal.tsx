import { Suspense, lazy, useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useSocket } from '@/hooks/useSocket'
import { useDashboardAnalytics } from '@/lib/queries/useAnalytics'
import { useDashboardReports, useReportsHeatmap, type ReportFilters } from '@/lib/queries/useReports'
import { useWorkers } from '@/lib/queries/useWorkers'
import { useDepartmentAnalytics, useDepartments } from '@/lib/queries/useDepartments'
import type { Report } from '@/lib/queries/useMyReports'
import StatusBadge from '@/components/shared/StatusBadge'
import SeverityBadge from '@/components/shared/SeverityBadge'
import AnimatedNumber from '@/components/shared/AnimatedNumber'
import ReportDetailSheet from '@/components/municipal/ReportDetailSheet'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Skeleton } from '@/components/ui/skeleton'
const IssueMap = lazy(() => import('@/components/maps/IssueMap'))
const HeatMap = lazy(() => import('@/components/maps/HeatMap'))

const PAGE_SIZE = 25
const STATUS_OPTIONS = ['PENDING', 'VERIFIED', 'IN_PROGRESS', 'COMPLETED', 'REJECTED', 'DUPLICATE']
const SEVERITY_OPTIONS = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL', 'EMERGENCY']

export default function DashboardMunicipal() {
  const { t } = useTranslation('MunicipalDashboard')
  const { t: tc } = useTranslation('Common')
  const { t: tStatus } = useTranslation('Status')
  const queryClient = useQueryClient()
  const socket = useSocket(undefined, true)

  const [filters, setFilters] = useState<ReportFilters>({})
  const [page, setPage] = useState(0)
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null)

  const { data: analytics } = useDashboardAnalytics()
  const { data: reportsPage, isLoading } = useDashboardReports(filters, page, PAGE_SIZE)
  const { data: heat = [] } = useReportsHeatmap()
  const { data: workers = [] } = useWorkers()
  const { data: departments = [] } = useDepartments()
  const { data: workload = [] } = useDepartmentAnalytics()

  useEffect(() => {
    const refresh = () => {
      queryClient.invalidateQueries({ queryKey: ['reports', 'dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['analytics', 'dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['analytics', 'department'] })
    }
    const onCreated = (report: any) => { toast.info(t('toastNewReport', { title: report.title })); refresh() }
    socket.on('report:created', onCreated)
    socket.on('task:assigned', refresh)
    socket.on('task:completed', refresh)
    socket.on('dashboard:refresh', refresh)
    return () => {
      socket.off('report:created', onCreated)
      socket.off('task:assigned', refresh)
      socket.off('task:completed', refresh)
      socket.off('dashboard:refresh', refresh)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function updateFilter(key: keyof ReportFilters, value: string) {
    setFilters(prev => ({ ...prev, [key]: value === 'ALL' ? undefined : value }))
    setPage(0)
  }

  const totalPages = reportsPage ? Math.max(1, Math.ceil(reportsPage.total / PAGE_SIZE)) : 1
  const selectedReport: Report | null = reportsPage?.items.find(r => r.id === selectedReportId) || null
  const hasFilters = Object.values(filters).some(Boolean)

  return (
    <div className="grid gap-5">
      <h1 className="font-heading text-3xl font-black">{t('title')}</h1>

      <div className="grid gap-4 md:grid-cols-4">
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-normal text-slate-500">{t('kpiTotal')}</CardTitle></CardHeader><CardContent className="text-3xl font-black">{analytics ? <AnimatedNumber value={analytics.kpis.total} /> : <Skeleton className="h-8 w-16" />}</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-normal text-slate-500">{t('kpiInProgress')}</CardTitle></CardHeader><CardContent className="text-3xl font-black">{analytics ? <AnimatedNumber value={analytics.kpis.inProgress} /> : <Skeleton className="h-8 w-16" />}</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-normal text-slate-500">{t('kpiCompletedToday')}</CardTitle></CardHeader><CardContent className="text-3xl font-black">{analytics ? <AnimatedNumber value={analytics.kpis.completedToday} /> : <Skeleton className="h-8 w-16" />}</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-normal text-slate-500">{t('kpiCritical')}</CardTitle></CardHeader><CardContent className="text-3xl font-black text-civic-critical">{analytics ? <AnimatedNumber value={analytics.kpis.critical} /> : <Skeleton className="h-8 w-16" />}</CardContent></Card>
      </div>

      <Tabs defaultValue="reports">
        <TabsList>
          <TabsTrigger value="reports">{t('tabReports')}</TabsTrigger>
          <TabsTrigger value="map">{t('tabMap')}</TabsTrigger>
          <TabsTrigger value="workload">{t('tabWorkload')}</TabsTrigger>
        </TabsList>

        <TabsContent value="reports" className="grid gap-4">
          <div className="flex flex-wrap gap-2">
            <Select value={filters.status || 'ALL'} onValueChange={v => updateFilter('status', v)}>
              <SelectTrigger className="w-40" aria-label={t('filterStatus')}><SelectValue placeholder={t('filterStatus')} /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">{t('filterAll')}</SelectItem>
                {STATUS_OPTIONS.map(s => <SelectItem key={s} value={s}>{tStatus(s)}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filters.severity || 'ALL'} onValueChange={v => updateFilter('severity', v)}>
              <SelectTrigger className="w-40" aria-label={t('filterSeverity')}><SelectValue placeholder={t('filterSeverity')} /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">{t('filterAll')}</SelectItem>
                {SEVERITY_OPTIONS.map(s => <SelectItem key={s} value={s}>{tStatus(s)}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filters.dept || 'ALL'} onValueChange={v => updateFilter('dept', v)}>
              <SelectTrigger className="w-48" aria-label={t('filterDepartment')}><SelectValue placeholder={t('filterDepartment')} /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">{t('filterAll')}</SelectItem>
                {departments.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Input type="date" aria-label={t('filterFrom')} value={filters.from || ''} onChange={e => updateFilter('from', e.target.value)} className="w-40" />
            <Input type="date" aria-label={t('filterTo')} value={filters.to || ''} onChange={e => updateFilter('to', e.target.value)} className="w-40" />
            {hasFilters && <Button variant="outline" onClick={() => { setFilters({}); setPage(0) }}>{t('filterClear')}</Button>}
          </div>

          {isLoading && <Skeleton className="h-64 w-full" />}
          {!isLoading && (reportsPage?.items.length ?? 0) === 0 && <p className="py-8 text-center text-slate-500">{t('noReports')}</p>}
          {!isLoading && (reportsPage?.items.length ?? 0) > 0 && (
            <div className="card overflow-x-auto p-2">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('colReporter')}</TableHead>
                    <TableHead>{t('colIssue')}</TableHead>
                    <TableHead>{t('colPriority')}</TableHead>
                    <TableHead>{t('colStatus')}</TableHead>
                    <TableHead>{t('colDepartment')}</TableHead>
                    <TableHead>{t('colActions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reportsPage!.items.map(r => (
                    <TableRow key={r.id}>
                      <TableCell>{r.user?.name || '—'}</TableCell>
                      <TableCell>{r.title}<br /><span className="text-xs text-slate-500">{r.issueCategory}</span></TableCell>
                      <TableCell><SeverityBadge severity={r.severity} /></TableCell>
                      <TableCell><StatusBadge status={r.status} /></TableCell>
                      <TableCell>{r.department?.name || '—'}</TableCell>
                      <TableCell><Button size="sm" variant="outline" onClick={() => setSelectedReportId(r.id)}>{tc('viewDetails')}</Button></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          {reportsPage && (
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-500">{t('pageInfo', { page: page + 1, total: totalPages })}</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(p => p - 1)}>{t('prev')}</Button>
                <Button variant="outline" size="sm" disabled={page + 1 >= totalPages} onClick={() => setPage(p => p + 1)}>{t('next')}</Button>
              </div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="map" className="grid gap-4">
          <Suspense fallback={<Skeleton className="h-64 w-full" />}>
            <IssueMap reports={reportsPage?.items || []} />
          </Suspense>
          <h2 className="font-heading text-xl font-bold">{t('heatmapTitle')}</h2>
          <Suspense fallback={<Skeleton className="h-64 w-full" />}>
            <HeatMap points={heat} />
          </Suspense>
        </TabsContent>

        <TabsContent value="workload">
          <div className="card overflow-x-auto p-2">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('workloadColDepartment')}</TableHead>
                  <TableHead>{t('workloadColReports')}</TableHead>
                  <TableHead>{t('workloadColCompletion')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {workload.map(w => (
                  <TableRow key={w.id}>
                    <TableCell>{w.name}</TableCell>
                    <TableCell>{w.reports}</TableCell>
                    <TableCell>{Math.round(w.completionRate * 100)}%</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>

      <ReportDetailSheet report={selectedReport} onClose={() => setSelectedReportId(null)} workers={workers} departments={departments} />
    </div>
  )
}
