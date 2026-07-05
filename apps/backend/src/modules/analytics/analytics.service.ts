import { prisma } from '../../db/prisma'
import { logger } from '../../utils/logger'

export async function dashboardSummary() { const [total, inProgress, completedToday, critical, byCategory, byDepartment] = await Promise.all([prisma.report.count(), prisma.report.count({ where: { status: 'IN_PROGRESS' } }), prisma.report.count({ where: { status: 'COMPLETED', updatedAt: { gte: new Date(new Date().setHours(0,0,0,0)) } } }), prisma.report.count({ where: { severity: { in: ['CRITICAL','EMERGENCY'] } } }), prisma.report.groupBy({ by:['issueCategory'], _count:true }), prisma.task.groupBy({ by:['departmentId','status'], _count:true })]); return { kpis: { total, inProgress, completedToday, critical }, byCategory, byDepartment } }

// Unauthenticated - only aggregate, non-sensitive counts. Backs the public landing page's
// live stats section.
export async function publicSummary() {
  const [totalResolved, inProgress, completedReports] = await Promise.all([
    prisma.report.count({ where: { status: 'COMPLETED' } }),
    prisma.report.count({ where: { status: 'IN_PROGRESS' } }),
    prisma.report.findMany({ where: { status: 'COMPLETED' }, select: { createdAt: true, updatedAt: true } })
  ])
  const avgResolutionHours = completedReports.length
    ? completedReports.reduce((sum, r) => sum + (r.updatedAt.getTime() - r.createdAt.getTime()), 0) / completedReports.length / 3_600_000
    : 0
  return { totalResolved, inProgress, avgResolutionHours: Math.round(avgResolutionHours * 10) / 10 }
}

// Recent time series for the admin analytics trend chart. Only ever accumulates from
// whenever aggregateDailyAnalytics() starts running - there's no historical data to backfill.
export async function recentTrends(days = 90) {
  const rows = await prisma.analytics.findMany({
    where: { metricName: { in: ['resolution_rate', 'duplicate_rate'] }, generatedAt: { gte: new Date(Date.now() - days * 86400_000) } },
    orderBy: { generatedAt: 'asc' }
  })
  return {
    resolutionRate: rows.filter(r => r.metricName === 'resolution_rate').map(r => ({ date: r.generatedAt, value: r.metricValue })),
    duplicateRate: rows.filter(r => r.metricName === 'duplicate_rate').map(r => ({ date: r.generatedAt, value: r.metricValue }))
  }
}

export async function aggregateDailyAnalytics() {
  const startOfDay = new Date(new Date().setHours(0, 0, 0, 0))
  const total = await prisma.report.count({ where: { createdAt: { gte: startOfDay } } })
  const completed = await prisma.report.count({ where: { status: 'COMPLETED' } })
  const duplicatesToday = await prisma.report.count({ where: { createdAt: { gte: startOfDay }, status: 'DUPLICATE' } })
  await prisma.analytics.create({ data: { metricName: 'total_reports_today', metricValue: total } })
  await prisma.analytics.create({ data: { metricName: 'resolution_rate', metricValue: total ? completed / total : 0 } })
  await prisma.analytics.create({ data: { metricName: 'duplicate_rate', metricValue: total ? duplicatesToday / total : 0 } })
}

// Replaces the old BullMQ nightly cron job scheduler - runs in the same process, no
// separate worker needed. Self-reschedules for the following midnight after each run.
export function startAnalyticsScheduler() {
  const scheduleNext = () => {
    const now = new Date()
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0)
    setTimeout(async () => {
      await aggregateDailyAnalytics().catch(err => logger.error('analytics aggregation failed', { err }))
      scheduleNext()
    }, nextMidnight.getTime() - now.getTime())
  }
  scheduleNext()
}
