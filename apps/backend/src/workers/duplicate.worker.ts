import 'dotenv/config'
import { Worker } from 'bullmq'
import { bullConnection } from '../plugins/bullmq.plugin'
import { prisma } from '../db/prisma'
import { checkDuplicate } from '../utils/aiClient'
import { recordStatusChange } from '../modules/reports/reports.service'
import { io } from '../utils/socketEmitter'
import { severityQueue } from '../queues/severity.queue'
import { notificationQueue } from '../queues/notification.queue'

// Level 2, Module 3 - GPS-radius + image/semantic clustering. Deck example: enough
// independent citizen confirmations on the same issue escalates priority even if the
// original AI severity read was lower.
const CRITICAL_REPORTER_THRESHOLD = 12

new Worker('duplicate', async job => {
  const { reportId } = job.data
  const report = await prisma.report.findUniqueOrThrow({ where: { id: reportId }, include: { media: true } })
  const mediaUrl = report.media[0]?.mediaUrl

  if (!mediaUrl) {
    await severityQueue.add('assess-severity', { reportId }, { attempts: 3, backoff: { type: 'exponential', delay: 5000 } })
    return
  }

  const result = await checkDuplicate(reportId, report.latitude, report.longitude, report.description, mediaUrl, job.id)
  const duplicateScore = Math.max(result.hashSimilarity, result.semanticSimilarity)

  if (result.isDuplicate && result.masterReportId && result.masterReportId !== reportId) {
    const master = await prisma.report.update({
      where: { id: result.masterReportId },
      data: { reporterCount: { increment: 1 }, duplicateClusterId: result.masterReportId }
    })

    if (master.reporterCount >= CRITICAL_REPORTER_THRESHOLD && master.severity !== 'CRITICAL' && master.severity !== 'EMERGENCY') {
      await prisma.report.update({ where: { id: master.id }, data: { severity: 'CRITICAL' } })
      await recordStatusChange(master.id, master.status, `Escalated to CRITICAL after ${master.reporterCount} independent reports`)
      io.to('municipal-room').emit('dashboard:refresh')
    }

    await prisma.report.update({ where: { id: reportId }, data: { status: 'DUPLICATE', duplicateClusterId: result.masterReportId } })
    await recordStatusChange(reportId, 'DUPLICATE', `Merged into existing report ${result.masterReportId}`)
    await prisma.aiLog.upsert({ where: { reportId }, create: { reportId, duplicateScore }, update: { duplicateScore } })

    io.to(report.userId).emit('report:verified', { reportId, status: 'DUPLICATE', severity: master.severity })
    io.to('municipal-room').emit('dashboard:refresh')
    await notificationQueue.add('notify', { userId: report.userId, title: 'Report matched an existing issue', message: 'Your report matches an issue already being addressed - thanks for confirming it.', type: 'REPORT_VERIFIED' })
    return
  }

  await prisma.aiLog.upsert({ where: { reportId }, create: { reportId, duplicateScore }, update: { duplicateScore } })
  await severityQueue.add('assess-severity', { reportId }, { attempts: 3, backoff: { type: 'exponential', delay: 5000 } })
}, { connection: bullConnection() })
