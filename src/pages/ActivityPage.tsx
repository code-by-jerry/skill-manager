import { Bookmark, CircleCheck, Clock, History, Play } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useMemo } from 'react'
import { WeeklyHoursChart } from '../components/dashboard/WeeklyHoursChart'
import { Card, CardHeader } from '../components/ui/card'
import { EmptyState } from '../components/ui/empty-state'
import type { ActivityEvent, ActivityType } from '../data/types'
import { cn } from '../lib/cn'
import { addDays, parseISODate, toISODate } from '../lib/date'
import { formatDuration, formatRelativeDay, toHours } from '../lib/format'
import { useStudy } from '../store/study-context'

const eventMeta: Record<
  ActivityType,
  { label: string; icon: LucideIcon; className: string }
> = {
  completed: { label: 'Completed', icon: CircleCheck, className: 'bg-success-soft text-success' },
  studied: { label: 'Studied', icon: Clock, className: 'bg-accent-soft text-accent' },
  started: { label: 'Started', icon: Play, className: 'bg-info-soft text-info' },
  bookmarked: { label: 'Bookmarked', icon: Bookmark, className: 'bg-warning-soft text-warning' },
}

export function ActivityPage() {
  const { status, activity, items, dashboard, reload } = useStudy()

  const itemTitles = useMemo(() => new Map(items.map((item) => [item.id, item.title])), [items])

  const groups = useMemo(() => {
    const byDate = new Map<string, ActivityEvent[]>()

    activity.forEach((event) => {
      const list = byDate.get(event.date) ?? []
      list.push(event)
      byDate.set(event.date, list)
    })

    return [...byDate.entries()]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([date, events]) => ({
        date,
        events: [...events].sort((a, b) => b.at.localeCompare(a.at)),
      }))
  }, [activity])

  const review = useMemo(() => {
    const weekStartKey = dashboard?.week[0]?.date
    if (!weekStartKey) {
      return { sessions: 0, minutes: 0, completions: 0, activeDays: 0, delta: 0, lastMinutes: 0 }
    }

    const lastWeekStartKey = toISODate(addDays(parseISODate(weekStartKey), -7))

    const thisWeek = activity.filter((event) => event.date >= weekStartKey)
    const lastWeek = activity.filter(
      (event) => event.date >= lastWeekStartKey && event.date < weekStartKey,
    )
    const minutes = thisWeek.reduce((total, event) => total + event.minutes, 0)
    const lastMinutes = lastWeek.reduce((total, event) => total + event.minutes, 0)

    return {
      sessions: thisWeek.filter((event) => event.minutes > 0).length,
      minutes,
      completions: thisWeek.filter((event) => event.type === 'completed').length,
      activeDays: new Set(thisWeek.filter((event) => event.minutes > 0).map((event) => event.date))
        .size,
      delta: minutes - lastMinutes,
      lastMinutes,
    }
  }, [activity, dashboard])

  if (!dashboard) {
    if (status === 'error') {
      return (
        <Card className="mx-auto mt-8 max-w-md p-8 text-center sm:mt-16">
          <h2 className="text-[16px] font-semibold tracking-[-0.01em]">
            Activity didn&apos;t load
          </h2>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
            The stored history stayed quiet. Nothing is lost — try once more.
          </p>
          <button
            type="button"
            onClick={reload}
            className="mt-5 inline-flex h-9 items-center justify-center rounded-xl bg-accent px-4 text-[13px] font-medium text-white transition-colors duration-200 hover:bg-accent-hover dark:text-[#15132e]"
          >
            Try again
          </button>
        </Card>
      )
    }

    return (
      <div className="animate-fade">
        <div className="h-3 w-24 animate-pulse rounded bg-soft" />
        <div className="mt-3 h-8 w-40 animate-pulse rounded bg-soft" />
        <div className="mt-3 h-3 w-72 max-w-full animate-pulse rounded bg-soft" />
        <div className="mt-7 grid gap-4 lg:grid-cols-2">
          <div className="h-[248px] animate-pulse rounded-card bg-soft" />
          <div className="h-[248px] animate-pulse rounded-card bg-soft" />
        </div>
      </div>
    )
  }

  const bestDay = [...dashboard.week].sort((a, b) => b.minutes - a.minutes)[0]
  const comparison =
    review.delta === 0
      ? 'Exactly the same as last week.'
      : `${review.delta > 0 ? 'Up' : 'Down'} ${formatDuration(
          Math.abs(review.delta),
        )} on last week (${formatDuration(review.lastMinutes)}).`

  return (
    <div className="animate-rise">
      <header>
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
          Study
        </p>
        <h1 className="mt-2 text-[28px] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[32px]">
          Activity
        </h1>
        <p className="mt-2 max-w-md text-[13px] leading-relaxed text-ink-soft">
          Your learning history, grouped by day — plus how this week is actually going.
        </p>
      </header>

      <div className="mt-7 grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <Card className="flex flex-col">
          <CardHeader
            title="This week's review"
            description="Monday to today, counted from your timeline."
            action={
              <div className="text-right">
                <p className="text-[20px] font-semibold leading-none tracking-[-0.03em] tabular-nums">
                  {toHours(review.minutes).toFixed(1)}
                  <span className="ml-0.5 text-[12px] font-medium text-muted">h</span>
                </p>
                <p className="mt-1 text-[10.5px] text-muted">studied</p>
              </div>
            }
          />

          <div className="grid flex-1 grid-cols-2 gap-3 p-5">
            {[
              { label: 'Sessions', value: String(review.sessions) },
              { label: 'Hours', value: toHours(review.minutes).toFixed(1) },
              { label: 'Completed', value: String(review.completions) },
              { label: 'Active days', value: `${review.activeDays}/7` },
            ].map((stat) => (
              <div key={stat.label} className="rounded-xl border border-line bg-canvas/40 p-3">
                <p className="text-[10.5px] font-medium text-muted">{stat.label}</p>
                <p className="mt-1 text-[20px] font-semibold leading-none tracking-[-0.03em] tabular-nums">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>

          <div className="border-t border-line/70 px-5 py-3">
            <p className="text-[11.5px] leading-relaxed text-ink-soft">{comparison}</p>
            <p className="mt-1 text-[10.5px] text-muted">
              {bestDay && bestDay.minutes > 0
                ? `Best day this week: ${bestDay.label} · ${formatDuration(bestDay.minutes)}`
                : 'No study logged yet this week — one small session is enough to start.'}
            </p>
          </div>
        </Card>

        <WeeklyHoursChart
          week={dashboard.week}
          dailyGoalHours={dashboard.settings.dailyGoalHours}
          weeklyGoalHours={dashboard.settings.weeklyGoalHours}
        />
      </div>

      <Card className="mt-4">
        <CardHeader
          title="Timeline"
          description="Every session, completion and save, newest first."
        />

        {groups.length === 0 ? (
          <EmptyState
            icon={History}
            title="Nothing logged yet"
            description="Finish or start something in My Learning and it will show up here."
            className="py-8"
          />
        ) : (
          <div className="mt-2">
            {groups.map((group) => {
              const parsed = parseISODate(group.date)
              const full = parsed.toLocaleDateString('en-US', {
                weekday: 'long',
                month: 'short',
                day: 'numeric',
              })
              const relative = formatRelativeDay(group.date)

              return (
                <section key={group.date}>
                  <div className="flex items-baseline justify-between gap-3 border-y border-line/60 bg-soft/30 px-4 py-1.5 first:border-t-0">
                    <h2 className="text-[11.5px] font-semibold text-ink-soft">{full}</h2>
                    {relative ? (
                      <p className="text-[10.5px] text-muted">{relative}</p>
                    ) : null}
                  </div>

                  <ul className="divide-y divide-line/40">
                    {group.events.map((event) => {
                      const meta = eventMeta[event.type]
                      const Icon = meta.icon

                      return (
                        <li key={event.id} className="flex items-start gap-3 px-4 py-2.5">
                          <span className="mt-1 w-9 shrink-0 text-[10.5px] tabular-nums text-muted">
                            {event.at}
                          </span>
                          <span
                            className={cn(
                              'grid size-7 shrink-0 place-items-center rounded-lg',
                              meta.className,
                            )}
                          >
                            <Icon className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[12.5px] font-medium text-ink">
                              {itemTitles.get(event.itemId) ?? 'Removed item'}
                            </p>
                            <p className="mt-0.5 text-[10.5px] text-muted">
                              {meta.label}
                              {event.minutes > 0 ? ` · ${formatDuration(event.minutes)}` : ''}
                            </p>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              )
            })}
          </div>
        )}
      </Card>
    </div>
  )
}
