import { z } from 'zod'
export const createReportSchema = z.object({ title: z.string().min(3), description: z.string().min(10), voiceText: z.string().optional(), issueCategory: z.string(), latitude: z.coerce.number(), longitude: z.coerce.number(), mediaUrl: z.string().optional(), mediaType: z.enum(['IMAGE', 'VIDEO']).optional() })
export const statusSchema = z.object({ status: z.enum(['PENDING','VERIFIED','IN_PROGRESS','COMPLETED','REJECTED','DUPLICATE']) })
export const assignSchema = z.object({ workerId: z.string(), departmentId: z.string() })
