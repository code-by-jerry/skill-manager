import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon
  title: string
  description: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col items-center px-6 py-10 text-center', className)}>
      <span className="grid size-11 place-items-center rounded-2xl bg-soft text-muted">
        <Icon className="size-5" strokeWidth={1.8} aria-hidden="true" />
      </span>
      <p className="mt-3 text-[13.5px] font-medium text-ink">{title}</p>
      <p className="mt-1 max-w-[30ch] text-[12.5px] leading-relaxed text-muted">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}
