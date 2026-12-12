import { ChevronLeft, ChevronRight } from 'lucide-react'
import { addDays, addMonths, isSameDay, startOfWeek } from '../../lib/date'
import { cn } from '../../lib/cn'
import { useClock } from '../../store/clock-context'

const buttonClass =
  'grid size-7 place-items-center rounded-lg border border-line bg-surface text-muted transition-colors hover:bg-soft hover:text-ink disabled:cursor-not-allowed disabled:opacity-40'

export function MonthStepper({
  month,
  onChange,
  className,
}: {
  month: Date
  onChange: (next: Date) => void
  className?: string
}) {
  const { todayDate } = useClock()
  const isCurrent =
    month.getFullYear() === todayDate.getFullYear() && month.getMonth() === todayDate.getMonth()

  return (
    <div className={cn('inline-flex items-center gap-1.5', className)}>
      <button
        type="button"
        aria-label="Previous month"
        onClick={() => onChange(addMonths(month, -1))}
        className={buttonClass}
      >
        <ChevronLeft className="size-4" strokeWidth={2} aria-hidden="true" />
      </button>
      <span className="min-w-[110px] text-center text-[12.5px] font-medium sm:min-w-[124px]">
        {month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
      </span>
      <button
        type="button"
        aria-label="Next month"
        disabled={isCurrent}
        onClick={() => onChange(addMonths(month, 1))}
        className={buttonClass}
      >
        <ChevronRight className="size-4" strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  )
}

export function DayStepper({ date, onChange }: { date: Date; onChange: (next: Date) => void }) {
  const { todayDate } = useClock()
  const isToday = isSameDay(date, todayDate)

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        aria-label="Previous day"
        onClick={() => onChange(addDays(date, -1))}
        className={buttonClass}
      >
        <ChevronLeft className="size-4" strokeWidth={2} aria-hidden="true" />
      </button>
      <span className="min-w-[130px] text-center text-[12.5px] font-medium sm:min-w-[150px]">
        {date.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
      </span>
      <button
        type="button"
        aria-label="Next day"
        disabled={isToday}
        onClick={() => onChange(addDays(date, 1))}
        className={buttonClass}
      >
        <ChevronRight className="size-4" strokeWidth={2} aria-hidden="true" />
      </button>
      {!isToday ? (
        <button
          type="button"
          onClick={() => onChange(todayDate)}
          className="ml-1 h-7 rounded-lg border border-line px-2.5 text-[11px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
        >
          Today
        </button>
      ) : null}
    </div>
  )
}

export function WeekStepper({ week, onChange }: { week: Date; onChange: (next: Date) => void }) {
  const { todayDate } = useClock()
  const start = startOfWeek(week)
  const end = addDays(start, 6)
  const thisWeek = startOfWeek(todayDate)
  const isCurrent = isSameDay(start, thisWeek)
  const sameMonth = start.getMonth() === end.getMonth()

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        aria-label="Previous week"
        onClick={() => onChange(addDays(start, -7))}
        className={buttonClass}
      >
        <ChevronLeft className="size-4" strokeWidth={2} aria-hidden="true" />
      </button>
      <span className="min-w-[136px] text-center text-[12.5px] font-medium sm:min-w-[168px]">
        {start.toLocaleDateString('en-US', { day: 'numeric', month: 'short' })}
        {' – '}
        {end.toLocaleDateString('en-US', {
          day: 'numeric',
          month: sameMonth ? undefined : 'short',
          year: 'numeric',
        })}
      </span>
      <button
        type="button"
        aria-label="Next week"
        disabled={isCurrent}
        onClick={() => onChange(addDays(start, 7))}
        className={buttonClass}
      >
        <ChevronRight className="size-4" strokeWidth={2} aria-hidden="true" />
      </button>
      {!isCurrent ? (
        <button
          type="button"
          onClick={() => onChange(new Date())}
          className="ml-1 h-7 rounded-lg border border-line px-2.5 text-[11px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
        >
          This week
        </button>
      ) : null}
    </div>
  )
}
