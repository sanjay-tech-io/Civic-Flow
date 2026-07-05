'use client'
import { useEffect } from 'react'

// Mounted once in app/[locale]/layout.tsx. Registers the hand-rolled app-shell cache in
// public/sw.js - see that file for why it's hand-rolled instead of next-pwa, and why it
// deliberately never touches lib/offlineQueue.ts's report-queuing responsibility.
export default function ServiceWorkerRegistration() {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined)
    }
  }, [])
  return null
}
