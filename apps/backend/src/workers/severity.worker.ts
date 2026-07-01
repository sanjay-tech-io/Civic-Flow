import 'dotenv/config'
import { Worker } from 'bullmq'
import { bullConnection } from '../plugins/bullmq.plugin'
import { prisma } from '../db/prisma'
import { predictSeverity, routeDepartment } from '../utils/aiClient'
import { recordStatusChange } from '../modules/reports/reports.service'
import { io } from '../utils/socketEmitter'
import { notificationQueue } from '../queues/notification.queue'
import { logger } from '../utils/logger'

// Level 2, Modules 4 & 5 - severity/priority scoring + department routing. High/critical
// issues auto-dispatch to a worker immediately; lower severities are routed to the
// department but wait for a municipal officer to assign via PATCH /reports/:id/assign.
export async function processSeverityAssessment(job: { id?: string; data: { reportId: string } }) {
  const { reportId } = job.data
  const report = await prisma.report.findUniqueOrThrow({ where: { id: reportId } })
  const aiLog = await prisma.aiLog.findUnique({ where: { reportId } })

  const severityResult = await predictSeverity({ issue_category: report.issueCategory, reporter_count: report.reporterCount, latitude: report.latitude, longitude: report.longitude, description: report.description }, job.id)
  const routeResult = await routeDepartment({ issue_category: report.issueCategory, severity: severityResult.severity }, job.id)
  const department = await prisma.department.findFirst({ where: { name: routeResult.assignedDepartment } })

  const updated = await prisma.report.update({
    where: { id: reportId },
    data: {
      severity: severityResult.severity as any,
      status: 'VERIFIED',
      departmentId: department?.id,
      aiVerificationScore: aiLog?.authenticityScore ?? undefined
    }
  })
  await recordStatusChange(reportId, 'VERIFIED', severityResult.reasoning)
  logger.info('severity: verified', { reportId, jobId: job.id, severity: severityResult.severity, priorityScore: severityResult.priorityScore, department: department?.name, autoDispatched: routeResult.autoDispatched })
  await prisma.aiLog.upsert({
    where: { reportId },
    create: { reportId, severityScore: severityResult.priorityScore, ragReasoning: severityResult.reasoning },
    update: { severityScore: severityResult.priorityScore, ragReasoning: severityResult.reasoning }
  })

  io.to(report.userId).emit('report:verified', { reportId, status: 'VERIFIED', severity: updated.severity, aiVerificationScore: updated.aiVerificationScore ?? undefined })
  io.to('municipal-room').emit('dashboard:refresh')
  await notificationQueue.add('notify', { userId: report.userId, title: 'Your report has been verified', message: `AI verification passed. Severity: ${severityResult.severity}.`, type: 'REPORT_VERIFIED' })

  if (routeResult.autoDispatched && department) {
    // MVP dispatch heuristic: first available worker. A real capacity-aware assignment
    // algorithm (workload, proximity, shift) is a separate feature beyond this pass.
    const worker = await prisma.user.findFirst({ where: { role: 'WORKER' } })
    if (worker) {
      const media = await prisma.reportMedia.findFirst({ where: { reportId } })
      const task = await prisma.task.upsert({
        where: { reportId },
        create: { reportId, workerId: worker.id, departmentId: department.id, beforeImageUrl: media?.mediaUrl },
        update: { workerId: worker.id, departmentId: department.id }
      })
      await prisma.report.update({ where: { id: reportId }, data: { status: 'IN_PROGRESS' } })
      await recordStatusChange(reportId, 'IN_PROGRESS', `Auto-dispatched to worker ${worker.id} (${routeResult.reason})`)
      io.to(worker.id).emit('task:assigned', task as any)
      io.to('municipal-room').emit('dashboard:refresh')
      logger.info('severity: auto-dispatched task', { reportId, jobId: job.id, taskId: task.id, workerId: worker.id, departmentId: department.id })
      await notificationQueue.add('notify', { userId: worker.id, title: 'New task assigned', message: `You've been assigned a ${severityResult.severity} priority ${report.issueCategory} issue.`, type: 'TASK_ASSIGNED' })
    }
  }
}

new Worker('severity', processSeverityAssessment as any, { connection: bullConnection() })
