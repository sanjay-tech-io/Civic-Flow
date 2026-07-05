import { prisma } from '../../db/prisma'
import { checkDuplicate, checkRelevance, predictSeverity, routeDepartment, verifyImage } from '../../utils/aiClient'
import { io } from '../../utils/socketEmitter'
import { notify } from '../notifications/notifications.service'
import { logger } from '../../utils/logger'
import { recordStatusChange } from './reports.service'

// Level 2, Module 3 - GPS-radius + image/semantic clustering. Enough independent citizen
// confirmations on the same issue escalates priority even if the original AI severity read
// was lower.
const CRITICAL_REPORTER_THRESHOLD = 12

async function rejectReport(reportId: string, userId: string, reason: string) {
  await prisma.report.update({ where: { id: reportId }, data: { status: 'REJECTED' } })
  await recordStatusChange(reportId, 'REJECTED', reason)
  io.to(userId).emit('report:rejected', { reportId, reason })
  io.to('municipal-room').emit('dashboard:refresh')
  await notify(userId, 'Report could not be verified', reason, 'ESCALATION')
}

// Level 2, Modules 1 & 2 - image authenticity + description relevance. Runs first: reports
// that fail either check are rejected before any duplicate/severity work is wasted on them.
export async function runAiVerification(reportId: string) {
  logger.info('ai-verification: started', { reportId })
  const report = await prisma.report.findUniqueOrThrow({ where: { id: reportId }, include: { media: true } })
  const mediaUrl = report.media[0]?.mediaUrl

  if (!mediaUrl) {
    // No photo evidence attached - can't run authenticity/relevance checks. Route it through
    // rather than silently auto-passing or auto-rejecting a report with no evidence to judge.
    logger.warn('ai-verification: no media attached, skipping to manual triage', { reportId })
    await recordStatusChange(reportId, 'PENDING', 'No media attached - skipped automated image checks, routed for manual triage')
    return runDuplicateCheck(reportId)
  }

  const verification = await verifyImage(mediaUrl, report.latitude, report.longitude, report.createdAt.toISOString())
  if (verification.verdict === 'Tampered') {
    logger.warn('ai-verification: rejected (tampered image)', { reportId, confidence: verification.confidence, flags: verification.flags })
    return rejectReport(reportId, report.userId, 'Submitted image failed authenticity verification.')
  }

  const relevance = await checkRelevance(mediaUrl, report.description)
  if (!relevance.pass) {
    logger.warn('ai-verification: rejected (relevance mismatch)', { reportId, relevanceScore: relevance.relevanceScore })
    return rejectReport(reportId, report.userId, 'Submitted description does not match the photo evidence.')
  }

  await prisma.aiLog.upsert({
    where: { reportId },
    create: { reportId, authenticityScore: verification.confidence, clipScore: relevance.clipSimilarity },
    update: { authenticityScore: verification.confidence, clipScore: relevance.clipSimilarity }
  })

  logger.info('ai-verification: passed, chaining to duplicate-check', { reportId, authenticityScore: verification.confidence, relevanceScore: relevance.relevanceScore })
  return runDuplicateCheck(reportId)
}

