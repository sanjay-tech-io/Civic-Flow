import { FastifyInstance } from 'fastify'
import { googleCallback, googleStart, loginHandler, logout, me, refreshHandler, register } from './auth.controller'
import { requireRoles } from '../../middleware/rbac.middleware'
import { loginSchema, registerSchema } from './auth.schema'

const authRateLimit = { rateLimit: { max: 10, timeWindow: '1 minute' } }

export async function authRoutes(app: FastifyInstance) {
  app.post('/auth/register', { schema: { body: registerSchema }, config: authRateLimit }, register)
  app.post('/auth/login', { schema: { body: loginSchema }, config: authRateLimit }, loginHandler)
  app.post('/auth/refresh', { config: authRateLimit }, refreshHandler)
  app.post('/auth/logout', { preHandler: requireRoles(['CITIZEN', 'WORKER', 'MUNICIPAL_OFFICER', 'ADMIN', 'SUPER_ADMIN']) }, logout)
  app.get('/auth/oauth/google', googleStart)
  app.get('/auth/oauth/google/callback', googleCallback)
  app.get('/auth/me', { preHandler: requireRoles(['CITIZEN', 'WORKER', 'MUNICIPAL_OFFICER', 'ADMIN', 'SUPER_ADMIN']) }, me)
}
