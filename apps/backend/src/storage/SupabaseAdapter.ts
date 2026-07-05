import { randomUUID } from 'crypto'
import path from 'path'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { MediaType, SaveFileInput, StorageAdapter } from './StorageAdapter'

// Public bucket - the app already serves uploaded media unauthenticated via plain <img src>
// tags (LocalDiskAdapter's files are served the same way, through @fastify/static with no auth
// check), so this matches existing access-control behavior rather than introducing a new one.
export class SupabaseAdapter implements StorageAdapter {
  private client: SupabaseClient
  private bucket: string
  private bucketReady: Promise<void> | null = null

  constructor() {
    const url = process.env.SUPABASE_URL
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!url || !serviceRoleKey) {
      throw new Error('SupabaseAdapter not configured — set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY, or set STORAGE_DRIVER=local')
    }
    this.bucket = process.env.SUPABASE_STORAGE_BUCKET || 'civicflow-media'
    // Service role key - server-only, bypasses Row Level Security. Never send this to the
    // frontend; only the publishable key would ever be safe there, and this app doesn't need
    // client-side Supabase access at all since uploads go through the backend's /uploads route.
    this.client = createClient(url, serviceRoleKey)
  }

  private async ensureBucket() {
    if (!this.bucketReady) {
      this.bucketReady = this.client.storage.createBucket(this.bucket, { public: true }).then(({ error }) => {
        // "already exists" is the expected steady-state outcome after the first call ever made
        // it - anything else is a real failure worth surfacing.
        if (error && !/already exists/i.test(error.message)) throw error
      })
    }
    return this.bucketReady
  }

  async save({ stream, filename, mimetype }: SaveFileInput) {
    await this.ensureBucket()
    const ext = path.extname(filename) || (mimetype.startsWith('video') ? '.mp4' : '.jpg')
    const name = `${randomUUID()}${ext}`
    const chunks: Buffer[] = []
    for await (const chunk of stream) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
    const buffer = Buffer.concat(chunks)

    const { error } = await this.client.storage.from(this.bucket).upload(name, buffer, { contentType: mimetype, upsert: false })
    if (error) throw new Error(`Supabase upload failed: ${error.message}`)

    const { data } = this.client.storage.from(this.bucket).getPublicUrl(name)
    const mediaType: MediaType = mimetype.startsWith('video') ? 'VIDEO' : 'IMAGE'
    return { url: data.publicUrl, mediaType }
  }

  async delete(url: string) {
    const name = url.split(`/${this.bucket}/`).pop()
    if (!name) return
    await this.client.storage.from(this.bucket).remove([name]).catch(() => undefined)
  }
}
