import { FastifyInstance } from 'fastify'
import { Readable } from 'stream'
import { requireRoles } from '../../middleware/rbac.middleware'
import { storage } from '../../storage'
import { sniffMimeType } from '../../storage/sniffMimeType'

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime'])

export async function uploadRoutes(app: FastifyInstance) {
  app.post('/uploads', { preHandler: requireRoles(['CITIZEN', 'WORKER', 'MUNICIPAL_OFFICER', 'ADMIN', 'SUPER_ADMIN']), config: { rateLimit: { max: 30, timeWindow: '1 minute' } } }, async (req, reply) => {
    const file = await req.file()
    if (!file) return reply.code(400).send({ message: 'No file provided' })
    if (!ALLOWED_MIME.has(file.mimetype)) return reply.code(415).send({ message: `Unsupported file type: ${file.mimetype}` })

    const buffer = await file.toBuffer()
    if (file.file.truncated) return reply.code(413).send({ message: 'File too large' })

    // The client's declared Content-Type can be spoofed - only trust what the file's own
    // magic bytes say it is, and require it to match what was declared.
    const sniffed = sniffMimeType(buffer)
    if (!sniffed || !ALLOWED_MIME.has(sniffed) || sniffed !== file.mimetype) {
      return reply.code(415).send({ message: 'File content does not match its declared type' })
    }

    const { url, mediaType } = await storage.save({ stream: Readable.from(buffer), filename: file.filename, mimetype: sniffed })
    reply.code(201).send({ url, mediaType })
  })
}
