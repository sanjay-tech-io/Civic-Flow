'use client'
import { Fragment, useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { api } from '@/lib/api'
import AnalyticsDashboard from '@/components/charts/AnalyticsDashboard'
import BeforeAfterViewer from '@/components/shared/BeforeAfterViewer'
import { useSocket } from '@/hooks/useSocket'
const IssueMap = dynamic(() => import('@/components/maps/IssueMap'), { ssr: false })
const HeatMap = dynamic(() => import('@/components/maps/HeatMap'), { ssr: false })

export default function Page() {
  const [tab, setTab] = useState('Overview')
  const [summary, setSummary] = useState<any>({})
  const [reports, setReports] = useState<any[]>([])
  const [heat, setHeat] = useState<any[]>([])
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const socket = useSocket(undefined, true)

  const load = () => {
    api<any>('/analytics/dashboard').then(setSummary).catch(() => {})
    api<any[]>('/reports/dashboard').then(setReports).catch(() => {})
    api<any[]>('/reports/heatmap').then(setHeat).catch(() => {})
  }
  useEffect(() => {
    load()
    ;['report:created', 'task:assigned', 'task:completed', 'dashboard:refresh'].forEach(e => socket.on(e, load))
    return () => { socket.off() }
  }, [])

  return (
    <div className="grid gap-5">
      <h1 className="font-heading text-3xl font-black">Municipal Command Center</h1>
      <div className="flex flex-wrap gap-2">
        {['Overview', 'Reports', 'Workers', 'Analytics', 'Map'].map(t => (
          <button className={`btn ${tab === t ? 'btn-primary' : 'border border-slate-700'}`} onClick={() => setTab(t)} key={t}>{t}</button>
        ))}
      </div>
      {tab === 'Overview' && (
        <div className="grid gap-4 md:grid-cols-4">
          {Object.entries(summary.kpis || {}).map(([k, v]) => <div className="card p-5" key={k}><b>{k}</b><p className="text-3xl font-black">{String(v)}</p></div>)}
        </div>
      )}
      {tab === 'Reports' && (
        <div className="card overflow-x-auto p-4">
          <table className="w-full text-left">
            <tbody>
              {reports.map(r => (
                <Fragment key={r.id}>
                  <tr className="border-b border-slate-800">
                    <td>{r.title}</td>
                    <td>{r.severity}</td>
                    <td>{r.status}</td>
                    <td>
                      {r.task && (
                        <button className="btn border border-slate-700" onClick={() => setExpandedId(expandedId === r.id ? null : r.id)}>
                          {expandedId === r.id ? 'Hide' : 'View'} evidence
                        </button>
                      )}
                    </td>
                  </tr>
                  {expandedId === r.id && r.task && (
                    <tr className="border-b border-slate-800">
                      <td colSpan={4} className="py-3">
                        <BeforeAfterViewer beforeUrl={r.task.beforeImageUrl} afterUrl={r.task.afterImageUrl} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {tab === 'Analytics' && <AnalyticsDashboard summary={summary} />}
      {tab === 'Map' && (
        <div className="grid gap-4">
          <IssueMap reports={reports} />
          <HeatMap points={heat} />
        </div>
      )}
    </div>
  )
}
