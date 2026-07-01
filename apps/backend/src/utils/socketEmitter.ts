import { Emitter } from '@socket.io/redis-emitter'
import Redis from 'ioredis'
import type { ServerToClientEvents } from '../types/socket-events'

// BullMQ workers run as a separate Node process from the Fastify app (see package.json
// "workers" scripts), so they can't call `app.io.emit(...)` directly. This publishes to the
// same Redis pub/sub channel the app's Socket.IO Redis adapter (plugins/socket.plugin.ts)
// subscribes to, so events reach connected clients regardless of which process raised them.
const redis = new Redis({ host: process.env.REDIS_HOST || 'localhost', port: Number(process.env.REDIS_PORT || 6379), maxRetriesPerRequest: null })
export const io = new Emitter<ServerToClientEvents>(redis)
