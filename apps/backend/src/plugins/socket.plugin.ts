import fp from 'fastify-plugin'
import { Server } from 'socket.io'
import { prisma } from '../db/prisma'
import { setIo } from '../utils/socketEmitter'
import type { ClientToServerEvents, ServerToClientEvents } from '../types/socket-events'

type TypedServer = Server<ClientToServerEvents, ServerToClientEvents>
declare module 'fastify' { interface FastifyInstance { io: TypedServer } }

const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:3000').split(',').map(o => o.trim())

export default fp(async app => {
  const io: TypedServer = new Server(app.server, { cors: { origin: allowedOrigins, credentials: true } })

  io.on('connection', socket => {
    socket.on('join', (userId: string) => socket.join(userId))
    socket.on('join-municipal', () => socket.join('municipal-room'))
    socket.on('worker:location', async (data: { workerId: string, lat: number, lng: number }) => {
      await prisma.workerLocation.upsert({ where: { workerId: data.workerId }, update: { latitude: data.lat, longitude: data.lng, updatedAt: new Date() }, create: { workerId: data.workerId, latitude: data.lat, longitude: data.lng } })
      io.to('municipal-room').emit('worker:location', data)
    })
  })
  setIo(io)
  app.decorate('io', io)
})
