import 'dotenv/config'
import path from 'path'
import Fastify from 'fastify'
import multipart from '@fastify/multipart'
import cookie from '@fastify/cookie'
import staticPlugin from '@fastify/static'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import { ZodError } from 'zod'
import { validatorCompiler, serializerCompiler } from 'fastify-type-provider-zod'
import jwtPlugin from './plugins/jwt.plugin'
import redisPlugin from './plugins/redis.plugin'
import socketPlugin from './plugins/socket.plugin'
import bullmqPlugin from './plugins/bullmq.plugin'
import corsPlugin from './plugins/cors.plugin'
import rateLimitPlugin from './plugins/ratelimit.plugin'
import { prisma } from './db/prisma'
import { authRoutes } from './modules/auth/auth.routes'
import { reportRoutes } from './modules/reports/reports.routes'
import { taskRoutes } from './modules/tasks/tasks.routes'
import { workerRoutes } from './modules/workers/workers.routes'
import { analyticsRoutes } from './modules/analytics/analytics.routes'
import { notificationRoutes } from './modules/notifications/notifications.routes'
import { adminRoutes } from './modules/admin/admin.routes'
import { uploadRoutes } from './modules/uploads/uploads.routes'

export async function buildApp() {
  const app = Fastify({ logger: true, genReqId: () => require('crypto').randomUUID() })
  app.setValidatorCompiler(validatorCompiler)
  app.setSerializerCompiler(serializerCompiler)

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof ZodError) {
      return reply.code(400).send({ error: 'ValidationError', message: 'Request validation failed', issues: err.issues, requestId: req.id })
    }
    const statusCode = err.statusCode && err.statusCode >= 400 && err.statusCode < 600 ? err.statusCode : 500
    const isServerError = statusCode >= 500
    if (isServerError) req.log.error({ err, requestId: req.id, url: req.url }, err.message)
    else req.log.warn({ requestId: req.id, url: req.url, message: err.message }, 'request failed')
    reply.code(statusCode).send({
      error: err.code === 'FST_ERR_VALIDATION' ? 'ValidationError' : isServerError ? 'InternalServerError' : 'RequestError',
      message: isServerError && process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
      requestId: req.id
    })
  })

  await app.register(cookie)
  await app.register(corsPlugin)
  await app.register(rateLimitPlugin)
  await app.register(jwtPlugin)
  await app.register(redisPlugin)
  await app.register(socketPlugin)
  await app.register(bullmqPlugin)
  await app.register(multipart, { limits: { fileSize: 10 * 1024 * 1024 } })
  await app.register(staticPlugin, { root: path.join(__dirname, '..', 'uploads'), prefix: '/uploads/' })
  await app.register(swagger, { openapi: { info: { title: 'CivicFlow AI API', version: '1.0.0' } } })
  await app.register(swaggerUi, { routePrefix: '/docs' })

  app.get('/health', async () => ({
    status: 'ok',
    postgres: await prisma.$queryRaw`SELECT 1`.then(() => true).catch(() => false),
    redis: await app.redis.ping().then((x: string) => x === 'PONG').catch(() => false),
    aiService: await fetch(process.env.AI_SERVICE_URL + '/health').then(r => r.ok).catch(() => false)
  }))

  await app.register(authRoutes, { prefix: '/api/v1' })
  await app.register(reportRoutes, { prefix: '/api/v1' })
  await app.register(taskRoutes, { prefix: '/api/v1' })
  await app.register(workerRoutes, { prefix: '/api/v1' })
  await app.register(analyticsRoutes, { prefix: '/api/v1' })
  await app.register(notificationRoutes, { prefix: '/api/v1' })
  await app.register(adminRoutes, { prefix: '/api/v1' })
  await app.register(uploadRoutes, { prefix: '/api/v1' })
  return app
}

if (require.main === module) {
  buildApp().then(app => {
    const close = async () => { await app.close(); await prisma.$disconnect(); process.exit(0) }
    process.on('SIGTERM', close)
    process.on('SIGINT', close)
    app.listen({ port: Number(process.env.BACKEND_PORT || 4000), host: '0.0.0.0' })
  })
}
