'use client'
import { useMutation } from '@tanstack/react-query'
import { api } from '@/lib/api'

export function useRegister() {
  return useMutation({
    mutationFn: (input: { name: string; email: string; password: string; phone?: string }) =>
      api('/auth/register', { method: 'POST', body: JSON.stringify(input) })
  })
}
