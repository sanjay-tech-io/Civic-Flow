'use client'
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
// Shows the real metrics that compose a citizen's trust score (reportCount, genuine-report
// rate, reward points, trust score itself) - a prior version plotted a hardcoded fake
// week-over-week trend line, but there's no time-series trust-score history in the schema
// to show truthfully, so this shows the real current breakdown instead.
export default function TrustScoreChart({ reportCount = 0, genuineRate = 0, rewardPoints = 0, trustScore = 0 }: { reportCount?: number; genuineRate?: number; rewardPoints?: number; trustScore?: number }) {
  const data = [
    { metric: 'Reports', value: reportCount },
    { metric: 'Genuine %', value: Math.round(genuineRate * 100) },
    { metric: 'Reward pts', value: rewardPoints },
    { metric: 'Trust score', value: Math.round(trustScore) }
  ]
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data}>
        <XAxis dataKey="metric" />
        <YAxis />
        <Tooltip />
        <Bar dataKey="value" fill="#0EA5E9" />
      </BarChart>
    </ResponsiveContainer>
  )
}
