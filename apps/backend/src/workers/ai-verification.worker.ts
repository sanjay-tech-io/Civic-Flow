import 'dotenv/config'
import { Worker } from 'bullmq'
import { bullConnection } from '../plugins/bullmq.plugin'
import { prisma } from '../db/prisma'
import { checkRelevance, verifyImage } from '../utils/aiClient'
import { recordStatusChange } from '../modules/reports/reports.service'
import { io } from '../utils/socketEmitter'
import { duplicateQueue } from '../queues/duplicate.queue'
import { notificationQueue } from '../queues/notification.queue'
import { logger } from '../utils/logger'

// Level 2, Modules 1 & 2 - image authenticity + description relevance. Runs first in the
// pipeline: reports that fail either check are rejected before any duplicate/severity work
// is wasted on them. PASS chains into the "duplicate" queue (see duplicate.worker.ts).
async function rejectReport(reportId: string, userId: string, reason: string) {
  await prisma.report.update({ where: { id: reportId }, data: { status: 'REJECTED' } })
  await recordStatusChange(reportId, 'REJECTED', reason)
  io.to(userId).emit('report:rejected', { reportId, reason })
  io.to('municipal-room').emit('dashboard:refresh')
  await notificationQueue.add('notify', { userId, title: 'Report could not be verified', message: reason, type: 'ESCALATION' })
}

// Exported separately from the Worker() construction below so tests can invoke the
// processing logic directly without opening a real Redis connection.
export async function processAiVerification(job: { id?: string; data: { reportId: string } }) {
  const { reportId } = job.data
  logger.info('ai-verification: started', { reportId, jobId: job.id })
  const report = await prisma.report.findUniqueOrThrow({ where: { id: reportId }, include: { media: true } })
  const mediaUrl = report.media[0]?.mediaUrl

  if (!mediaUrl) {
    // No photo evidence attached - can't run authenticity/relevance checks. Route it through
    // rather than silently auto-passing or auto-rejecting a report with no evidence to judge.
    logger.warn('ai-verification: no media attached, skipping to manual triage', { reportId, jobId: job.id })
    await recordStatusChange(reportId, 'PENDING', 'No media attached - skipped automated image checks, routed for manual triage')
    await duplicateQueue.add('duplicate-check', { reportId }, { attempts: 3, backoff: { type: 'exponential', delay: 5000 } })
    return
  }

  const verification = await verifyImage(mediaUrl, report.latitude, report.longitude, report.createdAt.toISOString(), job.id)
  if (verification.verdict === 'Tampered') {
    logger.warn('ai-verification: rejected (tampered image)', { reportId, jobId: job.id, confidence: verification.confidence, flags: verification.flags })
    await rejectReport(reportId, report.userId, 'Submitted image failed authenticity verification.')
    return
  }

  const relevance = await checkRelevance(mediaUrl, report.description, job.id)
  if (!relevance.pass) {
    logger.warn('ai-verification: rejected (relevance mismatch)', { reportId, jobId: job.id, relevanceScore: relevance.relevanceScore })
    await rejectReport(reportId, report.userId, 'Submitted description does not match the photo evidence.')
    return
  }

  await prisma.aiLog.upsert({
    where: { reportId },
    create: { reportId, authenticityScore: verification.confidence, clipScore: relevance.clipSimilarity },
    update: { authenticityScore: verification.confidence, clipScore: relevance.clipSimilarity }
  })

  logger.info('ai-verification: passed, chaining to duplicate-check', { reportId, jobId: job.id, authenticityScore: verification.confidence, relevanceScore: relevance.relevanceScore })
  await duplicateQueue.add('duplicate-check', { reportId }, { attempts: 3, backoff: { type: 'exponential', delay: 5000 } })
}

new Worker('ai-verification', processAiVerification as any, { connection: bullConnection() })
