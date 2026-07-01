import 'dotenv/config'
import { Worker } from 'bullmq'
import { bullConnection } from '../plugins/bullmq.plugin'
import { prisma } from '../db/prisma'
new Worker('analytics', async () => { const total = await prisma.report.count({ where: { createdAt: { gte: new Date(new Date().setHours(0,0,0,0)) } } }); const completed = await prisma.report.count({ where: { status: 'COMPLETED' } }); await prisma.analytics.create({ data: { metricName: 'total_reports_today', metricValue: total } }); await prisma.analytics.create({ data: { metricName: 'resolution_rate', metricValue: total ? completed / total : 0 } }) }, { connection: bullConnection() })
