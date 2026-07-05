'use client'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useAdminUsers, useSystemHealth, useUpdateUser } from '@/lib/queries/useAdmin'
import { useDepartments } from '@/lib/queries/useDepartments'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'

const ROLES = ['CITIZEN', 'MUNICIPAL_OFFICER', 'WORKER', 'ADMIN', 'SUPER_ADMIN']

export default function UsersTab() {
  const { t } = useTranslation('AdminDashboard')
  const { t: tc } = useTranslation('Common')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('')
  const { data: users = [], isLoading } = useAdminUsers({ email: email || undefined, role: role || undefined })
  const { data: departments = [] } = useDepartments()
  const { data: health } = useSystemHealth()
  const updateUser = useUpdateUser()

  async function update(id: string, patch: { role?: string; departmentId?: string | null; isActive?: boolean }) {
    try {
      await updateUser.mutateAsync({ id, ...patch })
    } catch (e: any) {
      toast.error(e.message)
    }
  }

  return (
    <div className="grid gap-4">
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">{t('systemHealthTitle')}</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap gap-4 text-sm">
          {health ? (
            <>
              <span>Fastify: {health.fastify}</span>
              <span>DB: {health.db ? 'OK' : 'DOWN'}</span>
              <span>AI: {health.aiService}</span>
            </>
          ) : <Skeleton className="h-5 w-64" />}
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2">
        <Input placeholder={t('usersSearchPlaceholder')} value={email} onChange={e => setEmail(e.target.value)} className="w-64" aria-label={t('usersSearchPlaceholder')} />
        <Select value={role || 'ALL'} onValueChange={v => setRole(v === 'ALL' ? '' : v)}>
          <SelectTrigger className="w-48" aria-label={t('colRole')}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">{tc('all')}</SelectItem>
            {ROLES.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {isLoading && <Skeleton className="h-64 w-full" />}
      {!isLoading && (
        <div className="card overflow-x-auto p-2">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('colName')}</TableHead>
                <TableHead>{t('colEmail')}</TableHead>
                <TableHead>{t('colRole')}</TableHead>
                <TableHead>{t('colDepartment')}</TableHead>
                <TableHead>{t('colActive')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map(u => (
                <TableRow key={u.id}>
                  <TableCell>{u.name}</TableCell>
                  <TableCell>{u.email}</TableCell>
                  <TableCell>
                    <Select value={u.role} onValueChange={v => update(u.id, { role: v })}>
                      <SelectTrigger className="w-44" aria-label={`${t('colRole')}: ${u.name}`}><SelectValue /></SelectTrigger>
                      <SelectContent>{ROLES.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Select value={u.departmentId || 'NONE'} onValueChange={v => update(u.id, { departmentId: v === 'NONE' ? null : v })}>
                      <SelectTrigger className="w-44" aria-label={`${t('colDepartment')}: ${u.name}`}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="NONE">{t('noDepartment')}</SelectItem>
                        {departments.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Switch checked={u.isActive} onCheckedChange={v => update(u.id, { isActive: v })} aria-label={`${u.isActive ? t('activeLabel') : t('inactiveLabel')}: ${u.name}`} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
