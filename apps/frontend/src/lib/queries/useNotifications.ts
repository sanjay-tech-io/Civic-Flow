'use client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { currentUser } from '@/lib/auth'

export type Notification = { id: string; title: string; message: string; type: string; isRead: boolean; createdAt: string }

export function useNotifications() {
  const user = currentUser()
  return useQuery({
    queryKey: ['notifications'],
    queryFn: () => api<Notification[]>('/notifications/my'),
    enabled: !!user
  })
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api<Notification>(`/notifications/${id}/read`, { method: 'PATCH' }),
    onSuccess: (_data, id) => {
      queryClient.setQueryData<Notification[]>(['notifications'], old => old?.map(n => n.id === id ? { ...n, isRead: true } : n))
    }
  })
}
