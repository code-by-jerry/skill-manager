import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { Card } from '../ui/card'

export function MoneyStat({
  label,
  value,
  note,
  tone = 'neutral',
  action,
}: {
  label: string
  value: string
  note?: string
  tone?: 'neutral' | 'success' | 'danger' | 'accent'
  action?: ReactNode
}) {
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-medium text-muted">{label}</p>
        {action}
      </div>
      <p
        className={cn(
          'mt-1.5 text-[22px] font-semibold leading-none tracking-[-0.03em] tabular-nums',
          tone === 'success' && 'text-success',
          tone === 'danger' && 'text-danger',
          tone === 'accent' && 'text-accent-ink',
        )}
      >
        {value}
      </p>
      {note ? <p className="mt-1.5 text-[10.5px] text-muted">{note}</p> : null}
    </Card>
  )
}
