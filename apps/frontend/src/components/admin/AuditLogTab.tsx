'use client'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuditLogs } from '@/lib/queries/useAdmin'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'

const PAGE_SIZE = 25

export default function AuditLogTab() {
  const { t } = useTranslation('AdminDashboard')
  const { t: tc } = useTranslation('Common')
  const [page, setPage] = useState(0)
  const { data, isLoading } = useAuditLogs(page, PAGE_SIZE)
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1

  return (
    <div className="grid gap-4">
      <h2 className="font-heading text-xl font-bold">{t('auditLogTitle')}</h2>
      {isLoading && <Skeleton className="h-64 w-full" />}
      {!isLoading && (data?.items.length ?? 0) === 0 && <p className="py-8 text-center text-slate-500">{t('noAuditLogs')}</p>}
      {!isLoading && (data?.items.length ?? 0) > 0 && (
        <div className="card overflow-x-auto p-2">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('colTimestamp')}</TableHead>
                <TableHead>{t('colActor')}</TableHead>
                <TableHead>{t('colAction')}</TableHead>
                <TableHead>{t('colEntity')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data!.items.map(log => (
                <TableRow key={log.id}>
                  <TableCell>{new Date(log.timestamp).toLocaleString()}</TableCell>
                  <TableCell>{log.user?.name || '—'}</TableCell>
                  <TableCell>{log.action}</TableCell>
                  <TableCell>{log.entityType} · {log.entityId.slice(0, 8)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {data && (
        <div className="flex items-center justify-between">
          <span className="text-sm text-slate-500">{page + 1} / {totalPages}</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(p => p - 1)}>{tc('prev')}</Button>
            <Button variant="outline" size="sm" disabled={page + 1 >= totalPages} onClick={() => setPage(p => p + 1)}>{tc('next')}</Button>
          </div>
        </div>
      )}
    </div>
  )
}
