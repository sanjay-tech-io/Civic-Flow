import { z } from 'zod'
export const fcmTokenSchema = z.object({ fcmToken: z.string().min(1) })
