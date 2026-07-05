'use client'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'

export type ReportMedia = { id: string; mediaType: 'IMAGE' | 'VIDEO'; mediaUrl: string; thumbnailUrl: string | null }
export type ReportStatusHistoryEntry = { id: string; status: string; note: string | null; changedAt: string }
export type ReportTask = { id: string; beforeImageUrl: string | null; afterImageUrl: string | null; status: string }
export type Report = {
  id: string
  title: string
  description: string
  issueCategory: string
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' | 'EMERGENCY'
  status: 'PENDING' | 'VERIFIED' | 'IN_PROGRESS' | 'COMPLETED' | 'REJECTED' | 'DUPLICATE'
  latitude: number
  longitude: number
  aiVerificationScore: number | null
  reporterCount: number
  createdAt: string
  media: ReportMedia[]
  task?: ReportTask | null
  statusHistory?: ReportStatusHistoryEntry[]
  // reportInclude (reports.service.ts) attaches these on every list/detail endpoint - typed as
  // optional since /reports/map and /reports/heatmap use a narrower select without them.
  user?: { id: string; name: string; email: string }
  department?: { id: string; name: string } | null
}

export function useMyReports() {
  return useQuery({
    queryKey: ['reports', 'my'],
    queryFn: () => api<Report[]>('/reports/citizen/my'),
    refetchOnWindowFocus: false
  })
}

export function useReportDetail(id: string) {
  return useQuery({
    queryKey: ['reports', id],
    queryFn: () => api<Report>(`/reports/${id}`),
    enabled: !!id
  })
}
