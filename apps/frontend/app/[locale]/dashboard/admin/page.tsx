'use client'
import { useTranslations } from 'next-intl'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import UsersTab from '@/components/admin/UsersTab'
import DepartmentsTab from '@/components/admin/DepartmentsTab'
import AnalyticsTab from '@/components/admin/AnalyticsTab'
import AuditLogTab from '@/components/admin/AuditLogTab'

export default function Page() {
  const t = useTranslations('AdminDashboard')
  return (
    <div className="grid gap-5">
      <h1 className="font-heading text-3xl font-black">{t('title')}</h1>
      <Tabs defaultValue="users">
        <TabsList>
          <TabsTrigger value="users">{t('tabUsers')}</TabsTrigger>
          <TabsTrigger value="departments">{t('tabDepartments')}</TabsTrigger>
          <TabsTrigger value="analytics">{t('tabAnalytics')}</TabsTrigger>
          <TabsTrigger value="audit">{t('tabAuditLog')}</TabsTrigger>
        </TabsList>
        <TabsContent value="users"><UsersTab /></TabsContent>
        <TabsContent value="departments"><DepartmentsTab /></TabsContent>
        <TabsContent value="analytics"><AnalyticsTab /></TabsContent>
        <TabsContent value="audit"><AuditLogTab /></TabsContent>
      </Tabs>
    </div>
  )
}
