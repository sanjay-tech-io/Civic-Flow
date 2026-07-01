import fp from 'fastify-plugin'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:3000').split(',').map(o => o.trim())
export default fp(async app => { await app.register(helmet); await app.register(cors, { origin: allowedOrigins, credentials: true }) })
