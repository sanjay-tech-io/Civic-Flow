'use client'
import { useCallback, useEffect, useState } from 'react'
import { api, uploadFile } from '@/lib/api'
import { countQueuedReports, getQueuedReports, removeQueuedReport } from '@/lib/offlineQueue'

export function useOfflineSync() {
  const [pendingCount, setPendingCount] = useState(0)
  const [syncing, setSyncing] = useState(false)

  const refreshCount = useCallback(() => { countQueuedReports().then(setPendingCount).catch(() => {}) }, [])

  const sync = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.onLine || syncing) return
    setSyncing(true)
    try {
      const queued = await getQueuedReports()
      for (const report of queued) {
        try {
          const uploaded = report.file ? await uploadFile(new File([report.file], report.fileName, { type: report.fileType })) : null
          await api('/reports/create', {
            method: 'POST',
            body: JSON.stringify({
              title: report.title,
              description: report.description,
              issueCategory: report.issueCategory,
              latitude: report.latitude,
              longitude: report.longitude,
              mediaUrl: uploaded?.url,
              mediaType: uploaded?.mediaType
            })
          })
          if (report.id != null) await removeQueuedReport(report.id)
        } catch {
          // still offline or server rejected it - leave queued, retry on the next sync
        }
      }
    } finally {
      setSyncing(false)
      refreshCount()
    }
  }, [syncing, refreshCount])

  useEffect(() => {
    refreshCount()
    sync()
    window.addEventListener('online', sync)
    return () => window.removeEventListener('online', sync)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return { pendingCount, syncing, sync }
}
