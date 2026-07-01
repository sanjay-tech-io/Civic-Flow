import { FastifyInstance } from 'fastify'
import { complete, myTasks, taskDetail, validation } from './tasks.controller'
import { requireRoles } from '../../middleware/rbac.middleware'
import { completeTaskSchema } from './tasks.schema'

export async function taskRoutes(app: FastifyInstance) {
  app.get('/tasks/worker/my', { preHandler: requireRoles(['WORKER']) }, myTasks)
  app.get('/tasks/:id', { preHandler: requireRoles(['WORKER', 'MUNICIPAL_OFFICER', 'ADMIN', 'SUPER_ADMIN']) }, taskDetail)
  app.post('/tasks/:id/complete', { preHandler: requireRoles(['WORKER']), schema: { body: completeTaskSchema } }, complete)
  app.get('/tasks/:id/validation', { preHandler: requireRoles(['WORKER', 'MUNICIPAL_OFFICER', 'ADMIN', 'SUPER_ADMIN']) }, validation)
}
