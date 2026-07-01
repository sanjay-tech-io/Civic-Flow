import { prisma } from '../../db/prisma'
import { audit } from '../../middleware/audit.middleware'
import { io as socketEmitter } from '../../utils/socketEmitter'

export const reportInclude = { user: { select: { id:true,name:true,email:true } }, department: true, media: true, task: true }

export async function recordStatusChange(reportId: string, status: string, note?: string) {
  return prisma.reportStatusHistory.create({ data: { reportId, status: status as any, note } })
}

export async function createReport(userId: string, data: { title: string; description: string; voiceText?: string; issueCategory: string; latitude: number; longitude: number; mediaUrl?: string; mediaType?: 'IMAGE' | 'VIDEO' }, queues: any) {
  const report = await prisma.report.create({
    data: {
      userId,
      title: data.title,
      description: data.description,
      voiceText: data.voiceText,
      issueCategory: data.issueCategory,
      latitude: data.latitude,
      longitude: data.longitude,
      media: { create: data.mediaUrl ? [{ mediaType: data.mediaType || 'IMAGE', mediaUrl: data.mediaUrl }] : [] }
    },
    include: { media: true }
  })
  await recordStatusChange(report.id, 'PENDING', 'Report submitted by citizen')
  await audit(userId, 'CREATE_REPORT', 'Report', report.id, data)
  socketEmitter.to('municipal-room').emit('report:created', report as any)
  // Only the ai-verification queue is enqueued here - it orchestrates the rest of the
  // pipeline (duplicate check -> severity/routing -> notification) so the AI service is
  // never called synchronously in this request/response path (see workers/*.worker.ts).
  await queues.aiVerification.add('verify-report', { reportId: report.id }, { attempts: 3, backoff: { type: 'exponential', delay: 5000 } })
  return report
}

export async function assignReport(id: string, body: { workerId: string; departmentId: string }, actorId: string) {
  const task = await prisma.task.upsert({ where: { reportId: id }, create: { reportId: id, workerId: body.workerId, departmentId: body.departmentId }, update: { workerId: body.workerId, departmentId: body.departmentId } })
  const report = await prisma.report.update({ where: { id }, data: { departmentId: body.departmentId, status: 'IN_PROGRESS' }, include: reportInclude })
  await recordStatusChange(id, 'IN_PROGRESS', `Assigned to worker ${body.workerId}`)
  await audit(actorId, 'ASSIGN_REPORT', 'Report', id, body)
  socketEmitter.to(body.workerId).emit('task:assigned', task as any)
  socketEmitter.to('municipal-room').emit('dashboard:refresh')
  return report
}
