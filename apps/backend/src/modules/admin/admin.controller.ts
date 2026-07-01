import { FastifyReply, FastifyRequest } from 'fastify'
import { prisma } from '../../db/prisma'
import { systemHealth } from './admin.service'
import { audit } from '../../middleware/audit.middleware'
export async function users(req: FastifyRequest, reply: FastifyReply) { const q:any=req.query; reply.send(await prisma.user.findMany({ where: { role: q.role, email: q.email ? { contains:q.email, mode:'insensitive' } : undefined }, orderBy:{createdAt:'desc'}, take:Number(q.take||50) })) }
export async function role(req: FastifyRequest, reply: FastifyReply) { const user=await prisma.user.update({where:{id:(req.params as any).id},data:{role:(req.body as any).role}}); await audit((req as any).user.id,'CHANGE_ROLE','User',user.id,{role:user.role}); reply.send(user) }
export async function logs(req: FastifyRequest, reply: FastifyReply) { reply.send(await prisma.auditLog.findMany({ include:{user:{select:{name:true,email:true}}}, orderBy:{timestamp:'desc'}, take:Number((req.query as any).take||100) })) }
export async function health(req: FastifyRequest, reply: FastifyReply) { reply.send(await systemHealth(req.server)) }
export async function departments(req: FastifyRequest, reply: FastifyReply) { reply.send(await prisma.department.findMany({orderBy:{name:'asc'}})) }
export async function createDepartment(req: FastifyRequest, reply: FastifyReply) { reply.code(201).send(await prisma.department.create({data:req.body as any})) }
export async function updateDepartment(req: FastifyRequest, reply: FastifyReply) { reply.send(await prisma.department.update({where:{id:(req.params as any).id},data:req.body as any})) }
