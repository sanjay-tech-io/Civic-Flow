'use client'
import AnimatedNumber from './AnimatedNumber'

type PublicStats = { totalResolved: number; inProgress: number; avgResolutionHours: number } | null

export default function LandingStats({ stats }: { stats: PublicStats }) {
  if (!stats) return null
  return (
    <p className="mt-3 text-slate-500">
      <AnimatedNumber value={stats.totalResolved} /> reports resolved · <AnimatedNumber value={stats.inProgress} /> in progress · avg <AnimatedNumber value={stats.avgResolutionHours} decimals={1} suffix="h" /> to resolve
    </p>
  )
}
