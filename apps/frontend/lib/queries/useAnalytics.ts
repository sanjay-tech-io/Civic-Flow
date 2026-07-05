'use client'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'

export type DashboardAnalytics = {
  kpis: { total: number; inProgress: number; completedToday: number; critical: number }
  byCategory: { issueCategory: string; _count: number }[]
  byDepartment: { departmentId: string; status: string; _count: number }[]
}

export function useDashboardAnalytics() {
  return useQuery({ queryKey: ['analytics', 'dashboard'], queryFn: () => api<DashboardAnalytics>('/analytics/dashboard') })
}

export type TrendPoint = { date: string; value: number }
export function useAnalyticsTrends() {
  return useQuery({ queryKey: ['analytics', 'trends'], queryFn: () => api<{ resolutionRate: TrendPoint[]; duplicateRate: TrendPoint[] }>('/analytics/trends') })
}

export function usePublicStats() {
  return useQuery({ queryKey: ['analytics', 'public'], queryFn: () => api<{ totalResolved: number; inProgress: number; avgResolutionHours: number }>('/analytics/public') })
}
