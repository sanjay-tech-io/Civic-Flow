import { FastifyReply, FastifyRequest } from 'fastify'
export type Role = 'CITIZEN'|'MUNICIPAL_OFFICER'|'WORKER'|'ADMIN'|'SUPER_ADMIN'
const rank: Record<Role, number> = { CITIZEN: 1, WORKER: 2, MUNICIPAL_OFFICER: 3, ADMIN: 4, SUPER_ADMIN: 5 }
export function requireRoles(roles: Role[]) { return async (req: FastifyRequest, reply: FastifyReply) => { try { const user = await req.jwtVerify<any>(); (req as any).user = user; if (!roles.includes(user.role) && rank[user.role as Role] < 4) return reply.code(403).send({ message: 'Forbidden' }) } catch { return reply.code(401).send({ message: 'Unauthorized' }) } } }
export function requireSelfOrAdmin(param = 'id') { return async (req: FastifyRequest, reply: FastifyReply) => { const user = (req as any).user; const id = (req.params as any)[param]; if (user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN' && user.id !== id) return reply.code(403).send({ message: 'Forbidden' }) } }
