import { FastifyInstance } from 'fastify'
import { list, location, locations, score } from './workers.controller'
import { requireRoles } from '../../middleware/rbac.middleware'
export async function workerRoutes(app: FastifyInstance) { app.get('/workers', { preHandler: requireRoles(['MUNICIPAL_OFFICER','ADMIN','SUPER_ADMIN']) }, list); app.get('/workers/locations', { preHandler: requireRoles(['MUNICIPAL_OFFICER','ADMIN','SUPER_ADMIN']) }, locations); app.get('/workers/:id/score', { preHandler: requireRoles(['MUNICIPAL_OFFICER','ADMIN','SUPER_ADMIN']) }, score); app.post('/workers/location', { preHandler: requireRoles(['WORKER']) }, location) }
