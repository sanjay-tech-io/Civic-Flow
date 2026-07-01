import { FastifyReply, FastifyRequest } from 'fastify'
import { login, refresh, registerCitizen } from './auth.service'
import { loginSchema, registerSchema } from './auth.schema'
import { prisma } from '../../db/prisma'
export async function register(req: FastifyRequest, reply: FastifyReply) { const result = await registerCitizen(registerSchema.parse(req.body)); reply.send(result) }
export async function loginHandler(req: FastifyRequest, reply: FastifyReply) { const result = await login(loginSchema.parse(req.body), req.server.redis); reply.setCookie('refreshToken', result.refreshToken, { httpOnly: true, sameSite: 'lax', path: '/' }).send(result) }
export async function refreshHandler(req: FastifyRequest, reply: FastifyReply) { const token = (req.body as any)?.refreshToken || (req.cookies as any)?.refreshToken; reply.send(await refresh(token, req.server.redis)) }
export async function logout(req: FastifyRequest, reply: FastifyReply) { const token = (req.body as any)?.refreshToken; if (token) await req.server.redis.del(`refresh:${(req as any).user?.id}:${token}`); reply.send({ ok: true }) }
export async function me(req: FastifyRequest, reply: FastifyReply) { const user = await prisma.user.findUnique({ where: { id: (req as any).user.id }, select: { id:true,name:true,email:true,role:true,trustScore:true,rewardPoints:true,phone:true,profileImage:true } }); reply.send(user) }
export async function googleStart(req: FastifyRequest, reply: FastifyReply) { const q = new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID!, redirect_uri: process.env.GOOGLE_CALLBACK_URL!, response_type: 'code', scope: 'profile email', access_type: 'offline' }); reply.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${q}`) }
export async function googleCallback(req: FastifyRequest, reply: FastifyReply) { reply.send({ message: 'Google OAuth callback configured. Exchange code server-side with Google token endpoint in production OAuth flow.', code: (req.query as any).code }) }
