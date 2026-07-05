import { AlertTriangle, ArrowDown, ArrowUp, Minus, Siren } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'

const SEVERITY_CONFIG: Record<string, { icon: typeof Minus; className: string }> = {
  LOW: { icon: ArrowDown, className: 'bg-civic-success text-black' },
  MEDIUM: { icon: Minus, className: 'bg-civic-warning text-black' },
  HIGH: { icon: ArrowUp, className: 'bg-orange-500 text-black' },
  CRITICAL: { icon: AlertTriangle, className: 'bg-civic-critical text-white' },
  EMERGENCY: { icon: Siren, className: 'bg-civic-emergency text-white' }
}

export default function SeverityBadge({ severity }: { severity: string }) {
  const { t } = useTranslation('Status')
  const config = SEVERITY_CONFIG[severity] || SEVERITY_CONFIG.LOW
  const Icon = config.icon
  return (
    <Badge className={`gap-1 ${config.className}`}>
      <Icon size={12} aria-hidden="true" />{t(severity)}
    </Badge>
  )
}
