import { z } from 'zod'

// Fail fast and loud on a misconfigured deploy instead of e.g. silently signing JWTs with
// `undefined` as the secret because JWT_SECRET was never set. Called once at the top of
// buildApp(), before any plugin/route registration.
const envSchema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().min(1, 'JWT_SECRET is required'),
  JWT_REFRESH_SECRET: z.string().min(1, 'JWT_REFRESH_SECRET is required'),
  FRONTEND_URL: z.string().min(1, 'FRONTEND_URL is required'),
  AI_SERVICE_URL: z.string().min(1, 'AI_SERVICE_URL is required'),
  STORAGE_DRIVER: z.enum(['local', 's3', 'supabase']).default('local'),
  // Only enforced at runtime by SupabaseAdapter's constructor when STORAGE_DRIVER=supabase -
  // kept optional here so `local` (the default) doesn't require them, same pattern as the
  // unconfigured-S3Adapter case.
  SUPABASE_URL: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  SUPABASE_STORAGE_BUCKET: z.string().optional()
})

export function validateEnv() {
  const result = envSchema.safeParse(process.env)
  if (!result.success) {
    const missing = result.error.issues.map(i => `  - ${i.path.join('.')}: ${i.message}`).join('\n')
    console.error(`\nMissing or invalid required environment variables:\n${missing}\n\nCheck apps/backend/.env against apps/backend/.env.example.\n`)
    process.exit(1)
  }
  return result.data
}
