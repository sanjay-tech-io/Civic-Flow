import { FastifyInstance } from 'fastify'
import { assign, create, dashboard, getOne, heatmap, map, myReports, status } from './reports.controller'
import { requireRoles } from '../../middleware/rbac.middleware'
import { assignSchema, createReportSchema, statusSchema } from './reports.schema'

export async function reportRoutes(app: FastifyInstance) {
  app.post('/reports/create', { preHandler: requireRoles(['CITIZEN']), schema: { body: createReportSchema }, config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, create)
  app.get('/reports/citizen/my', { preHandler: requireRoles(['CITIZEN']) }, myReports)
  app.get('/reports/dashboard', { preHandler: requireRoles(['MUNICIPAL_OFFICER', 'ADMIN', 'SUPER_ADMIN']) }, dashboard)
  app.get('/reports/map', { preHandler: requireRoles(['CITIZEN', 'MUNICIPAL_OFFICER', 'ADMIN', 'SUPER_ADMIN']) }, map)
  app.get('/reports/heatmap', { preHandler: requireRoles(['MUNICIPAL_OFFICER', 'ADMIN', 'SUPER_ADMIN']) }, heatmap)
  app.get('/reports/:id', { preHandler: requireRoles(['CITIZEN', 'WORKER', 'MUNICIPAL_OFFICER', 'ADMIN', 'SUPER_ADMIN']) }, getOne)
  app.patch('/reports/:id/assign', { preHandler: requireRoles(['MUNICIPAL_OFFICER', 'ADMIN', 'SUPER_ADMIN']), schema: { body: assignSchema } }, assign)
  app.patch('/reports/:id/status', { preHandler: requireRoles(['MUNICIPAL_OFFICER', 'ADMIN', 'SUPER_ADMIN']), schema: { body: statusSchema } }, status)
}
