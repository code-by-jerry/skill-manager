import { ArrowRight, Download } from 'lucide-react'
import { useMemo, useState } from 'react'
import { InOutBars, InOutLegend, Donut } from '../../components/money/charts'
import { MoneyError, MoneyPageSkeleton } from '../../components/money/MoneyStates'
import { MoneyStat } from '../../components/money/MoneyStat'
import { Card, CardHeader } from '../../components/ui/card'
import { cn } from '../../lib/cn'
import { addMonths, fromMonthKey, startOfMonth } from '../../lib/date'
import { chartColors } from '../../lib/money/chart-colors'
import {
  categoryMatrix,
  inRange,
  methodSplit,
  monthlyTrend,
  peopleLedger,
  spendBreakdown,
  totalsFor,
} from '../../lib/money/aggregate'
import { exportMoneyCsv } from '../../lib/money/export'
import { formatCompactMoney, formatMoney } from '../../lib/money/format'
import { methodMeta } from '../../lib/money/meta'
import { useClock } from '../../store/clock-context'
import { useComposer } from '../../store/composer-context'
import { useMoney } from '../../store/money-context'

const ranges = [3, 6, 12, 24] as const

export function MoneyReportsPage() {
  const { today, todayDate } = useClock()
  const {
    status,
    entries,
    loadingOlder,
    hasOlderEntries,
    olderError,
    loadOlderEntries,
    reload,
    addEntry,
  } = useMoney()
  const { notify } = useComposer()
  const [months, setMonths] = useState<(typeof ranges)[number]>(6)

  const start = addMonths(startOfMonth(todayDate), -(months - 1))
  const end = addMonths(startOfMonth(todayDate), 1)

  const rangeEntries = useMemo(() => inRange(entries, start, end), [entries, start, end])
  const totals = useMemo(() => totalsFor(rangeEntries), [rangeEntries])
  const trend = useMemo(() => monthlyTrend(entries, months, todayDate), [entries, months, todayDate])
  const matrix = useMemo(() => categoryMatrix(entries, months, todayDate), [entries, months, todayDate])
  const people = useMemo(() => peopleLedger(entries), [entries])
  const methods = useMemo(() => methodSplit(rangeEntries), [rangeEntries])
  const categories = useMemo(() => spendBreakdown(rangeEntries), [rangeEntries])

  if (status === 'loading' && entries.length === 0) return <MoneyPageSkeleton />
  if (status === 'error' && entries.length === 0) return <MoneyError onRetry={reload} />

  const topCategory = categories[0]
  const bestMonth = [...trend].sort((a, b) => b.net - a.net)[0]

  const settle = (person: string, direction: 'receivable' | 'payable', amount: number) => {
    addEntry({
      date: today,
      direction: direction === 'receivable' ? 'in' : 'out',
      kind: direction === 'receivable' ? 'lent-repaid' : 'borrowed-repaid',
      category: 'other',
      method: 'upi',
      amount,
      note: direction === 'receivable' ? `${person} settled up` : `Settled with ${person}`,
      person,
      projectId: '',
    })
    notify(
      direction === 'receivable'
        ? `${formatMoney(amount)} back from ${person}.`
        : `${formatMoney(amount)} repaid to ${person}.`,
    )
  }

  return (
    <div className="animate-rise">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">Money</p>
          <h1 className="mt-2 text-[28px] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[32px]">
            Reports
          </h1>
          <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-ink-soft">
            {topCategory
              ? `${months} months: ${formatCompactMoney(totals.in)} in, ${formatCompactMoney(totals.out)} out, ${Math.round(totals.savingsRate * 100)}% saved. ${topCategory.label} is the largest category at ${formatCompactMoney(topCategory.amount)}.`
              : 'The long view — trends, categories over time, and who owes what.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-line bg-surface p-1">
            {ranges.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={months === option}
                onClick={() => {
                  setMonths(option)
                  if (option > 12 && hasOlderEntries && !loadingOlder) {
                    void loadOlderEntries()
                  }
                }}
                className={cn(
                  'h-7 rounded-lg px-2.5 text-[11.5px] font-medium transition-colors duration-200',
                  months === option ? 'bg-accent-soft text-accent-ink' : 'text-muted hover:text-ink',
                )}
              >
                {option}m
              </button>
            ))}
          </div>
          {hasOlderEntries ? (
            <button
              type="button"
              disabled={loadingOlder}
              onClick={() => void loadOlderEntries()}
              className="inline-flex h-[38px] items-center rounded-xl border border-line bg-surface px-3 text-[12px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loadingOlder ? 'Loading older entries…' : 'Load older'}
            </button>
          ) : null}
          <button
            type="button"
            disabled={rangeEntries.length === 0}
            onClick={() => {
              const count = exportMoneyCsv(rangeEntries)
              notify(`${count} ${count === 1 ? 'entry' : 'entries'} exported.`)
            }}
            className="inline-flex h-[38px] items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="size-3.5" strokeWidth={2} aria-hidden="true" />
            Export
          </button>
        </div>
      </header>

      {loadingOlder ? (
        <div
          role="status"
          aria-live="polite"
          className="mt-4 rounded-xl border border-line bg-surface px-4 py-2.5 text-[12px] text-ink-soft shadow-card"
        >
          Loading older entries…
        </div>
      ) : olderError ? (
        <div
          role="alert"
          className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-danger/25 bg-danger-soft px-4 py-2.5 text-[12px] text-danger"
        >
          <span>{olderError}</span>
          <button
            type="button"
            onClick={() => void loadOlderEntries()}
            className="rounded-lg border border-danger/30 bg-surface px-2.5 py-1 text-[11px] font-medium text-danger transition-colors hover:bg-soft"
          >
            Try again
          </button>
        </div>
      ) : null}

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <MoneyStat label="Money in" value={formatCompactMoney(totals.in)} tone="success" note={`${months} months`} />
        <MoneyStat label="Money out" value={formatCompactMoney(totals.out)} tone="danger" note={`${rangeEntries.length} entries`} />
        <MoneyStat
          label="Saved"
          value={`${Math.round(totals.savingsRate * 100)}%`}
          tone={totals.savingsRate >= 0 ? 'success' : 'danger'}
          note={`${formatCompactMoney(totals.income)} income, ${formatCompactMoney(totals.expense)} spent`}
        />
        <MoneyStat
          label="Best month"
          value={bestMonth ? bestMonth.label : '—'}
          note={bestMonth ? `${formatCompactMoney(bestMonth.net)} net` : 'not enough history'}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Card>
          <CardHeader
            title="Month by month"
            description="Money in and out, with the net line underneath."
            action={<InOutLegend />}
          />
          <div className="px-5 pb-4 pt-6">
            <InOutBars
              points={trend.map((point) => ({
                label: point.label,
                in: point.in,
                out: point.out,
                highlight: point.key === trend[trend.length - 1]?.key,
              }))}
              height={168}
            />
          </div>
          <div className="overflow-x-auto border-t border-line/70">
            <table className="w-full min-w-[420px] text-[11.5px]">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-[0.08em] text-muted">
                  <th className="px-5 py-2 font-medium">Month</th>
                  <th className="px-3 py-2 text-right font-medium">In</th>
                  <th className="px-3 py-2 text-right font-medium">Out</th>
                  <th className="px-3 py-2 text-right font-medium">Net</th>
                  <th className="px-5 py-2 text-right font-medium">Saved</th>
                </tr>
              </thead>
              <tbody>
                {trend.map((point) => (
                  <tr key={point.key} className="border-t border-line/60">
                    <td className="px-5 py-2 font-medium">{point.label}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-success">
                      {formatCompactMoney(point.in)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-danger">
                      {formatCompactMoney(point.out)}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums">
                      {formatCompactMoney(point.net)}
                    </td>
                    <td className="px-5 py-2 text-right tabular-nums text-muted">
                      {point.income > 0 ? `${Math.round(((point.income - point.expense) / point.income) * 100)}%` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="flex flex-col">
          <CardHeader title="How you paid" description={`Across the last ${months} months.`} />
          <div className="flex flex-1 flex-col items-center gap-4 px-5 pb-5 pt-5">
            <Donut
              slices={methods.map((row, index) => ({
                label: methodMeta[row.method].label,
                value: row.out,
                color: chartColors[index % chartColors.length],
              }))}
              centerValue={formatCompactMoney(totals.out)}
              centerLabel="spent"
            />
            <ul className="w-full space-y-1.5">
              {methods.map((row, index) => (
                <li key={row.method} className="flex items-center gap-2 text-[11.5px]">
                  <span
                    className="size-2 shrink-0 rounded-sm"
                    style={{ background: chartColors[index % chartColors.length] }}
                    aria-hidden="true"
                  />
                  <span className="flex-1 text-ink-soft">{methodMeta[row.method].label}</span>
                  <span className="tabular-nums text-muted">{formatMoney(row.out)}</span>
                  <span className="w-9 text-right tabular-nums text-muted">
                    {Math.round(row.shareOfOut * 100)}%
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader
          title="Category by month"
          description="Rows are categories, columns are months. Drift shows up here first."
        />
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[620px] text-[11.5px]">
            <thead>
              <tr className="text-left text-[10px] uppercase tracking-[0.08em] text-muted">
                <th className="sticky left-0 bg-surface px-5 py-2 font-medium">Category</th>
                {matrix.months.map((key) => (
                  <th key={key} className="px-3 py-2 text-right font-medium">
                    {fromMonthKey(key).toLocaleDateString('en-US', { month: 'short' })}
                  </th>
                ))}
                <th className="px-5 py-2 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody>
              {matrix.rows.map((row) => (
                <tr key={row.key} className="border-t border-line/60">
                  <td className="sticky left-0 bg-surface px-5 py-2 font-medium">{row.label}</td>
                  {row.values.map((value, index) => (
                    <td
                      key={`${row.key}-${matrix.months[index]}`}
                      className={cn(
                        'px-3 py-2 text-right tabular-nums',
                        value === 0 ? 'text-muted/50' : 'text-ink-soft',
                      )}
                    >
                      {value === 0 ? '—' : formatCompactMoney(value)}
                    </td>
                  ))}
                  <td className="px-5 py-2 text-right font-semibold tabular-nums">
                    {formatCompactMoney(row.total)}
                  </td>
                </tr>
              ))}
              {matrix.rows.length === 0 ? (
                <tr>
                  <td colSpan={matrix.months.length + 2} className="px-5 py-6 text-[12px] text-muted">
                    No categorised spending in this range yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="mt-4">
        <CardHeader
          title="People"
          description="Settle up and the entry is filed for you — as a repayment, never as income."
        />
        <div className="grid gap-5 px-5 pb-5 pt-3 sm:grid-cols-2">
          <div>
            <p className="text-[11px] font-medium text-muted">Owes you</p>
            {people.receivables.length === 0 ? (
              <p className="mt-2 text-[12px] text-muted">Nobody at the moment.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {people.receivables.map((person) => (
                  <li key={person.person} className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium">
                      {person.person}
                    </span>
                    <span className="shrink-0 text-[12px] font-semibold tabular-nums text-success">
                      {formatMoney(person.balance)}
                    </span>
                    <button
                      type="button"
                      onClick={() => settle(person.person, 'receivable', person.balance)}
                      className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-line px-2 text-[11px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
                    >
                      Settle
                      <ArrowRight className="size-3" strokeWidth={2.2} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <p className="text-[11px] font-medium text-muted">You owe</p>
            {people.payables.length === 0 ? (
              <p className="mt-2 text-[12px] text-muted">All clear here.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {people.payables.map((person) => (
                  <li key={person.person} className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium">
                      {person.person}
                    </span>
                    <span className="shrink-0 text-[12px] font-semibold tabular-nums text-warning">
                      {formatMoney(person.balance)}
                    </span>
                    <button
                      type="button"
                      onClick={() => settle(person.person, 'payable', person.balance)}
                      className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-line px-2 text-[11px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
                    >
                      Settle
                      <ArrowRight className="size-3" strokeWidth={2.2} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Card>
    </div>
  )
}
