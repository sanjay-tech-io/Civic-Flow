import { FastifyInstance } from 'fastify'
import { randomUUID } from 'crypto'
import { mkdir } from 'fs/promises'
import path from 'path'
import { pipeline } from 'stream/promises'
import { createWriteStream } from 'fs'
import { requireRoles } from '../../middleware/rbac.middleware'

const UPLOAD_DIR = path.join(__dirname, '..', '..', '..', 'uploads')
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime'])

export async function uploadRoutes(app: FastifyInstance) {
  app.post('/uploads', { preHandler: requireRoles(['CITIZEN', 'WORKER', 'MUNICIPAL_OFFICER', 'ADMIN', 'SUPER_ADMIN']), config: { rateLimit: { max: 30, timeWindow: '1 minute' } } }, async (req, reply) => {
    const file = await req.file()
    if (!file) return reply.code(400).send({ message: 'No file provided' })
    if (!ALLOWED_MIME.has(file.mimetype)) return reply.code(415).send({ message: `Unsupported file type: ${file.mimetype}` })
    await mkdir(UPLOAD_DIR, { recursive: true })
    const ext = path.extname(file.filename) || (file.mimetype.startsWith('video') ? '.mp4' : '.jpg')
    const name = `${randomUUID()}${ext}`
    await pipeline(file.file, createWriteStream(path.join(UPLOAD_DIR, name)))
    if (file.file.truncated) return reply.code(413).send({ message: 'File too large' })
    reply.code(201).send({ url: `/uploads/${name}`, mediaType: file.mimetype.startsWith('video') ? 'VIDEO' : 'IMAGE' })
  })
}
