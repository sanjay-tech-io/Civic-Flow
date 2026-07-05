import { FastifyInstance } from 'fastify'
import { googleCallback, googleStart, loginHandler, logout, me, refreshHandler, register } from './auth.controller'
import { requireRoles } from '../../middleware/rbac.middleware'
import { loginSchema, refreshSchema, registerSchema } from './auth.schema'

// Tighter than the rest of /auth - these are the credential-guessing/credential-stuffing
// surface. Refresh is normal token-renewal traffic from a legitimate session, not a guessing
// attack, so it keeps the more permissive limit.
const credentialRateLimit = { rateLimit: { max: 5, timeWindow: '1 minute' } }
const refreshRateLimit = { rateLimit: { max: 10, timeWindow: '1 minute' } }

export async function authRoutes(app: FastifyInstance) {
  app.post('/auth/register', { schema: { body: registerSchema }, config: credentialRateLimit }, register)
  app.post('/auth/login', { schema: { body: loginSchema }, config: credentialRateLimit }, loginHandler)
  app.post('/auth/refresh', { schema: { body: refreshSchema }, config: refreshRateLimit }, refreshHandler)
  app.post('/auth/logout', { preHandler: requireRoles(['CITIZEN', 'WORKER', 'MUNICIPAL_OFFICER', 'ADMIN', 'SUPER_ADMIN']) }, logout)
  app.get('/auth/oauth/google', googleStart)
  app.get('/auth/oauth/google/callback', googleCallback)
  app.get('/auth/me', { preHandler: requireRoles(['CITIZEN', 'WORKER', 'MUNICIPAL_OFFICER', 'ADMIN', 'SUPER_ADMIN']) }, me)
}
