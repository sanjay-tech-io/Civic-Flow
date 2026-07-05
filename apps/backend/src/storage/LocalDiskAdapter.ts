import { randomUUID } from 'crypto'
import { createWriteStream } from 'fs'
import { mkdir, unlink } from 'fs/promises'
import path from 'path'
import { pipeline } from 'stream/promises'
import type { MediaType, SaveFileInput, StorageAdapter } from './StorageAdapter'

// Same directory Fastify's static plugin serves at /uploads/ (see app.ts) - two levels up
// from src/storage/ to the backend package root, then into uploads/.
const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads')

export class LocalDiskAdapter implements StorageAdapter {
  async save({ stream, filename, mimetype }: SaveFileInput) {
    await mkdir(UPLOAD_DIR, { recursive: true })
    const ext = path.extname(filename) || (mimetype.startsWith('video') ? '.mp4' : '.jpg')
    const name = `${randomUUID()}${ext}`
    await pipeline(stream, createWriteStream(path.join(UPLOAD_DIR, name)))
    const mediaType: MediaType = mimetype.startsWith('video') ? 'VIDEO' : 'IMAGE'
    return { url: `/uploads/${name}`, mediaType }
  }

  async delete(url: string) {
    const name = url.replace(/^\/?uploads\//, '')
    await unlink(path.join(UPLOAD_DIR, name)).catch(() => undefined)
  }
}
