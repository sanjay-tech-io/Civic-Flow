import { FastifyInstance } from 'fastify'
import { googleCallback, googleStart, loginHandler, logout, me, refreshHandler, register } from './auth.controller'
import { requireRoles } from '../../middleware/rbac.middleware'
export async function authRoutes(app: FastifyInstance) { app.post('/auth/register', register); app.post('/auth/login', loginHandler); app.post('/auth/refresh', refreshHandler); app.post('/auth/logout', { preHandler: requireRoles(['CITIZEN','WORKER','MUNICIPAL_OFFICER','ADMIN','SUPER_ADMIN']) }, logout); app.get('/auth/oauth/google', googleStart); app.get('/auth/oauth/google/callback', googleCallback); app.get('/auth/me', { preHandler: requireRoles(['CITIZEN','WORKER','MUNICIPAL_OFFICER','ADMIN','SUPER_ADMIN']) }, me) }
