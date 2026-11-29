import { ChevronDown } from 'lucide-react'
import { cn } from '../../lib/cn'

export function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: Array<{ value: string; label: string }>
}) {
  const active = value !== 'all'

  return (
    <div className="relative shrink-0">
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          'h-9 cursor-pointer appearance-none rounded-xl border bg-surface pl-3 pr-8 text-[12.5px] font-medium transition-colors duration-200',
          active
            ? 'border-accent/45 text-ink'
            : 'border-line text-ink-soft hover:border-line-strong',
        )}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted"
        strokeWidth={2}
        aria-hidden="true"
      />
    </div>
  )
}
