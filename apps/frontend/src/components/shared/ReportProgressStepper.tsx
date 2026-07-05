'use client'
import { motion, useReducedMotion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { Check, Copy, X } from 'lucide-react'

const STEP_KEYS = ['report', 'verify', 'assign', 'fix', 'validate'] as const

type ReportStatus = 'PENDING' | 'VERIFIED' | 'IN_PROGRESS' | 'COMPLETED' | 'REJECTED' | 'DUPLICATE'

// Maps the 6 real backend statuses onto an index into the 5 marketing steps, plus a terminal
// "outcome" for the two statuses that don't progress linearly (REJECTED fails at AI Verify,
// DUPLICATE resolves by merging into an existing report instead of being fixed independently).
function stepState(status: ReportStatus | undefined) {
  switch (status) {
    case 'PENDING': return { doneCount: 1, activeIndex: 1, outcome: null }
    case 'VERIFIED': return { doneCount: 2, activeIndex: 2, outcome: null }
    case 'IN_PROGRESS': return { doneCount: 3, activeIndex: 3, outcome: null }
    case 'COMPLETED': return { doneCount: 5, activeIndex: -1, outcome: null }
    case 'REJECTED': return { doneCount: 1, activeIndex: -1, outcome: 'failed' as const }
    case 'DUPLICATE': return { doneCount: 1, activeIndex: -1, outcome: 'merged' as const }
    default: return { doneCount: -1, activeIndex: -1, outcome: null }
  }
}

export default function ReportProgressStepper({ status }: { status?: ReportStatus }) {
  const { t } = useTranslation('Landing')
  const reduceMotion = useReducedMotion()
  const { doneCount, activeIndex, outcome } = stepState(status)
  const live = status !== undefined
  const fillPercent = doneCount <= 0 ? 0 : (doneCount / STEP_KEYS.length) * 100

  return (
    <div>
      <div className="relative mb-3 h-1 rounded-full bg-slate-200">
        <motion.div
          className="absolute inset-y-0 left-0 rounded-full bg-civic-accent"
          initial={false}
          animate={{ width: `${fillPercent}%` }}
          transition={reduceMotion ? { duration: 0 } : { duration: 0.6, ease: 'easeOut' }}
        />
      </div>
      <div className={`grid grid-cols-5 gap-2 text-sm ${live ? '' : 'text-slate-600'}`}>
        {STEP_KEYS.map((key, i) => {
          const isDone = i < doneCount
          const isActive = i === activeIndex
          const isFailedHere = outcome === 'failed' && i === 1
          const isMergedHere = outcome === 'merged' && i === 1
          const isUnreachable = outcome !== null && i > 1

          let stateClasses = 'border-slate-200 bg-slate-50 text-slate-500'
          if (isDone && !isFailedHere && !isMergedHere) stateClasses = 'border-civic-accent/50 bg-civic-accent/10 text-slate-800'
          if (isActive) stateClasses = 'border-civic-accent bg-civic-accent/15 text-civic-accent'
          if (isFailedHere) stateClasses = 'border-civic-critical bg-civic-critical/10 text-civic-critical'
          if (isMergedHere) stateClasses = 'border-civic-emergency bg-civic-emergency/10 text-civic-emergency'
          if (isUnreachable) stateClasses = 'border-slate-200 bg-slate-50 text-slate-400'

          return (
            <motion.div
              key={key}
              className={`flex items-center gap-1.5 rounded-md border p-3 ${stateClasses}`}
              animate={isActive && !reduceMotion ? { scale: [1, 1.03, 1] } : {}}
              transition={isActive && !reduceMotion ? { duration: 1.6, repeat: Infinity, ease: 'easeInOut' } : {}}
            >
              {isFailedHere && <X size={14} aria-hidden="true" />}
              {isMergedHere && <Copy size={14} aria-hidden="true" />}
              {isDone && !isFailedHere && !isMergedHere && <Check size={14} aria-hidden="true" />}
              <span>{i + 1}. {t(`steps.${key}`)}</span>
            </motion.div>
          )
        })}
      </div>
      {outcome === 'failed' && <p className="mt-2 text-sm text-civic-critical">{t('stepFailed')}</p>}
      {outcome === 'merged' && <p className="mt-2 text-sm text-civic-emergency">{t('stepMerged')}</p>}
    </div>
  )
}
