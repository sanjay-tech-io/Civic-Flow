'use client'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'

export type CitizenAnalytics = { reportCount: number; genuineRate: number; user: { trustScore: number; rewardPoints: number; name: string } }

export function useCitizenAnalytics(userId?: string) {
  return useQuery({
    queryKey: ['analytics', 'citizen', userId],
    queryFn: () => api<CitizenAnalytics>(`/analytics/citizen/${userId}`),
    enabled: !!userId,
    refetchOnWindowFocus: false
  })
}
