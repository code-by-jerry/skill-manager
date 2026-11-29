import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { InOutBars, InOutLegend } from '../../components/money/charts'
import { MoneyError, MoneyPageSkeleton } from '../../components/money/MoneyStates'
import { MoneyStat } from '../../components/money/MoneyStat'
import { WeekStepper } from '../../components/money/Steppers'
import { Card, CardHeader } from '../../components/ui/card'
import { addDays, startOfWeek } from '../../lib/date'
import {
  dailySeries,
  inRange,
  methodSplit,
  nonSpendOutBreakdown,
  spendBreakdown,
  totalsFor,
} from '../../lib/money/aggregate'
import { formatMoney } from '../../lib/money/format'
import { methodMeta } from '../../lib/money/meta'
import { useClock } from '../../store/clock-context'
import { useMoney } from '../../store/money-context'

function delta(current: number, previous: number) {
  if (previous === 0) return null
  return Math.round(((current - previous) / previous) * 100)
}

export function MoneyWeeklyPage() {
  const { today, todayDate } = useClock()
  const { status, entries, reload, openComposer } = useMoney()
  const [week, setWeek] = useState(() => todayDate)

  const start = startOfWeek(week)
  const end = addDays(start, 7)

  const totals = useMemo(() => totalsFor(inRange(entries, start, end)), [entries, start, end])
  const lastWeek = useMemo(
    () => totalsFor(inRange(entries, addDays(start, -7), start)),
    [entries, start],
  )
  const days = useMemo(() => dailySeries(entries, start, 7), [entries, start])
  const categories = useMemo(() => spendBreakdown(inRange(entries, start, end)).slice(0, 5), [entries, start, end])
  const nonSpendOut = useMemo(
    () => nonSpendOutBreakdown(inRange(entries, start, end)),
    [entries, start, end],
  )
  const methods = useMemo(() => methodSplit(inRange(entries, start, end)), [entries, start, end])

  if (status === 'loading' && entries.length === 0) return <MoneyPageSkeleton />
  if (status === 'error' && entries.length === 0) return <MoneyError onRetry={reload} />

  const outDelta = delta(totals.out, lastWeek.out)
  const inDelta = delta(totals.in, lastWeek.in)
  const biggest = [...inRange(entries, start, end)].sort((a, b) => b.amount - a.amount)[0]
  const quietest = [...days].sort((a, b) => a.out - b.out)[0]
  const selectedMonth = start.toLocaleDateString('en-US', { month: 'long' })

  return (
    <div className="animate-rise">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">Money</p>
          <h1 className="mt-2 text-[28px] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[32px]">
            Weekly
          </h1>
          <p className="mt-2 max-w-md text-[13px] leading-relaxed text-ink-soft">
            Seven days at a time — where the week went, and how it compares.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <WeekStepper week={week} onChange={setWeek} />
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
        <MoneyStat
          label="Money in"
          value={formatMoney(totals.in)}
          tone="success"
          note={inDelta === null ? 'no week to compare' : `${inDelta >= 0 ? '+' : ''}${inDelta}% vs last week`}
        />
        <MoneyStat
          label="Money out"
          value={formatMoney(totals.out)}
          tone="danger"
          note={outDelta === null ? 'no week to compare' : `${outDelta >= 0 ? '+' : ''}${outDelta}% vs last week`}
        />
        <MoneyStat
          label="Net"
          value={formatMoney(totals.net)}
          tone={totals.net >= 0 ? 'success' : 'danger'}
          note={`${Math.round(totals.savingsRate * 100)}% of income kept`}
        />
        <MoneyStat
          label="Entries"
          value={String(totals.count)}
          note={`${days.filter((day) => day.in + day.out > 0).length} active days`}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Day by day"
            description={`${start.toLocaleDateString('en-US', { day: 'numeric', month: 'short' })} to ${addDays(start, 6).toLocaleDateString('en-US', { day: 'numeric', month: 'short' })}`}
            action={<InOutLegend />}
          />
          <div className="px-5 pb-5 pt-6">
            <InOutBars
              points={days.map((day) => ({
                label: day.label,
                in: day.in,
                out: day.out,
                highlight: day.date === today,
              }))}
              height={168}
            />
          </div>
        </Card>

        <Card>
          <CardHeader title="This week's days" description="Tap a day in Daily to see its entries." />
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[320px] text-[11.5px]">
            <thead>
              <tr className="text-left text-[10px] uppercase tracking-[0.08em] text-muted">
                <th className="px-5 py-1.5 font-medium">Day</th>
                <th className="px-2 py-1.5 text-right font-medium">In</th>
                <th className="px-2 py-1.5 text-right font-medium">Out</th>
                <th className="px-5 py-1.5 text-right font-medium">Net</th>
              </tr>
            </thead>
            <tbody>
              {days.map((day) => (
                <tr key={day.date} className="border-t border-line/60">
                  <td className="px-5 py-2 font-medium">
                    {day.label}
                    <span className="ml-1 text-[10px] font-normal text-muted">{day.date.slice(8)}</span>
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums text-success">
                    {day.in > 0 ? formatMoney(day.in) : '—'}
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums text-danger">
                    {day.out > 0 ? formatMoney(day.out) : '—'}
                  </td>
                  <td className="px-5 py-2 text-right font-semibold tabular-nums">
                    {formatMoney(day.net)}
                  </td>
                </tr>
              ))}
            </tbody>
            </table>
          </div>
          <div className="px-5 pb-4 pt-2">
            <p className="text-[10.5px] leading-relaxed text-muted">
              {biggest
                ? `Biggest single entry: ${biggest.note ?? 'an entry'} at ${formatMoney(biggest.amount)}.`
                : 'No entries this week yet.'}{' '}
              {quietest && quietest.out === 0 ? `Quietest day: ${quietest.label}.` : ''}
            </p>
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader title="Where it went" description={`Spending categories in ${selectedMonth}.`} />
          {categories.length === 0 && nonSpendOut.length === 0 ? (
            <p className="px-5 pb-5 pt-4 text-[12px] text-muted">Nothing spent this week.</p>
          ) : (
            <div className="px-5 pb-5 pt-4">
              {categories.length === 0 ? (
                <p className="text-[12px] text-muted">No spending categories this week.</p>
              ) : (
                <ul className="space-y-3">
                  {categories.map((category) => (
                    <li key={category.key}>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-[12.5px] font-medium">{category.label}</span>
                        <span className="shrink-0 text-[11.5px] tabular-nums text-muted">
                          {formatMoney(category.amount)}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-soft">
                        <div
                          className="h-full rounded-full bg-accent/70"
                          style={{ width: `${Math.max(category.share * 100, 2)}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {nonSpendOut.length > 0 ? (
                <div className="mt-5 border-t border-line/70 pt-3.5">
                  <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-muted">
                    Cash out (not spending)
                  </p>
                  <ul className="mt-2.5 space-y-2">
                    {nonSpendOut.map((item) => (
                      <li key={item.key} className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-[12px] text-ink-soft">
                          {item.label}
                          <span className="ml-1.5 text-[10.5px] text-muted">
                            ({item.count})
                          </span>
                        </span>
                        <span className="shrink-0 text-[11.5px] font-medium tabular-nums text-muted">
                          {formatMoney(item.amount)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          )}
        </Card>

        <Card>
          <CardHeader title="How you paid" description="Split by payment method this week." />
          <ul className="space-y-3 px-5 pb-5 pt-4">
            {methods.map((row) => (
              <li key={row.method}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[12.5px] font-medium">{methodMeta[row.method].label}</span>
                  <span className="text-[11.5px] tabular-nums text-muted">
                    {formatMoney(row.out)} out
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-soft">
                  <div
                    className="h-full rounded-full bg-accent/50"
                    style={{ width: `${Math.max(row.shareOfOut * 100, row.out > 0 ? 2 : 0)}%` }}
                  />
                </div>
                <p className="mt-1 text-[10px] text-muted">
                  {row.count} {row.count === 1 ? 'entry' : 'entries'} · {Math.round(row.shareOfOut * 100)}% of
                  spending
                </p>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  )
}
