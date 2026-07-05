import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { useTranslation } from 'react-i18next'
import LocaleLink from '@/components/LocaleLink'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { useRegister } from '@/lib/queries/useRegister'

function registerSchema(t: (key: string) => string) {
  return z.object({
    name: z.string().min(2, t('nameTooShort')),
    email: z.string().email(t('emailInvalid')),
    password: z.string().min(8, t('passwordTooShort')),
    phone: z.string().optional()
  })
}

function passwordStrength(password: string): { label: string; score: number } | null {
  if (!password) return null
  let score = 0
  if (password.length >= 8) score++
  if (password.length >= 12) score++
  if (/[A-Z]/.test(password)) score++
  if (/[0-9]/.test(password)) score++
  if (/[^A-Za-z0-9]/.test(password)) score++
  if (score <= 2) return { label: 'weak', score }
  if (score <= 3) return { label: 'fair', score }
  return { label: 'strong', score }
}

export default function Register() {
  const { t } = useTranslation('Auth')
  const register = useRegister()
  const form = useForm<z.infer<ReturnType<typeof registerSchema>>>({
    resolver: zodResolver(registerSchema(t)),
    defaultValues: { name: '', email: '', password: '', phone: '' }
  })
  const password = form.watch('password')
  const strength = passwordStrength(password)
  const strengthLabel = strength && (strength.label === 'weak' ? t('passwordStrengthWeak') : strength.label === 'fair' ? t('passwordStrengthFair') : t('passwordStrengthStrong'))
  const strengthColor = strength?.label === 'weak' ? 'bg-civic-critical' : strength?.label === 'fair' ? 'bg-civic-warning' : 'bg-civic-success'

  async function onSubmit(values: z.infer<ReturnType<typeof registerSchema>>) {
    try {
      await register.mutateAsync(values)
    } catch (e: any) {
      form.setError('root', { message: e.message || t('invalidCredentials') })
    }
  }

  if (register.isSuccess) {
    return (
      <div className="card mx-auto grid max-w-md gap-4 p-6 text-center">
        <h1 className="font-heading text-2xl font-black">{t('registerTitle')}</h1>
        <p role="status">{t('registerSuccess')}</p>
        <LocaleLink to="/login" className="btn btn-primary mx-auto">{t('loginLink')}</LocaleLink>
      </div>
    )
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="card mx-auto grid max-w-md gap-4 p-6">
        <h1 className="font-heading text-2xl font-black">{t('registerTitle')}</h1>
        <FormField control={form.control} name="name" render={({ field }) => (
          <FormItem>
            <FormLabel>{t('name')}</FormLabel>
            <FormControl><Input autoComplete="name" {...field} /></FormControl>
            <FormMessage />
          </FormItem>
        )} />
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
            <FormControl><Input type="password" autoComplete="new-password" {...field} /></FormControl>
            {strength && (
              <div className="flex items-center gap-2" aria-live="polite">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                  <div className={`h-full ${strengthColor}`} style={{ width: `${(strength.score / 5) * 100}%` }} />
                </div>
                <span className="text-xs text-slate-500">{strengthLabel}</span>
              </div>
            )}
            <FormMessage />
          </FormItem>
        )} />
        <FormField control={form.control} name="phone" render={({ field }) => (
          <FormItem>
            <FormLabel>{t('phone')}</FormLabel>
            <FormControl><Input type="tel" autoComplete="tel" {...field} /></FormControl>
            <FormMessage />
          </FormItem>
        )} />
        {form.formState.errors.root && <p className="text-civic-critical" role="alert">{form.formState.errors.root.message}</p>}
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? t('creatingAccount') : t('createAccount')}
        </Button>
        <p className="text-center text-sm text-slate-500">
          {t('hasAccount')} <LocaleLink to="/login" className="text-civic-accent underline">{t('loginLink')}</LocaleLink>
        </p>
      </form>
    </Form>
  )
}
