'use client'
import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { currentUser } from '@/lib/auth'
import TrustScoreChart from '@/components/charts/TrustScoreChart'
import { useSocket } from '@/hooks/useSocket'

export default function Page() {
  const user = currentUser()
  const [reports, setReports] = useState<any[]>([])
  const [stats, setStats] = useState<{ reportCount: number; genuineRate: number; user?: { trustScore: number; rewardPoints: number } }>({ reportCount: 0, genuineRate: 0 })
  const socket = useSocket(user?.id)

  function loadStats() { if (user?.id) api<any>(`/analytics/citizen/${user.id}`).then(setStats).catch(() => {}) }
  useEffect(() => {
    api<any[]>('/reports/citizen/my').then(setReports).catch(() => {})
    loadStats()
    const refresh = () => { api<any[]>('/reports/citizen/my').then(setReports); loadStats() }
    socket.on('report:verified', refresh)
    socket.on('report:rejected', refresh)
    socket.on('task:completed', refresh)
    return () => { socket.off('report:verified', refresh); socket.off('report:rejected', refresh); socket.off('task:completed', refresh) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const trustScore = stats.user?.trustScore ?? user?.trustScore ?? 0
  const rewardPoints = stats.user?.rewardPoints ?? user?.rewardPoints ?? 0
  const badge = trustScore > 150 ? 'Gold' : trustScore > 50 ? 'Silver' : 'Bronze'

  return (
    <div className="grid gap-5">
      <header className="card p-5">
        <h1 className="font-heading text-3xl font-black">Hello, {user?.name || 'Citizen'}</h1>
        <p>{badge} trust badge - {rewardPoints} reward points - {stats.reportCount} report{stats.reportCount === 1 ? '' : 's'} submitted</p>
      </header>
      <div className="card p-4">
        <TrustScoreChart reportCount={stats.reportCount} genuineRate={stats.genuineRate} rewardPoints={rewardPoints} trustScore={trustScore} />
      </div>
      <div className="card overflow-x-auto p-4">
        <table className="w-full text-left">
          <thead><tr><th>Issue</th><th>Category</th><th>Severity</th><th>Status</th><th>Date</th></tr></thead>
          <tbody>
            {reports.map(r => (
              <tr key={r.id} className="border-t border-slate-800">
                <td>{r.title}</td><td>{r.issueCategory}</td><td>{r.severity}</td><td>{r.status}</td><td>{new Date(r.createdAt).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
