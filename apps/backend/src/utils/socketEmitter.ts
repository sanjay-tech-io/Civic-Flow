import { Emitter } from '@socket.io/redis-emitter'
import type { ServerToClientEvents } from '../types/socket-events'
import { createRedisConnection } from './redisConnection'

// BullMQ workers run as a separate Node process from the Fastify app (see package.json
// "workers" scripts), so they can't call `app.io.emit(...)` directly. This publishes to the
// same Redis pub/sub channel the app's Socket.IO Redis adapter (plugins/socket.plugin.ts)
// subscribes to, so events reach connected clients regardless of which process raised them.
const redis = createRedisConnection()
export const io = new Emitter<ServerToClientEvents>(redis)
