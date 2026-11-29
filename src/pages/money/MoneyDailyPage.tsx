import { Plus, Sun } from 'lucide-react'
import { useMemo, useState } from 'react'
import { InOutBars } from '../../components/money/charts'
import { MoneyEntryRow } from '../../components/money/MoneyEntryRow'
import { MoneyError, MoneyPageSkeleton } from '../../components/money/MoneyStates'
import { MoneyStat } from '../../components/money/MoneyStat'
import { DayStepper } from '../../components/money/Steppers'
import { Card, CardHeader } from '../../components/ui/card'
import { EmptyState } from '../../components/ui/empty-state'
import { addDays, toISODate } from '../../lib/date'
import { compareEntriesWithinDay, dailySeries, entriesOn, totalsFor } from '../../lib/money/aggregate'
import { formatMoney } from '../../lib/money/format'
import { useClock } from '../../store/clock-context'
import { useMoney } from '../../store/money-context'

export function MoneyDailyPage() {
  const { today: todayKey, todayDate } = useClock()
  const { status, entries, reload, openComposer, deleteEntry } = useMoney()
  const [date, setDate] = useState(() => todayDate)

  const key = toISODate(date)
  const dayEntries = useMemo(
    () => [...entriesOn(entries, key)].sort(compareEntriesWithinDay),
    [entries, key],
  )
  const totals = useMemo(() => totalsFor(dayEntries), [dayEntries])
  const series = useMemo(
    () => dailySeries(entries, addDays(date, -13), 14),
    [entries, date],
  )

  if (status === 'loading' && entries.length === 0) return <MoneyPageSkeleton />
  if (status === 'error' && entries.length === 0) return <MoneyError onRetry={reload} />

  const isToday = key === todayKey

  return (
    <div className="animate-rise">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">Money</p>
          <h1 className="mt-2 text-[28px] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[32px]">
            Daily
          </h1>
          <p className="mt-2 max-w-md text-[13px] leading-relaxed text-ink-soft">
            One page of the book. Walk day by day and the month explains itself.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <DayStepper date={date} onChange={setDate} />
          <button
            type="button"
            onClick={() => openComposer({ date: key })}
            className="inline-flex h-[38px] items-center gap-2 rounded-xl bg-accent px-3.5 text-[12.5px] font-semibold text-white shadow-card transition-colors duration-200 hover:bg-accent-hover dark:text-[#15132e]"
          >
            <Plus className="size-4" strokeWidth={2.3} aria-hidden="true" />
            Add entry
          </button>
        </div>
      </header>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <MoneyStat label={isToday ? 'In today' : 'Money in'} value={formatMoney(totals.in)} tone="success" />
        <MoneyStat label={isToday ? 'Out today' : 'Money out'} value={formatMoney(totals.out)} tone="danger" />
        <MoneyStat
          label="Net"
          value={formatMoney(totals.net)}
          tone={totals.net >= 0 ? 'success' : 'danger'}
          note={totals.count === 0 ? 'no entries' : `${totals.count} ${totals.count === 1 ? 'entry' : 'entries'}`}
        />
        <MoneyStat
          label="Biggest"
          value={dayEntries.length ? formatMoney(Math.max(...dayEntries.map((entry) => entry.amount))) : formatMoney(0)}
          note="single entry"
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title={isToday ? 'Today' : date.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' })}
            description={
              dayEntries.length === 0
                ? 'Nothing recorded on this day.'
                : 'Sorted by time, with untimed entries last.'
            }
            action={
              <button
                type="button"
                onClick={() => openComposer({ date: key })}
                className="inline-flex h-8 items-center gap-1 rounded-xl border border-line px-2.5 text-[11.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
              >
                <Plus className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
                Add
              </button>
            }
          />

          {dayEntries.length === 0 ? (
            <EmptyState
              icon={Sun}
              title="A quiet day"
              description="No money moved — or you just haven't written it down yet."
              className="py-10"
              action={
                <button
                  type="button"
                  onClick={() => openComposer({ date: key })}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-[12.5px] font-medium text-white transition-colors hover:bg-accent-hover dark:text-[#15132e]"
                >
                  Add an entry
                </button>
              }
            />
          ) : (
            <ul className="px-3 pb-3 pt-2">
              {dayEntries.map((entry) => (
                <li key={entry.id}>
                  <MoneyEntryRow
                    entry={entry}
                    onEdit={(item) => openComposer({ entryId: item.id })}
                    onDelete={(item) => deleteEntry(item.id)}
                  />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="flex flex-col">
          <CardHeader title="The fortnight" description="In and out, ending on this day." />
          <div className="flex flex-1 flex-col justify-end px-5 pb-5 pt-6">
            <InOutBars
              points={series.map((point) => ({
                label: point.date.slice(8),
                in: point.in,
                out: point.out,
                highlight: point.date === key,
              }))}
              height={150}
            />
          </div>
        </Card>
      </div>
    </div>
  )
}
