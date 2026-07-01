import { z } from 'zod'
export const completeTaskSchema = z.object({ afterImageUrl: z.string().min(1), completionNotes: z.string().min(3), workerLat: z.coerce.number(), workerLng: z.coerce.number() })
