import fp from 'fastify-plugin'
import Redis from 'ioredis'
import { createRedisConnection } from '../utils/redisConnection'
declare module 'fastify' { interface FastifyInstance { redis: Redis } }
export default fp(async app => { const redis = createRedisConnection(); app.decorate('redis', redis); app.addHook('onClose', async()=>{ await redis.quit() }) })
