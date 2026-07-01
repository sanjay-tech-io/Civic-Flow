import fp from 'fastify-plugin'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
export default fp(async app => { await app.register(helmet); await app.register(cors, { origin: ['http://localhost:3000'], credentials: true }) })
