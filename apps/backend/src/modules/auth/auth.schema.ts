import { z } from 'zod'
export const registerSchema = z.object({ name: z.string().min(2), email: z.string().email(), password: z.string().min(8), phone: z.string().optional() })
export const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) })
// The whole body is optional (not just the field) because refreshHandler also accepts the
// token via an httpOnly cookie (see auth.controller.ts) - clients can POST with no body at
// all. This schema only rejects a non-string refreshToken value when one is present.
export const refreshSchema = z.object({ refreshToken: z.string().min(1).optional() }).optional()
