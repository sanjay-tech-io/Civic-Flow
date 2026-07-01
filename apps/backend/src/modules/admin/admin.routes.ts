import { FastifyInstance } from 'fastify'
import { createDepartment, departments, health, logs, role, updateDepartment, users } from './admin.controller'
import { requireRoles } from '../../middleware/rbac.middleware'
import { changeRoleSchema, createDepartmentSchema, updateDepartmentSchema } from './admin.schema'

export async function adminRoutes(app: FastifyInstance) {
  const guard = { preHandler: requireRoles(['ADMIN', 'SUPER_ADMIN']) }
  app.get('/admin/users', guard, users)
  app.patch('/admin/users/:id/role', { ...guard, schema: { body: changeRoleSchema } }, role)
  app.get('/admin/audit-logs', guard, logs)
  app.get('/admin/system-health', guard, health)
  app.get('/admin/departments', guard, departments)
  app.post('/admin/departments', { ...guard, schema: { body: createDepartmentSchema } }, createDepartment)
  app.patch('/admin/departments/:id', { ...guard, schema: { body: updateDepartmentSchema } }, updateDepartment)
}
