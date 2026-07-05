'use client'
import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Plus } from 'lucide-react'
import { useCreateDepartment, useDepartmentAnalytics, useDepartments, useUpdateDepartment, type Department } from '@/lib/queries/useDepartments'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Skeleton } from '@/components/ui/skeleton'

const departmentSchema = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
  priorityLevel: z.coerce.number().int().min(1).max(5).optional()
})

export default function DepartmentsTab() {
  const { t } = useTranslation('AdminDashboard')
  const { t: tc } = useTranslation('Common')
  const { data: departments = [], isLoading } = useDepartments()
  const { data: metrics = [] } = useDepartmentAnalytics()
  const [editing, setEditing] = useState<Department | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <h2 className="font-heading text-xl font-bold">{t('departmentsTitle')}</h2>
        <Dialog open={dialogOpen} onOpenChange={o => { setDialogOpen(o); if (!o) setEditing(null) }}>
          <DialogTrigger asChild>
            <Button onClick={() => setEditing(null)}><Plus size={16} aria-hidden="true" className="mr-2" />{t('createDepartment')}</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>{editing ? t('editDepartment') : t('createDepartment')}</DialogTitle></DialogHeader>
            <DepartmentForm department={editing} onDone={() => setDialogOpen(false)} />
          </DialogContent>
        </Dialog>
      </div>

      {isLoading && <Skeleton className="h-48 w-full" />}
      {!isLoading && (
        <ul className="grid gap-3 md:grid-cols-2">
          {departments.map(d => {
            const m = metrics.find(x => x.id === d.id)
            return (
              <li key={d.id} className="card grid gap-2 p-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-heading font-bold">{d.name}</h3>
                  <Button variant="outline" size="sm" onClick={() => { setEditing(d); setDialogOpen(true) }}>{tc('edit')}</Button>
                </div>
                {d.description && <p className="text-sm text-slate-500">{d.description}</p>}
                {m && <p className="text-sm text-slate-600">{m.reports} {t('deptMetricsReports')} · {Math.round(m.completionRate * 100)}% {t('deptMetricsCompletion')}</p>}
                <div>
                  <p className="text-xs font-bold uppercase text-slate-500">{t('deptWorkersTitle')}</p>
                  {d.workers && d.workers.length > 0
                    ? <p className="text-sm text-slate-600">{d.workers.map(w => w.name).join(', ')}</p>
                    : <p className="text-sm text-slate-500">{t('deptNoWorkers')}</p>}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function DepartmentForm({ department, onDone }: { department: Department | null; onDone: () => void }) {
  const { t } = useTranslation('AdminDashboard')
  const { t: tc } = useTranslation('Common')
  const createDepartment = useCreateDepartment()
  const updateDepartment = useUpdateDepartment()
  const form = useForm<z.infer<typeof departmentSchema>>({
    resolver: zodResolver(departmentSchema),
    values: department ? { name: department.name, description: department.description || '', priorityLevel: department.priorityLevel } : { name: '', description: '', priorityLevel: 1 }
  })

  async function onSubmit(values: z.infer<typeof departmentSchema>) {
    try {
      if (department) await updateDepartment.mutateAsync({ id: department.id, ...values })
      else await createDepartment.mutateAsync(values)
      onDone()
    } catch (e: any) {
      toast.error(e.message)
    }
  }

  const pending = createDepartment.isPending || updateDepartment.isPending

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-3">
        <FormField control={form.control} name="name" render={({ field }) => (
          <FormItem><FormLabel>{t('deptName')}</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
        )} />
        <FormField control={form.control} name="description" render={({ field }) => (
          <FormItem><FormLabel>{t('deptDescription')}</FormLabel><FormControl><Textarea {...field} /></FormControl><FormMessage /></FormItem>
        )} />
        <FormField control={form.control} name="priorityLevel" render={({ field }) => (
          <FormItem><FormLabel>{t('deptPriority')}</FormLabel><FormControl><Input type="number" min={1} max={5} {...field} /></FormControl><FormMessage /></FormItem>
        )} />
        <Button type="submit" disabled={pending}>{tc('save')}</Button>
      </form>
    </Form>
  )
}
