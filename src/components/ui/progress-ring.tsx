import { cn } from '../../lib/cn'

export function ProgressRing({
  value,
  label,
  size = 56,
  strokeWidth = 4,
  className,
}: {
  value: number
  label: string
  size?: number
  strokeWidth?: number
  className?: string
}) {
  const clamped = Math.min(100, Math.max(0, Math.round(value)))
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - clamped / 100)

  return (
    <span
      role="img"
      aria-label={`${label}: ${clamped}%`}
      className={cn('relative inline-grid shrink-0 place-items-center', className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--soft)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <span className="absolute text-[11px] font-semibold tabular-nums text-ink">{clamped}%</span>
    </span>
  )
}
