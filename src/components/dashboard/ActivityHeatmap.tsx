import { cn } from '../../lib/cn'
import type { Heatmap } from '../../data/types'
import { formatDuration, formatShortDate, toHours } from '../../lib/format'
import { Card } from '../ui/card'

const weekdayLabels = ['Mon', '', 'Wed', '', 'Fri', '', '']
const legendLevels = [0, 1, 2, 3, 4] as const

export function ActivityHeatmap({ heatmap }: { heatmap: Heatmap }) {
  const cells = heatmap.weeks.flat()
  const activeDays = cells.filter((cell) => cell.minutes > 0).length
  const hours = toHours(heatmap.totalMinutes)
  const busiest = cells.reduce((best, cell) => (cell.minutes > best.minutes ? cell : best), cells[0])

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div>
          <h2 className="text-[15px] font-semibold tracking-[-0.015em]">Study activity</h2>
          <p className="mt-1 text-[12.5px] text-muted">Last 12 weeks — every square is a day.</p>
        </div>
        <div className="hidden items-center gap-1.5 text-[10.5px] text-muted sm:flex">
          <span>Less</span>
          {legendLevels.map((level) => (
            <span
              key={level}
              className={cn('size-2.5 rounded-[2px]', `heat-${level}`)}
              aria-hidden="true"
            />
          ))}
          <span>More</span>
        </div>
      </div>

      <div className="mt-5 overflow-x-auto pb-1 no-scrollbar">
        <div className="relative mb-1.5 ml-8 h-4">
          {heatmap.monthLabels.map((month) => (
            <span
              key={`${month.label}-${month.index}`}
              className="absolute text-[10px] font-medium uppercase tracking-[0.08em] text-muted"
              style={{ left: `${month.index * 16}px` }}
            >
              {month.label}
            </span>
          ))}
        </div>

        <div className="flex gap-2.5">
          <div className="flex flex-col gap-[3px]">
            {weekdayLabels.map((label, index) => (
              <span key={index} className="h-3 text-[9.5px] leading-3 text-muted">
                {label}
              </span>
            ))}
          </div>

          <div className="flex gap-[3px]">
            {heatmap.weeks.map((week) => (
              <div key={week[0].date} className="flex flex-col gap-[3px]">
                {week.map((cell) => (
                  <div
                    key={cell.date}
                    role="img"
                    aria-label={`${formatShortDate(cell.date)}: ${
                      cell.minutes ? formatDuration(cell.minutes) : 'no study'
                    }`}
                    title={`${formatShortDate(cell.date)} · ${
                      cell.minutes ? formatDuration(cell.minutes) : 'No study'
                    }`}
                    className={cn(
                      'size-[13px] rounded-[3.5px] transition-transform duration-150 ease-out hover:scale-[1.28] hover:ring-1 hover:ring-ink/15',
                      `heat-${cell.level}`,
                      cell.isToday && 'ring-1 ring-accent ring-offset-1 ring-offset-surface',
                    )}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-line/70 pt-4 text-[11.5px] text-muted">
        <span>
          <span className="font-medium text-ink">{hours}h</span> logged
        </span>
        <span aria-hidden="true">·</span>
        <span>
          <span className="font-medium text-ink">{activeDays}</span> active days
        </span>
        {busiest?.minutes ? (
          <>
            <span aria-hidden="true">·</span>
            <span>
              Best day: <span className="font-medium text-ink">{formatDuration(busiest.minutes)}</span>
            </span>
          </>
        ) : null}
      </div>
    </Card>
  )
}
