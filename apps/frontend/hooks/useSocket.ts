'use client'
import { useEffect } from 'react'
import { socket } from '@/lib/socket'
export function useSocket(userId?: string, municipal=false) { useEffect(()=>{ if(!socket.connected) socket.connect(); if(userId) socket.emit('join', userId); if(municipal) socket.emit('join-municipal'); return ()=>{ socket.off() } },[userId, municipal]); return socket }
