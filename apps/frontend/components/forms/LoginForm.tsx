'use client'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { useTranslations } from 'next-intl'
import { Link, useRouter } from '@/i18n/routing'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { useLogin } from '@/lib/queries/useLogin'

const DASHBOARD_PATH_BY_ROLE: Record<string, string> = {
  CITIZEN: '/dashboard/citizen',
  WORKER: '/dashboard/worker',
  MUNICIPAL_OFFICER: '/dashboard/municipal',
  ADMIN: '/dashboard/admin',
  SUPER_ADMIN: '/dashboard/admin'
}

function loginSchema(t: (key: string) => string) {
  return z.object({
    email: z.string().email(t('emailInvalid')),
    password: z.string().min(1, t('passwordRequired'))
  })
}

export default function LoginForm() {
  const t = useTranslations('Auth')
  const router = useRouter()
  const login = useLogin()
  const form = useForm<z.infer<ReturnType<typeof loginSchema>>>({
    resolver: zodResolver(loginSchema(t)),
    defaultValues: { email: '', password: '' }
  })

  async function onSubmit(values: z.infer<ReturnType<typeof loginSchema>>) {
    try {
      const data = await login.mutateAsync(values)
      router.push(DASHBOARD_PATH_BY_ROLE[data.user.role] || '/dashboard/citizen')
    } catch {
      form.setError('root', { message: t('invalidCredentials') })
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="card mx-auto grid max-w-md gap-4 p-6">
        <h1 className="font-heading text-2xl font-black">{t('loginTitle')}</h1>
        <FormField control={form.control} name="email" render={({ field }) => (
          <FormItem>
            <FormLabel>{t('email')}</FormLabel>
            <FormControl><Input type="email" autoComplete="email" {...field} /></FormControl>
            <FormMessage />
          </FormItem>
        )} />
        <FormField control={form.control} name="password" render={({ field }) => (
          <FormItem>
            <FormLabel>{t('password')}</FormLabel>
            <FormControl><Input type="password" autoComplete="current-password" {...field} /></FormControl>
            <FormMessage />
          </FormItem>
        )} />
        {form.formState.errors.root && <p className="text-civic-critical" role="alert">{form.formState.errors.root.message}</p>}
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? t('signingIn') : t('signIn')}
        </Button>
        <p className="text-center text-sm text-slate-400">
          {t('noAccount')} <Link href="/register" className="text-civic-primary underline">{t('registerLink')}</Link>
        </p>
      </form>
    </Form>
  )
}
