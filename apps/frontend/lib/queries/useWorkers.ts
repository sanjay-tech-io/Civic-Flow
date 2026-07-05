'use client'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'

export type WorkerStat = {
  id: string
  name: string
  email: string
  activeTaskCount: number
  completionRate: number
  aiPassRate: number
  location: { latitude: number; longitude: number; updatedAt: string } | null
}

export function useWorkers() {
  return useQuery({ queryKey: ['workers'], queryFn: () => api<WorkerStat[]>('/workers') })
}
