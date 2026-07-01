import fp from 'fastify-plugin'
import { Server } from 'socket.io'
import { createAdapter } from '@socket.io/redis-adapter'
import Redis from 'ioredis'
import { prisma } from '../db/prisma'
import type { ClientToServerEvents, ServerToClientEvents } from '../types/socket-events'

type TypedServer = Server<ClientToServerEvents, ServerToClientEvents>
declare module 'fastify' { interface FastifyInstance { io: TypedServer } }

const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:3000').split(',').map(o => o.trim())

export default fp(async app => {
  const io: TypedServer = new Server(app.server, { cors: { origin: allowedOrigins, credentials: true } })

  // Redis adapter lets BullMQ worker processes (which never run a Fastify/Socket.IO
  // server of their own) publish events that this server instance then delivers to
  // connected clients - see utils/socketEmitter.ts for the worker-side emitter.
  const pubClient = new Redis({ host: process.env.REDIS_HOST || 'localhost', port: Number(process.env.REDIS_PORT || 6379), maxRetriesPerRequest: null })
  const subClient = pubClient.duplicate()
  io.adapter(createAdapter(pubClient, subClient))

  io.on('connection', socket => {
    socket.on('join', (userId: string) => socket.join(userId))
    socket.on('join-municipal', () => socket.join('municipal-room'))
    socket.on('worker:location', async (data: { workerId: string, lat: number, lng: number }) => {
      await prisma.workerLocation.upsert({ where: { workerId: data.workerId }, update: { latitude: data.lat, longitude: data.lng, updatedAt: new Date() }, create: { workerId: data.workerId, latitude: data.lat, longitude: data.lng } })
      io.to('municipal-room').emit('worker:location', data)
    })
  })
  app.decorate('io', io)
  app.addHook('onClose', async () => { await pubClient.quit(); await subClient.quit() })
})
