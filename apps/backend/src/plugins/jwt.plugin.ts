import fp from 'fastify-plugin'
import jwt from '@fastify/jwt'
export default fp(async app => { await app.register(jwt, { secret: process.env.JWT_SECRET || 'civicflow_jwt_secret_2025' }) })
