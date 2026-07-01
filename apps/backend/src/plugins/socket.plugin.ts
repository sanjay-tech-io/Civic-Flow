import fp from 'fastify-plugin'
import { Server } from 'socket.io'
import { prisma } from '../db/prisma'
declare module 'fastify' { interface FastifyInstance { io: Server } }
export default fp(async app => {
  const io = new Server(app.server, { cors: { origin: 'http://localhost:3000', credentials: true } })
  io.on('connection', socket => {
    socket.on('join', (userId: string) => socket.join(userId))
    socket.on('join-municipal', () => socket.join('municipal-room'))
    socket.on('worker:location', async (data: { workerId: string, lat: number, lng: number }) => {
      await prisma.workerLocation.upsert({ where: { workerId: data.workerId }, update: { latitude: data.lat, longitude: data.lng, updatedAt: new Date() }, create: { workerId: data.workerId, latitude: data.lat, longitude: data.lng } })
      io.to('municipal-room').emit('worker:location', data)
    })
  })
  app.decorate('io', io)
})
