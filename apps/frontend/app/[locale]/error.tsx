'use client'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations('Common')
  return (
    <div className="card mx-auto grid max-w-md gap-4 p-6 text-center" role="alert">
      <h1 className="font-heading text-2xl font-black">{t('error')}</h1>
      <Button onClick={reset}>{t('retry')}</Button>
    </div>
  )
}
