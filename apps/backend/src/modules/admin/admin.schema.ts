import { z } from 'zod'
export const updateUserSchema = z.object({
  role: z.enum(['CITIZEN', 'MUNICIPAL_OFFICER', 'WORKER', 'ADMIN', 'SUPER_ADMIN']).optional(),
  departmentId: z.string().nullable().optional(),
  isActive: z.boolean().optional()
})
export const createDepartmentSchema = z.object({ name: z.string().min(2), description: z.string().optional(), priorityLevel: z.coerce.number().int().min(1).max(5).optional() })
export const updateDepartmentSchema = z.object({ name: z.string().min(2).optional(), description: z.string().optional(), priorityLevel: z.coerce.number().int().min(1).max(5).optional() })
