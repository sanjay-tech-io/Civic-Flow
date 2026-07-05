'use client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Report } from './useMyReports'

export type ReportFilters = { status?: string; severity?: string; category?: string; dept?: string; from?: string; to?: string }

export function useDashboardReports(filters: ReportFilters, page: number, pageSize = 25) {
  const params = new URLSearchParams()
  Object.entries(filters).forEach(([k, v]) => { if (v) params.set(k, v) })
  params.set('take', String(pageSize))
  params.set('skip', String(page * pageSize))
  return useQuery({
    queryKey: ['reports', 'dashboard', filters, page, pageSize],
    queryFn: () => api<{ items: Report[]; total: number }>(`/reports/dashboard?${params.toString()}`)
  })
}

export function useReportsHeatmap() {
  return useQuery({
    queryKey: ['reports', 'heatmap'],
    queryFn: () => api<[number, number, number][]>('/reports/heatmap')
  })
}

export function useAssignReport() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, workerId, departmentId }: { id: string; workerId: string; departmentId: string }) =>
      api(`/reports/${id}/assign`, { method: 'PATCH', body: JSON.stringify({ workerId, departmentId }) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['reports', 'dashboard'] }) }
  })
}

export function useOverrideReportStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status, severity, note }: { id: string; status: string; severity?: string; note?: string }) =>
      api(`/reports/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status, severity, note }) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['reports', 'dashboard'] }) }
  })
}
