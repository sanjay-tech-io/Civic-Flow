import { FastifyReply, FastifyRequest } from 'fastify'
import { prisma } from '../../db/prisma'
import { dashboardSummary, publicSummary, recentTrends } from './analytics.service'
export async function dashboard(req: FastifyRequest, reply: FastifyReply) { reply.send(await dashboardSummary()) }
export async function publicStats(req: FastifyRequest, reply: FastifyReply) { reply.send(await publicSummary()) }
export async function trends(req: FastifyRequest, reply: FastifyReply) { reply.send(await recentTrends()) }
export async function citizen(req: FastifyRequest, reply: FastifyReply) { const id=(req.params as any).id; const reports=await prisma.report.findMany({ where:{ userId:id }}); reply.send({ reportCount: reports.length, genuineRate: reports.length ? reports.filter(r=>r.status!=='REJECTED'&&r.status!=='DUPLICATE').length/reports.length : 0, user: await prisma.user.findUnique({ where:{ id }, select:{ trustScore:true,rewardPoints:true,name:true }}) }) }
export async function worker(req: FastifyRequest, reply: FastifyReply) { const id=(req.params as any).id; const tasks=await prisma.task.findMany({ where:{ workerId:id }}); reply.send({ total:tasks.length, completionRate: tasks.length ? tasks.filter(t=>t.status==='COMPLETED').length/tasks.length : 0, aiPassRate: tasks.length ? tasks.filter(t=>(t.aiCompletionScore||0)>70).length/tasks.length : 0 }) }
export async function heatmap(req: FastifyRequest, reply: FastifyReply) { const reports=await prisma.report.findMany(); reply.send(reports.map(r=>({ lat:r.latitude,lng:r.longitude,weight:Math.min(1,r.reporterCount/5) }))) }
export async function department(req: FastifyRequest, reply: FastifyReply) { const deps=await prisma.department.findMany({ include:{ tasks:true,reports:true }}); reply.send(deps.map(d=>({ id:d.id,name:d.name,reports:d.reports.length,completionRate:d.tasks.length?d.tasks.filter(t=>t.status==='COMPLETED').length/d.tasks.length:0 }))) }
