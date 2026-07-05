'use client'
import { useEffect } from 'react'
import { socket } from '@/lib/socket'

// `socket` is a shared singleton (lib/socket.ts) - every consumer of this hook talks to the
// same connection. Cleanup must only ever remove listeners this hook itself added; a bare
// `socket.off()` here would strip every other mounted component's listeners too (e.g. wiping
// NotificationBell's `notification:new` handler the moment any dashboard page unmounts).
// Re-emitting the room joins on every 'connect' (not just at mount) also matters: socket.io
// auto-reconnects after a drop, but server-side room membership isn't restored automatically.
export function useSocket(userId?: string, municipal = false) {
  useEffect(() => {
    function joinRooms() {
      if (userId) socket.emit('join', userId)
      if (municipal) socket.emit('join-municipal')
    }
    if (!socket.connected) socket.connect()
    else joinRooms()
    socket.on('connect', joinRooms)
    return () => { socket.off('connect', joinRooms) }
  }, [userId, municipal])
  return socket
}
