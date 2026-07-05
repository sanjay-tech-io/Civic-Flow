'use client'
import { useTranslation } from 'react-i18next'
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useAnalyticsTrends, useDashboardAnalytics } from '@/lib/queries/useAnalytics'
import { useWorkers } from '@/lib/queries/useWorkers'
import AnalyticsDashboard from '@/components/charts/AnalyticsDashboard'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'

export default function AnalyticsTab() {
  const { t } = useTranslation('AdminDashboard')
  const { data: analytics } = useDashboardAnalytics()
  const { data: trends } = useAnalyticsTrends()
  const { data: workers = [] } = useWorkers()

  const trendData = trends?.resolutionRate.map((r, i) => ({
    date: new Date(r.date).toLocaleDateString(),
    resolutionRate: Math.round(r.value * 100),
    duplicateRate: Math.round((trends.duplicateRate[i]?.value ?? 0) * 100)
  })) || []

  const leaderboard = [...workers].sort((a, b) => b.completionRate - a.completionRate)

  return (
    <div className="grid gap-4">
      <div className="card p-4">
        <h3 className="font-heading font-bold">{t('analyticsTrendTitle')}</h3>
        <p className="mb-2 text-xs text-slate-500">{t('analyticsTrendNote')}</p>
        {!trends && <Skeleton className="h-64 w-full" />}
        {trends && trendData.length === 0 && <p className="py-8 text-center text-slate-500">—</p>}
        {trendData.length > 0 && (
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={trendData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="date" />
              <YAxis unit="%" />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="resolutionRate" name="Resolution %" stroke="#22C55E" />
              <Line type="monotone" dataKey="duplicateRate" name="Duplicate %" stroke="#A855F7" />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {analytics ? <AnalyticsDashboard summary={analytics} /> : <Skeleton className="h-64 w-full" />}

      <div className="card overflow-x-auto p-2">
        <h3 className="p-2 font-heading font-bold">{t('leaderboardTitle')}</h3>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('colWorker')}</TableHead>
              <TableHead>{t('colCompletionRate')}</TableHead>
              <TableHead>{t('colAiPassRate')}</TableHead>
              <TableHead>{t('colActiveTasks')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {leaderboard.map(w => (
              <TableRow key={w.id}>
                <TableCell>{w.name}</TableCell>
                <TableCell>{Math.round(w.completionRate * 100)}%</TableCell>
                <TableCell>{Math.round(w.aiPassRate * 100)}%</TableCell>
                <TableCell>{w.activeTaskCount}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
