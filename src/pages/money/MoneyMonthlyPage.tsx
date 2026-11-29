import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { InOutLegend } from '../../components/money/charts'
import { MoneyError, MoneyPageSkeleton } from '../../components/money/MoneyStates'
import { MoneyStat } from '../../components/money/MoneyStat'
import { MonthStepper } from '../../components/money/Steppers'
import { Card, CardHeader } from '../../components/ui/card'
import { cn } from '../../lib/cn'
import { addMonths, startOfMonth, toISODate } from '../../lib/date'
import {
  incomeBreakdown,
  inRange,
  methodSplit,
  spendBreakdown,
  totalsFor,
} from '../../lib/money/aggregate'
import { formatCompactMoney, formatMoney } from '../../lib/money/format'
import { methodMeta } from '../../lib/money/meta'
import { useClock } from '../../store/clock-context'
import { useMoney } from '../../store/money-context'

const weekdayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export function MoneyMonthlyPage() {
  const { today, todayDate } = useClock()
  const { status, entries, reload, openComposer } = useMoney()
  const [month, setMonth] = useState(() => startOfMonth(todayDate))

  const start = startOfMonth(month)
  const end = addMonths(start, 1)

  const monthEntries = useMemo(() => inRange(entries, start, end), [entries, start, end])
  const totals = useMemo(() => totalsFor(monthEntries), [monthEntries])
  const categories = useMemo(() => spendBreakdown(monthEntries), [monthEntries])
  const methods = useMemo(() => methodSplit(monthEntries), [monthEntries])
  const income = useMemo(() => incomeBreakdown(monthEntries), [monthEntries])

  const byDay = useMemo(() => {
    const map = new Map<string, { in: number; out: number; count: number }>()
    monthEntries.forEach((entry) => {
      const current = map.get(entry.date) ?? { in: 0, out: 0, count: 0 }
      map.set(entry.date, {
        in: current.in + (entry.direction === 'in' ? entry.amount : 0),
        out: current.out + (entry.direction === 'out' ? entry.amount : 0),
        count: current.count + 1,
      })
    })
    return map
  }, [monthEntries])

  const offset = (start.getDay() + 6) % 7
  const daysInMonth = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate()
  const cells: Array<{ day: number; date: string } | null> = [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => {
      const day = index + 1
      return { day, date: toISODate(new Date(start.getFullYear(), start.getMonth(), day)) }
    }),
  ]

  if (status === 'loading' && entries.length === 0) return <MoneyPageSkeleton />
  if (status === 'error' && entries.length === 0) return <MoneyError onRetry={reload} />

  const activeDays = [...byDay.values()].filter((day) => day.out > 0).length
  const highest = [...byDay.entries()].sort((a, b) => b[1].out - a[1].out)[0]
  const topMethod = [...methods].sort((a, b) => b.out - a.out)[0]

  return (
    <div className="animate-rise">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">Money</p>
          <h1 className="mt-2 text-[28px] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[32px]">
            Monthly
          </h1>
          <p className="mt-2 max-w-md text-[13px] leading-relaxed text-ink-soft">
            The whole month on one page — the calendar, then the breakdown.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <MonthStepper month={month} onChange={setMonth} />
          <button
            type="button"
            onClick={() => openComposer()}
            className="inline-flex h-[38px] items-center gap-2 rounded-xl bg-accent px-3.5 text-[12.5px] font-semibold text-white shadow-card transition-colors duration-200 hover:bg-accent-hover dark:text-[#15132e]"
          >
            <Plus className="size-4" strokeWidth={2.3} aria-hidden="true" />
            Add entry
          </button>
        </div>
      </header>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <MoneyStat label="Money in" value={formatMoney(totals.in)} tone="success" note={`${activeDays} spending days`} />
        <MoneyStat label="Money out" value={formatMoney(totals.out)} tone="danger" note={`${totals.count} entries total`} />
        <MoneyStat
          label="Net"
          value={formatMoney(totals.net)}
          tone={totals.net >= 0 ? 'success' : 'danger'}
          note={`${Math.round(totals.savingsRate * 100)}% of income kept`}
        />
        <MoneyStat
          label="Daily average"
          value={formatMoney(totals.out / daysInMonth)}
          note={highest ? `peak ${formatCompactMoney(highest[1].out)} on the ${highest[0].slice(8)}` : 'no spending yet'}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <Card>
          <CardHeader
            title={start.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            description="Each day tinted by its net — green kept, red spent."
            action={<InOutLegend />}
          />

          <div className="px-3 pb-4 pt-3 sm:px-5 sm:pb-5 sm:pt-4">
            <div className="grid grid-cols-7 gap-1 text-center text-[9.5px] font-medium uppercase tracking-[0.06em] text-muted">
              {weekdayLabels.map((label) => (
                <span key={label} className="py-1">
                  {label}
                </span>
              ))}
            </div>
            <div className="mt-1 grid grid-cols-7 gap-1">
              {cells.map((cell, index) => {
                if (!cell) return <div key={`empty-${index}`} />

                const day = byDay.get(cell.date)
                const net = (day?.in ?? 0) - (day?.out ?? 0)
                const isToday = cell.date === today

                return (
                  <div
                    key={cell.date}
                    title={
                      day
                        ? `${cell.date}: in ${formatMoney(day.in)}, out ${formatMoney(day.out)}`
                        : `${cell.date}: nothing recorded`
                    }
                    className={cn(
                      'flex min-h-[54px] flex-col justify-between rounded-lg border p-1.5 transition-colors',
                      !day && 'border-line/60 bg-transparent',
                      day && net > 0 && 'border-success/25 bg-success-soft/60',
                      day && net < 0 && 'border-danger/20 bg-danger-soft/50',
                      day && net === 0 && 'border-line bg-soft/60',
                      isToday && 'ring-1 ring-accent/60',
                    )}
                  >
                    <span
                      className={cn(
                        'text-[10.5px] tabular-nums',
                        isToday ? 'font-semibold text-accent-ink' : 'text-ink-soft',
                      )}
                    >
                      {cell.day}
                    </span>
                    {day ? (
                      <span
                        className={cn(
                          'text-[8.5px] font-medium tabular-nums leading-tight',
                          net > 0 ? 'text-success' : net < 0 ? 'text-danger' : 'text-muted',
                        )}
                      >
                        {formatCompactMoney(net)}
                      </span>
                    ) : null}
                  </div>
                )
              })}
            </div>
          </div>
        </Card>

        <div className="grid gap-4">
          <Card>
            <CardHeader title="Income sources" description="What actually came in as income." />
            {income.length === 0 ? (
              <p className="px-5 pb-5 pt-3 text-[12px] text-muted">No income recorded this month.</p>
            ) : (
              <ul className="space-y-2.5 px-5 pb-5 pt-3">
                {income.map((row) => (
                  <li key={row.kind} className="flex items-baseline justify-between gap-2">
                    <span className="text-[12.5px] font-medium">{row.label}</span>
                    <span className="text-[12px] tabular-nums text-success">{formatMoney(row.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader
              title="How you paid"
              description={topMethod && topMethod.out > 0 ? `${methodMeta[topMethod.method].label} led the month.` : 'No spending yet.'}
            />
            <ul className="space-y-2.5 px-5 pb-5 pt-3">
              {methods.map((row) => (
                <li key={row.method}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[12.5px] font-medium">{methodMeta[row.method].label}</span>
                    <span className="text-[11.5px] tabular-nums text-muted">{formatMoney(row.out)}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-soft">
                    <div
                      className="h-full rounded-full bg-accent/60"
                      style={{ width: `${Math.max(row.shareOfOut * 100, row.out > 0 ? 2 : 0)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      <Card className="mt-4">
        <CardHeader title="Every category" description="All spending this month, with counts and share." />
        {categories.length === 0 ? (
          <p className="px-5 pb-5 pt-3 text-[12px] text-muted">Nothing spent this month.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line/60">
            {categories.map((category) => (
              <li key={category.key} className="flex items-center gap-3 px-5 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-medium">{category.label}</p>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-soft">
                    <div
                      className="h-full rounded-full bg-accent/60"
                      style={{ width: `${Math.max(category.share * 100, 2)}%` }}
                    />
                  </div>
                </div>
                <div className="w-16 shrink-0 text-right">
                  <p className="text-[10.5px] tabular-nums text-muted">{category.count} entries</p>
                  <p className="text-[10.5px] tabular-nums text-muted">
                    {Math.round(category.share * 100)}%
                  </p>
                </div>
                <p className="w-24 shrink-0 text-right text-[12.5px] font-semibold tabular-nums">
                  {formatMoney(category.amount)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
