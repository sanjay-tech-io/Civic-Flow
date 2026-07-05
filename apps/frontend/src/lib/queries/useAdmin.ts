'use client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

export type AdminUser = {
  id: string
  name: string
  email: string
  phone: string | null
  role: 'CITIZEN' | 'MUNICIPAL_OFFICER' | 'WORKER' | 'ADMIN' | 'SUPER_ADMIN'
  isActive: boolean
  trustScore: number
  rewardPoints: number
  departmentId: string | null
  department: { id: string; name: string } | null
  createdAt: string
}
export type AuditLogEntry = { id: string; action: string; entityType: string; entityId: string; metadata: any; timestamp: string; user: { name: string; email: string } }

export function useAdminUsers(filters: { role?: string; email?: string } = {}) {
  const params = new URLSearchParams()
  Object.entries(filters).forEach(([k, v]) => { if (v) params.set(k, v) })
  return useQuery({ queryKey: ['admin', 'users', filters], queryFn: () => api<AdminUser[]>(`/admin/users?${params.toString()}`) })
}

export function useUpdateUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...input }: { id: string; role?: string; departmentId?: string | null; isActive?: boolean }) =>
      api<AdminUser>(`/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['admin', 'users'] }) }
  })
}

export function useAuditLogs(page: number, pageSize = 25) {
  const params = new URLSearchParams({ take: String(pageSize), skip: String(page * pageSize) })
  return useQuery({ queryKey: ['admin', 'audit-logs', page, pageSize], queryFn: () => api<{ items: AuditLogEntry[]; total: number }>(`/admin/audit-logs?${params.toString()}`) })
}

export function useSystemHealth() {
  return useQuery({ queryKey: ['admin', 'system-health'], queryFn: () => api<{ fastify: string; db: boolean; aiService: string }>('/admin/system-health') })
}
