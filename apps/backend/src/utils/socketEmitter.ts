import type { Server } from 'socket.io'
import type { ClientToServerEvents, ServerToClientEvents } from '../types/socket-events'

// The AI/completion pipelines (modules/reports/ai-pipeline.service.ts,
// modules/tasks/completion-pipeline.service.ts) run in-process now, but still need to emit
// Socket.IO events without importing the Fastify app instance directly. socket.plugin.ts
// calls setIo() once at startup; everything else emits through this lazy reference.
let instance: Server<ClientToServerEvents, ServerToClientEvents> | null = null

export function setIo(server: Server<ClientToServerEvents, ServerToClientEvents>) {
  instance = server
}

export const io = {
  to(room: string) {
    if (!instance) throw new Error('Socket.IO not initialized')
    return instance.to(room)
  }
}