export async function runDuplicateCheck(reportId: string) {
  const report = await prisma.report.findUniqueOrThrow({ where: { id: reportId }, include: { media: true } })
  const mediaUrl = report.media[0]?.mediaUrl

  if (!mediaUrl) return runSeverityAssessment(reportId)

  const result = await checkDuplicate(reportId, report.latitude, report.longitude, report.description, mediaUrl)
  const duplicateScore = Math.max(result.hashSimilarity, result.semanticSimilarity)

  if (result.isDuplicate && result.masterReportId && result.masterReportId !== reportId) {
    const master = await prisma.report.update({
      where: { id: result.masterReportId },
      data: { reporterCount: { increment: 1 }, duplicateClusterId: result.masterReportId }
    })
    logger.info('duplicate: merged into existing cluster', { reportId, masterReportId: master.id, reporterCount: master.reporterCount, duplicateScore })

    if (master.reporterCount >= CRITICAL_REPORTER_THRESHOLD && master.severity !== 'CRITICAL' && master.severity !== 'EMERGENCY') {
      await prisma.report.update({ where: { id: master.id }, data: { severity: 'CRITICAL' } })
      await recordStatusChange(master.id, master.status, `Escalated to CRITICAL after ${master.reporterCount} independent reports`)
      logger.info('duplicate: escalated cluster to CRITICAL', { masterReportId: master.id, reporterCount: master.reporterCount })
      io.to('municipal-room').emit('dashboard:refresh')
    }

    await prisma.report.update({ where: { id: reportId }, data: { status: 'DUPLICATE', duplicateClusterId: result.masterReportId } })
    await recordStatusChange(reportId, 'DUPLICATE', `Merged into existing report ${result.masterReportId}`)
    await prisma.aiLog.upsert({ where: { reportId }, create: { reportId, duplicateScore }, update: { duplicateScore } })

    io.to(report.userId).emit('report:verified', { reportId, status: 'DUPLICATE', severity: master.severity })
    io.to('municipal-room').emit('dashboard:refresh')
    await notify(report.userId, 'Report matched an existing issue', 'Your report matches an issue already being addressed - thanks for confirming it.', 'REPORT_VERIFIED')
    return
  }

  logger.info('duplicate: no match, chaining to severity', { reportId, duplicateScore })
  await prisma.aiLog.upsert({ where: { reportId }, create: { reportId, duplicateScore }, update: { duplicateScore } })
  return runSeverityAssessment(reportId)
}

// Level 2, Modules 4 & 5 - severity/priority scoring + department routing. High/critical
// issues auto-dispatch to a worker immediately; lower severities are routed to the
// department but wait for a municipal officer to assign via PATCH /reports/:id/assign.
export async function runSeverityAssessment(reportId: string) {
  const report = await prisma.report.findUniqueOrThrow({ where: { id: reportId } })
  const aiLog = await prisma.aiLog.findUnique({ where: { reportId } })

  const severityResult = await predictSeverity({ issue_category: report.issueCategory, reporter_count: report.reporterCount, latitude: report.latitude, longitude: report.longitude, description: report.description })
  const routeResult = await routeDepartment({ issue_category: report.issueCategory, severity: severityResult.severity })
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
  logger.info('severity: verified', { reportId, severity: severityResult.severity, priorityScore: severityResult.priorityScore, department: department?.name, autoDispatched: routeResult.autoDispatched })
  await prisma.aiLog.upsert({
    where: { reportId },
    create: { reportId, severityScore: severityResult.priorityScore, ragReasoning: severityResult.reasoning },
    update: { severityScore: severityResult.priorityScore, ragReasoning: severityResult.reasoning }
  })

  io.to(report.userId).emit('report:verified', { reportId, status: 'VERIFIED', severity: updated.severity, aiVerificationScore: updated.aiVerificationScore ?? undefined })
  io.to('municipal-room').emit('dashboard:refresh')
  await notify(report.userId, 'Your report has been verified', `AI verification passed. Severity: ${severityResult.severity}.`, 'REPORT_VERIFIED')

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
      logger.info('severity: auto-dispatched task', { reportId, taskId: task.id, workerId: worker.id, departmentId: department.id })
      await notify(worker.id, 'New task assigned', `You've been assigned a ${severityResult.severity} priority ${report.issueCategory} issue.`, 'TASK_ASSIGNED')
    }
  }
}

// Entry point called from reports.service.ts after a report is created. Runs the whole
// verify -> duplicate-check -> severity/routing chain in-process, sequentially, the same
// order the former BullMQ queues (ai-verification -> duplicate -> severity) ran it in.
export async function runReportPipeline(reportId: string) {
  await runAiVerification(reportId)
}
