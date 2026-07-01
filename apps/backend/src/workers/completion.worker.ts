import 'dotenv/config'
import { Worker } from 'bullmq'
import { bullConnection } from '../plugins/bullmq.plugin'
import { prisma } from '../db/prisma'
import { indexResolvedReport, validateCompletion } from '../utils/aiClient'
import { recordStatusChange } from '../modules/reports/reports.service'
import { io } from '../utils/socketEmitter'
import { notificationQueue } from '../queues/notification.queue'
import { logger } from '../utils/logger'

export function humanizeDuration(ms: number) {
  const hours = ms / 3_600_000
  if (hours < 1) return `${Math.max(1, Math.round(ms / 60_000))} minutes`
  if (hours < 24) return `${Math.round(hours)} hours`
  return `${Math.round(hours / 24)} days`
}

// Level 5 - AI completion validation. The worker's submission (tasks.service.ts
// completeTask) only marks the task SUBMITTED; this is what actually decides PASS/FAIL by
// calling services/ai's before/after diff + GPS/timestamp cross-check.
export async function processCompletionValidation(job: { id?: string; data: { taskId: string; workerLat: number; workerLng: number } }) {
  const { taskId, workerLat, workerLng } = job.data
  const task = await prisma.task.findUniqueOrThrow({ where: { id: taskId }, include: { report: true, department: true } })

  const result = await validateCompletion({
    beforeImageUrl: task.beforeImageUrl || '',
    afterImageUrl: task.afterImageUrl || '',
    taskLat: task.report.latitude,
    taskLng: task.report.longitude,
    workerLat,
    workerLng,
    issueCategory: task.report.issueCategory
  }, job.id)

  if (result.validationResult === 'PASS') {
    const completedAt = new Date()
    const updatedTask = await prisma.task.update({ where: { id: taskId }, data: { status: 'COMPLETED', completedAt, aiCompletionScore: result.confidence } })
    const report = await prisma.report.update({ where: { id: task.reportId }, data: { status: 'COMPLETED' } })
    await recordStatusChange(task.reportId, 'COMPLETED', `AI completion validation passed (confidence ${result.confidence})`)
    logger.info('completion: passed', { taskId, jobId: job.id, reportId: task.reportId, confidence: result.confidence })

    io.to(report.userId).emit('task:completed', updatedTask as any)
    io.to(task.workerId).emit('task:completed', updatedTask as any)
    io.to('municipal-room').emit('task:completed', updatedTask as any)
    io.to('municipal-room').emit('dashboard:refresh')
    await notificationQueue.add('notify', { userId: report.userId, title: 'Issue resolved', message: 'Your reported issue has been resolved and verified.', type: 'TASK_COMPLETED' })

    // Best-effort: feed this resolution into the RAG store so future severity scoring on
    // similar reports has real historical context. Never fail the job over this.
    await indexResolvedReport({
      reportId: report.id,
      description: task.report.description,
      issueCategory: report.issueCategory,
      severity: report.severity,
      department: task.department?.name || 'Unknown',
      resolutionTime: humanizeDuration(completedAt.getTime() - report.createdAt.getTime())
    }, job.id).catch(() => undefined)

    return updatedTask
  }

  const updatedTask = await prisma.task.update({
    where: { id: taskId },
    data: { status: 'FAILED', completionNotes: [task.completionNotes, `[AI] ${result.failReason}`].filter(Boolean).join('\n') }
  })
  await recordStatusChange(task.reportId, 'IN_PROGRESS', `AI completion validation failed: ${result.failReason}`)
  logger.warn('completion: failed', { taskId, jobId: job.id, reportId: task.reportId, failReason: result.failReason })
  io.to(task.workerId).emit('task:validation-failed', { taskId, reportId: task.reportId, failReason: result.failReason || 'Evidence mismatch' })
  io.to('municipal-room').emit('dashboard:refresh')
  await notificationQueue.add('notify', { userId: task.workerId, title: 'Submission rejected', message: result.failReason || 'Issue not resolved - evidence mismatch. Please re-submit.', type: 'ESCALATION' })
  return updatedTask
}

new Worker('completion-validation', processCompletionValidation as any, { connection: bullConnection() })
