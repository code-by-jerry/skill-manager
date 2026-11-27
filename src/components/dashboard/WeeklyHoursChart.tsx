import { cn } from '../../lib/cn'
import type { DayStat } from '../../data/types'
import { formatDuration, formatHours, toHours } from '../../lib/format'
import { Card, CardHeader } from '../ui/card'

function buildSummary(week: DayStat[]) {
  const totalMinutes = week.reduce((total, day) => total + day.minutes, 0)
  const activeDays = week.filter((day) => day.minutes > 0).length
  return { totalMinutes, activeDays }
}

export function WeeklyHoursChart({
  week,
  dailyGoalHours,
  weeklyGoalHours,
}: {
  week: DayStat[]
  dailyGoalHours: number
  weeklyGoalHours: number
}) {
  const { totalMinutes, activeDays } = buildSummary(week)
  const goalMinutes = Math.round(dailyGoalHours * 60)
  const maxMinutes = Math.max(goalMinutes, ...week.map((day) => day.minutes), 60)
  const chartMax = Math.ceil((maxMinutes * 1.12) / 30) * 30
  const goalPct = (goalMinutes / chartMax) * 100
  const average = activeDays ? Math.round(totalMinutes / activeDays) : 0
  const goalPctOfWeek = Math.round((toHours(totalMinutes) / weeklyGoalHours) * 100)

  return (
    <Card className="flex h-full flex-col">
      <CardHeader
        title="Study hours"
        description="Monday to Sunday"
        action={
          <div className="text-right">
            <p className="text-[20px] font-semibold leading-none tracking-[-0.03em] tabular-nums">
              {toHours(totalMinutes).toFixed(1)}
              <span className="ml-0.5 text-[12px] font-medium text-muted">h</span>
            </p>
            <p className="mt-1 text-[10.5px] text-muted">{goalPctOfWeek}% of goal</p>
          </div>
        }
      />

      <div className="flex flex-1 flex-col px-5 pb-4 pt-6">
        <div className="relative flex min-h-[136px] flex-1 items-end gap-1.5 sm:gap-2">
          <div
            className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-accent/25"
            style={{ bottom: `${goalPct}%` }}
          >
            <span className="absolute -top-4 right-0 rounded-full bg-surface px-1.5 text-[9.5px] font-medium text-muted">
              {dailyGoalHours}h goal
            </span>
          </div>

          {week.map((day) => (
            <div key={day.date} className="group relative flex h-full flex-1 items-end justify-center">
              <div
                title={`${day.label}: ${day.minutes ? formatDuration(day.minutes) : 'no study logged'}`}
                className={cn(
                  'relative w-full max-w-[34px] rounded-t-[5px] transition-all duration-300 ease-out',
                  day.isToday
                    ? 'bg-accent shadow-[0_4px_14px_-6px_var(--accent)]'
                    : day.minutes === 0
                      ? 'bg-soft'
                      : 'bg-accent/30 group-hover:bg-accent/55',
                )}
                style={{ height: `${Math.max((day.minutes / chartMax) * 100, 1.5)}%` }}
              />
            </div>
          ))}
        </div>

        <div className="mt-2.5 flex gap-1.5 sm:gap-2">
          {week.map((day) => (
            <span
              key={day.date}
              className={cn(
                'flex-1 text-center text-[10.5px] transition-colors',
                day.isToday ? 'font-semibold text-ink' : 'text-muted',
              )}
            >
              {day.label}
            </span>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-line/70 px-5 py-3 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-accent" aria-hidden="true" />
          Today
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0 w-3 border-t border-dashed border-accent/50" aria-hidden="true" />
          Daily goal
        </span>
        <span className="tabular-nums">
          {average ? `${formatHours(average)} avg` : 'No sessions yet'}
        </span>
      </div>
    </Card>
  )
}
