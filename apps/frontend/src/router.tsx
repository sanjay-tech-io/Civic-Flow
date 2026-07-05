import { Navigate, Route, Routes } from 'react-router-dom'
import LocaleLayout from '@/layouts/LocaleLayout'
import Landing from '@/pages/Landing'
import Login from '@/pages/Login'
import Register from '@/pages/Register'
import Report from '@/pages/Report'
import DashboardAdmin from '@/pages/DashboardAdmin'
import DashboardMunicipal from '@/pages/DashboardMunicipal'
import DashboardWorker from '@/pages/DashboardWorker'
import DashboardCitizen from '@/pages/DashboardCitizen'
import CitizenReportDetail from '@/pages/CitizenReportDetail'
import NotFound from '@/pages/NotFound'
import { DEFAULT_LOCALE } from '@/i18n'

// Replaces middleware.ts + app/[locale]/**. No auth-guard here (none existed in the Next
// version either, confirmed during the Phase 7 audit) and no separate auth layout (login/
// register share LocaleLayout's shell exactly as they did before).
export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to={`/${DEFAULT_LOCALE}`} replace />} />
      <Route path="/:locale" element={<LocaleLayout />}>
        <Route index element={<Landing />} />
        <Route path="report" element={<Report />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="dashboard/admin" element={<DashboardAdmin />} />
        <Route path="dashboard/municipal" element={<DashboardMunicipal />} />
        <Route path="dashboard/worker" element={<DashboardWorker />} />
        <Route path="dashboard/citizen" element={<DashboardCitizen />} />
        <Route path="dashboard/citizen/reports/:id" element={<CitizenReportDetail />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
