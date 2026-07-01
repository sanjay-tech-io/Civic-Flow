import { prisma } from '../../db/prisma'
export async function systemHealth(app: any) { const db = await prisma.$queryRaw`SELECT 1`; const redis = await app.redis.ping(); const ai = await fetch(process.env.AI_SERVICE_URL + '/health').then(r=>r.ok).catch(()=>false); return { fastify:'OK', db: Array.isArray(db), redis, aiService: ai ? 'OK' : 'DOWN' } }
