import { FastifyReply, FastifyRequest } from 'fastify'
import { prisma } from '../../db/prisma'
import { assignReport, createReport, recordStatusChange, reportInclude } from './reports.service'
import { audit } from '../../middleware/audit.middleware'
export async function create(req: FastifyRequest, reply: FastifyReply) { reply.code(201).send(await createReport((req as any).user.id, req.body as any)) }
export async function getOne(req: FastifyRequest, reply: FastifyReply) { reply.send(await prisma.report.findUnique({ where: { id: (req.params as any).id }, include: { ...reportInclude, statusHistory: { orderBy: { changedAt: 'asc' } } } })) }
export async function myReports(req: FastifyRequest, reply: FastifyReply) { reply.send(await prisma.report.findMany({ where: { userId: (req as any).user.id }, include: reportInclude, orderBy: { createdAt: 'desc' }, take: Number((req.query as any).take || 25) })) }
export async function dashboard(req: FastifyRequest, reply: FastifyReply) {
  const q: any = req.query
  const where = {
    status: q.status,
    severity: q.severity,
    issueCategory: q.category,
    departmentId: q.dept,
    ...((q.from || q.to) ? { createdAt: { ...(q.from ? { gte: new Date(q.from) } : {}), ...(q.to ? { lte: new Date(q.to) } : {}) } } : {})
  }
  const take = Number(q.take || 25)
  const skip = Number(q.skip || 0)
  const [items, total] = await Promise.all([
    prisma.report.findMany({ where, include: reportInclude, orderBy: { createdAt: 'desc' }, take, skip }),
    prisma.report.count({ where })
  ])
  reply.send({ items, total })
}
export async function assign(req: FastifyRequest, reply: FastifyReply) { reply.send(await assignReport((req.params as any).id, req.body as any, (req as any).user.id)) }
export async function status(req: FastifyRequest, reply: FastifyReply) {
  const { status, severity, note } = req.body as any
  const report = await prisma.report.update({ where: { id: (req.params as any).id }, data: { status, ...(severity ? { severity } : {}) } })
  await recordStatusChange(report.id, report.status, note || `Manually updated by ${(req as any).user.id}`)
  await audit((req as any).user.id, 'UPDATE_REPORT_STATUS', 'Report', report.id, { status, severity, note })
  reply.send(report)
}
export async function map(req: FastifyRequest, reply: FastifyReply) { reply.send(await prisma.report.findMany({ where: { status: { in: ['VERIFIED','IN_PROGRESS','COMPLETED'] } }, select: { id:true,title:true,severity:true,status:true,latitude:true,longitude:true,issueCategory:true } })) }
export async function heatmap(req: FastifyRequest, reply: FastifyReply) { const rows = await prisma.report.findMany({ select: { latitude:true, longitude:true, severity:true, reporterCount:true } }); const weight:any = { LOW:.2, MEDIUM:.4, HIGH:.6, CRITICAL:.85, EMERGENCY:1 }; reply.send(rows.map(r => [r.latitude, r.longitude, Math.min(1, weight[r.severity] + r.reporterCount * .05)])) }
