import { cn } from '../../lib/cn'

type Tone = 'accent' | 'success' | 'warning' | 'danger' | 'info'

const toneStyles: Record<Tone, string> = {
  accent: 'bg-accent',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  info: 'bg-info',
}

export function ProgressBar({
  value,
  label,
  tone = 'accent',
  size = 'md',
  className,
}: {
  value: number
  label: string
  tone?: Tone
  size?: 'sm' | 'md'
  className?: string
}) {
  const clamped = Math.min(100, Math.max(0, Math.round(value)))

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      className={cn(
        'relative w-full overflow-hidden rounded-full bg-soft',
        size === 'sm' ? 'h-1' : 'h-1.5',
        className,
      )}
    >
      <div
        className={cn('h-full rounded-full transition-[width] duration-700 ease-out', toneStyles[tone])}
        style={{ width: `${clamped}%` }}
      />
    </div>
  )
}
