import fp from 'fastify-plugin'
import { Queue } from 'bullmq'
import Redis from 'ioredis'
declare module 'fastify' { interface FastifyInstance { queues: Record<string, Queue> } }
export const bullConnection = () => new Redis({ host: process.env.REDIS_HOST || 'localhost', port: Number(process.env.REDIS_PORT || 6379), maxRetriesPerRequest: null })
export default fp(async app => { const connection = bullConnection(); const queues = { aiVerification: new Queue('ai-verification', { connection }), notification: new Queue('notification', { connection }), duplicate: new Queue('duplicate', { connection }), severity: new Queue('severity', { connection }), completion: new Queue('completion-validation', { connection }), analytics: new Queue('analytics', { connection }) }; app.decorate('queues', queues); app.addHook('onClose', async()=>{ await Promise.all(Object.values(queues).map(q=>q.close())); await connection.quit() }) })
