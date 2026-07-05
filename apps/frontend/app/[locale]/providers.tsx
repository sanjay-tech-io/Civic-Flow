'use client'
import { useState } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl'
import { Toaster } from 'sonner'
import { createQueryClient } from '@/lib/queryClient'

export default function Providers({ locale, messages, children }: { locale: string; messages: AbstractIntlMessages; children: React.ReactNode }) {
  const [queryClient] = useState(createQueryClient)

  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      <QueryClientProvider client={queryClient}>
        {children}
        <Toaster richColors position="top-center" />
      </QueryClientProvider>
    </NextIntlClientProvider>
  )
}
