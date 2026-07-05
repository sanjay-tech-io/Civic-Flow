'use client'
import { useMutation } from '@tanstack/react-query'
import { api, uploadFile } from '@/lib/api'
import { queueReport } from '@/lib/offlineQueue'

type ReportPayload = { title: string; description: string; issueCategory: string; latitude: number; longitude: number }
type SubmitResult = { offline: true } | { offline: false; report: any }

export function useSubmitReport() {
  return useMutation({
    mutationFn: async ({ payload, file }: { payload: ReportPayload; file: File | null }): Promise<SubmitResult> => {
      const queueForLater = async () => {
        await queueReport({ ...payload, file, fileName: file?.name || 'capture.jpg', fileType: file?.type || 'image/jpeg' })
        return { offline: true as const }
      }

      if (!navigator.onLine) return queueForLater()

      try {
        const uploaded = file ? await uploadFile(file) : null
        const report = await api<any>('/reports/create', { method: 'POST', body: JSON.stringify({ ...payload, mediaUrl: uploaded?.url, mediaType: uploaded?.mediaType }) })
        return { offline: false, report }
      } catch (e) {
        // A thrown TypeError means fetch itself failed (DNS/offline/CORS) rather than the
        // server responding with an error status - that's the case worth queuing for later.
        if (e instanceof TypeError) return queueForLater()
        throw e
      }
    }
  })
}
