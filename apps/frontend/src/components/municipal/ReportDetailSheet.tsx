'use client'
import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import StatusBadge from '@/components/shared/StatusBadge'
import SeverityBadge from '@/components/shared/SeverityBadge'
import BeforeAfterViewer from '@/components/shared/BeforeAfterViewer'
import { useAssignReport, useOverrideReportStatus } from '@/lib/queries/useReports'
import type { Report } from '@/lib/queries/useMyReports'
import type { WorkerStat } from '@/lib/queries/useWorkers'
import type { Department } from '@/lib/queries/useDepartments'

const STATUS_OPTIONS = ['PENDING', 'VERIFIED', 'IN_PROGRESS', 'COMPLETED', 'REJECTED', 'DUPLICATE'] as const
const SEVERITY_OPTIONS = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL', 'EMERGENCY'] as const

function overrideSchema(t: (k: string) => string) {
  return z.object({
    status: z.enum(STATUS_OPTIONS),
    severity: z.enum(SEVERITY_OPTIONS),
    note: z.string().min(1, t('overrideNoteRequired'))
  })
}

export default function ReportDetailSheet({ report, onClose, workers, departments }: { report: Report | null; onClose: () => void; workers: WorkerStat[]; departments: Department[] }) {
  const { t } = useTranslation('MunicipalDashboard')
  const { t: tStatus } = useTranslation('Status')
  const override = useOverrideReportStatus()
  const assign = useAssignReport()

  const form = useForm<z.infer<ReturnType<typeof overrideSchema>>>({
    resolver: zodResolver(overrideSchema(t)),
    values: report ? { status: report.status, severity: report.severity, note: '' } : undefined
  })

  async function onOverride(values: z.infer<ReturnType<typeof overrideSchema>>) {
    if (!report) return
    try {
      await override.mutateAsync({ id: report.id, ...values })
      toast.success(t('toastOverrideSuccess'))
      form.setValue('note', '')
    } catch (e: any) {
      toast.error(e.message)
    }
  }

  async function onAssign(workerId: string, departmentId: string) {
    if (!report) return
    try {
      await assign.mutateAsync({ id: report.id, workerId, departmentId })
      toast.success(t('toastAssignSuccess'))
    } catch (e: any) {
      toast.error(e.message)
    }
  }

  return (
    <Sheet open={!!report} onOpenChange={o => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        {report && (
          <div className="grid gap-5">
            <SheetHeader>
              <SheetTitle>{report.title}</SheetTitle>
            </SheetHeader>
            <div className="flex flex-wrap gap-2">
              <SeverityBadge severity={report.severity} />
              <StatusBadge status={report.status} />
            </div>
            <p>{report.description}</p>
            {report.reporterCount > 1 && <p className="text-sm text-slate-500">{t('duplicateClusterInfo', { count: report.reporterCount - 1 })}</p>}

            <div>
              <h3 className="font-heading font-bold">{t('aiBreakdownTitle')}</h3>
              {report.aiVerificationScore != null
                ? <p className="text-sm text-slate-600">{Math.round(report.aiVerificationScore)}% authenticity confidence</p>
                : <p className="text-sm text-slate-500">—</p>}
            </div>

            {report.task && (report.task.beforeImageUrl || report.task.afterImageUrl) && (
              <BeforeAfterViewer beforeUrl={report.task.beforeImageUrl} afterUrl={report.task.afterImageUrl} />
            )}

            <form onSubmit={form.handleSubmit(onOverride)} className="grid gap-3 border-t border-slate-200 pt-4">
              <h3 className="font-heading font-bold">{t('overrideTitle')}</h3>
              <Select value={form.watch('status')} onValueChange={v => form.setValue('status', v as (typeof STATUS_OPTIONS)[number])}>
                <SelectTrigger aria-label={t('overrideStatus')}><SelectValue /></SelectTrigger>
                <SelectContent>{STATUS_OPTIONS.map(s => <SelectItem key={s} value={s}>{tStatus(s)}</SelectItem>)}</SelectContent>
              </Select>
              <Select value={form.watch('severity')} onValueChange={v => form.setValue('severity', v as (typeof SEVERITY_OPTIONS)[number])}>
                <SelectTrigger aria-label={t('overrideSeverity')}><SelectValue /></SelectTrigger>
                <SelectContent>{SEVERITY_OPTIONS.map(s => <SelectItem key={s} value={s}>{tStatus(s)}</SelectItem>)}</SelectContent>
              </Select>
              <Textarea placeholder={t('overrideNote')} aria-label={t('overrideNote')} {...form.register('note')} />
              {form.formState.errors.note && <p className="text-sm text-civic-critical" role="alert">{form.formState.errors.note.message}</p>}
              <Button type="submit" disabled={override.isPending}>{t('overrideSubmit')}</Button>
            </form>

            <div className="grid gap-3 border-t border-slate-200 pt-4">
              <h3 className="font-heading font-bold">{t('assignTitle')}</h3>
              <AssignForm workers={workers} departments={departments} onAssign={onAssign} pending={assign.isPending} t={t} />
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}

function AssignForm({ workers, departments, onAssign, pending, t }: { workers: WorkerStat[]; departments: Department[]; onAssign: (workerId: string, departmentId: string) => void; pending: boolean; t: (k: string) => string }) {
  const [workerId, setWorkerId] = useState('')
  const [departmentId, setDepartmentId] = useState('')
  return (
    <div className="grid gap-3">
      <Select value={workerId} onValueChange={setWorkerId}>
        <SelectTrigger aria-label={t('assignWorker')}><SelectValue placeholder={t('assignWorker')} /></SelectTrigger>
        <SelectContent>{workers.map(w => <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>)}</SelectContent>
      </Select>
      <Select value={departmentId} onValueChange={setDepartmentId}>
        <SelectTrigger aria-label={t('assignDepartment')}><SelectValue placeholder={t('assignDepartment')} /></SelectTrigger>
        <SelectContent>{departments.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent>
      </Select>
      <Button type="button" disabled={!workerId || !departmentId || pending} onClick={() => onAssign(workerId, departmentId)}>{t('assignSubmit')}</Button>
    </div>
  )
}
