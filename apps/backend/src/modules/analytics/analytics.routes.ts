import { FastifyInstance } from 'fastify'
import { citizen, dashboard, department, heatmap, publicStats, trends, worker } from './analytics.controller'
import { requireRoles } from '../../middleware/rbac.middleware'
export async function analyticsRoutes(app: FastifyInstance) {
  app.get('/analytics/public', publicStats)
  app.get('/analytics/dashboard',{preHandler:requireRoles(['MUNICIPAL_OFFICER','ADMIN','SUPER_ADMIN'])},dashboard)
  app.get('/analytics/trends',{preHandler:requireRoles(['MUNICIPAL_OFFICER','ADMIN','SUPER_ADMIN'])},trends)
  app.get('/analytics/citizen/:id',{preHandler:requireRoles(['CITIZEN','ADMIN','SUPER_ADMIN'])},citizen)
  app.get('/analytics/worker/:id',{preHandler:requireRoles(['WORKER','MUNICIPAL_OFFICER','ADMIN','SUPER_ADMIN'])},worker)
  app.get('/analytics/heatmap',{preHandler:requireRoles(['MUNICIPAL_OFFICER','ADMIN','SUPER_ADMIN'])},heatmap)
  app.get('/analytics/department',{preHandler:requireRoles(['MUNICIPAL_OFFICER','ADMIN','SUPER_ADMIN'])},department)
}
