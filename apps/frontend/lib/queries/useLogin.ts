'use client'
import { useMutation } from '@tanstack/react-query'
import { login } from '@/lib/auth'

export function useLogin() {
  return useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) => login(email, password)
  })
}
