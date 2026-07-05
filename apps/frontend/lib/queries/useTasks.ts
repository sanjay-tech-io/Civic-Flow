'use client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, uploadFile } from '@/lib/api'

export type WorkerTask = {
  id: string
  reportId: string
  workerId: string
  departmentId: string
  status: 'ASSIGNED' | 'IN_PROGRESS' | 'SUBMITTED' | 'COMPLETED' | 'FAILED'
  assignedAt: string
  completedAt: string | null
  completionNotes: string | null
  beforeImageUrl: string | null
  afterImageUrl: string | null
  aiCompletionScore: number | null
  report: {
    id: string
    title: string
    description: string
    severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' | 'EMERGENCY'
    latitude: number
    longitude: number
    issueCategory: string
    media: { mediaUrl: string }[]
  }
  department: { id: string; name: string }
}

export function useMyTasks() {
  return useQuery({ queryKey: ['tasks', 'my'], queryFn: () => api<WorkerTask[]>('/tasks/worker/my'), refetchOnWindowFocus: false })
}

export function useCompleteTask() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ taskId, file, notes, lat, lng }: { taskId: string; file: File; notes: string; lat: number; lng: number }) => {
      const uploaded = await uploadFile(file)
      return api(`/tasks/${taskId}/complete`, {
        method: 'POST',
        body: JSON.stringify({ afterImageUrl: uploaded.url, completionNotes: notes, workerLat: lat, workerLng: lng })
      })
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['tasks', 'my'] }) }
  })
}
