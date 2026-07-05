'use client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

export type Department = { id: string; name: string; description: string | null; priorityLevel: number; createdAt: string; workers?: { id: string; name: string }[] }
export type DepartmentMetrics = { id: string; name: string; reports: number; completionRate: number }

export function useDepartments() {
  return useQuery({ queryKey: ['departments'], queryFn: () => api<Department[]>('/admin/departments') })
}

export function useDepartmentAnalytics() {
  return useQuery({ queryKey: ['analytics', 'department'], queryFn: () => api<DepartmentMetrics[]>('/analytics/department') })
}

export function useCreateDepartment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { name: string; description?: string; priorityLevel?: number }) =>
      api<Department>('/admin/departments', { method: 'POST', body: JSON.stringify(input) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['departments'] }) }
  })
}

export function useUpdateDepartment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...input }: { id: string; name?: string; description?: string; priorityLevel?: number }) =>
      api<Department>(`/admin/departments/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['departments'] }) }
  })
}
