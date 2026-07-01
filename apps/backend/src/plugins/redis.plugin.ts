import fp from 'fastify-plugin'
import Redis from 'ioredis'
declare module 'fastify' { interface FastifyInstance { redis: Redis } }
export default fp(async app => { const redis = new Redis({ host: process.env.REDIS_HOST || 'localhost', port: Number(process.env.REDIS_PORT || 6379), maxRetriesPerRequest: null }); app.decorate('redis', redis); app.addHook('onClose', async()=>{ await redis.quit() }) })
