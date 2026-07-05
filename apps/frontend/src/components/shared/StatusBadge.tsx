import { BadgeCheck, CheckCircle2, Clock, Copy, Wrench, XCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'

// Every status pairs an icon + text with color, never color alone (colorblind-safe per the
// accessibility requirement) - the color classes come from tailwind.config.ts's civic tokens.
const STATUS_CONFIG: Record<string, { icon: typeof Clock; className: string }> = {
  PENDING: { icon: Clock, className: 'bg-slate-200 text-slate-700' },
  VERIFIED: { icon: BadgeCheck, className: 'bg-civic-primary text-black' },
  IN_PROGRESS: { icon: Wrench, className: 'bg-civic-warning text-black' },
  COMPLETED: { icon: CheckCircle2, className: 'bg-civic-success text-black' },
  REJECTED: { icon: XCircle, className: 'bg-civic-critical text-white' },
  DUPLICATE: { icon: Copy, className: 'bg-civic-emergency text-white' }
}

export default function StatusBadge({ status }: { status: string }) {
  const { t } = useTranslation('Status')
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.PENDING
  const Icon = config.icon
  return (
    <Badge className={`gap-1 ${config.className}`}>
      <Icon size={12} aria-hidden="true" />{t(status)}
    </Badge>
  )
}
