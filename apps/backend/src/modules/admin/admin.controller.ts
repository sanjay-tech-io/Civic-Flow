import { FastifyReply, FastifyRequest } from 'fastify'
import { prisma } from '../../db/prisma'
import { systemHealth } from './admin.service'
import { audit } from '../../middleware/audit.middleware'
export async function users(req: FastifyRequest, reply: FastifyReply) { const q:any=req.query; reply.send(await prisma.user.findMany({ where: { role: q.role, email: q.email ? { contains:q.email, mode:'insensitive' } : undefined }, include: { department: true }, orderBy:{createdAt:'desc'}, take:Number(q.take||50) })) }
export async function updateUser(req: FastifyRequest, reply: FastifyReply) {
  const body = req.body as any
  const user = await prisma.user.update({ where: { id: (req.params as any).id }, data: body, include: { department: true } })
  await audit((req as any).user.id, 'UPDATE_USER', 'User', user.id, body)
  reply.send(user)
}
export async function logs(req: FastifyRequest, reply: FastifyReply) {
  const q: any = req.query
  const take = Number(q.take || 25)
  const skip = Number(q.skip || 0)
  const [items, total] = await Promise.all([
    prisma.auditLog.findMany({ include: { user: { select: { name: true, email: true } } }, orderBy: { timestamp: 'desc' }, take, skip }),
    prisma.auditLog.count()
  ])
  reply.send({ items, total })
}
export async function health(req: FastifyRequest, reply: FastifyReply) { reply.send(await systemHealth(req.server)) }
export async function departments(req: FastifyRequest, reply: FastifyReply) { reply.send(await prisma.department.findMany({ include: { workers: { select: { id: true, name: true } } }, orderBy:{name:'asc'}})) }
export async function createDepartment(req: FastifyRequest, reply: FastifyReply) { reply.code(201).send(await prisma.department.create({data:req.body as any})) }
export async function updateDepartment(req: FastifyRequest, reply: FastifyReply) { reply.send(await prisma.department.update({where:{id:(req.params as any).id},data:req.body as any})) }
