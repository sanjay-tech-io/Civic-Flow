import { FastifyReply, FastifyRequest } from 'fastify'
import { prisma } from '../../db/prisma'
import { completeTask } from './tasks.service'
export async function myTasks(req: FastifyRequest, reply: FastifyReply) { reply.send(await prisma.task.findMany({ where: { workerId: (req as any).user.id }, include: { report: { include: { media: true, department: true } }, department: true }, orderBy: { assignedAt: 'desc' } })) }
export async function taskDetail(req: FastifyRequest, reply: FastifyReply) { reply.send(await prisma.task.findUnique({ where: { id: (req.params as any).id }, include: { report: { include: { media: true, user: { select: { name:true } } } }, department: true, worker: { select: { name:true,email:true } } } })) }
export async function complete(req: FastifyRequest, reply: FastifyReply) { reply.send(await completeTask((req.params as any).id, (req as any).user.id, req.body, req.server.io)) }
export async function validation(req: FastifyRequest, reply: FastifyReply) { const task = await prisma.task.findUniqueOrThrow({ where: { id: (req.params as any).id } }); reply.send({ validationResult: task.status === 'COMPLETED' ? 'PASS' : task.status === 'FAILED' ? 'FAIL' : 'PENDING', confidence: task.aiCompletionScore, failReason: task.status === 'FAILED' ? 'Issue not resolved - evidence mismatch. Please re-submit.' : null }) }
