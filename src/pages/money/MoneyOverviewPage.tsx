import { ArrowRight, ArrowRightLeft, Landmark, PiggyBank, Plus, Repeat, Wallet } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { InOutBars, InOutLegend } from '../../components/money/charts'
import { MoneyEntryRow } from '../../components/money/MoneyEntryRow'
import { MoneyError, MoneyPageSkeleton } from '../../components/money/MoneyStates'
import { MoneyStat } from '../../components/money/MoneyStat'
import { PayEmiDialog } from '../../components/money/PayEmiDialog'
import { MonthStepper } from '../../components/money/Steppers'
import { TransferDialog } from '../../components/money/TransferDialog'
import { Badge } from '../../components/ui/badge'
import { Card, CardHeader } from '../../components/ui/card'
import { EmptyState } from '../../components/ui/empty-state'
import type { Loan } from '../../data/money/types'
import { cn } from '../../lib/cn'
import { addDays, addMonths, startOfMonth, startOfWeek } from '../../lib/date'
import { formatShortDate } from '../../lib/format'
import {
  accountBalances,
  entriesOn,
  inRange,
  nonSpendOutBreakdown,
  peopleLedger,
  savingsSummary,
  spendBreakdown,
  totalsFor,
  upcomingEmis,
} from '../../lib/money/aggregate'
import { formatCompactMoney, formatMoney } from '../../lib/money/format'
import { canMarkLoanEmiPaid, isRecurringDue } from '../../lib/money/loans'
import { entryLabel, upiAppMeta } from '../../lib/money/meta'
import { useClock } from '../../store/clock-context'
import { useComposer } from '../../store/composer-context'
import { useMoney } from '../../store/money-context'

export function MoneyOverviewPage() {
  const { today: todayKey, todayDate } = useClock()
  const {
    status,
    entries,
    accounts,
    loans,
    recurring,
    reload,
    openComposer,
    deleteEntry,
    generateRecurringEntries,
    transferBetweenAccounts,
  } = useMoney()
  const { notify } = useComposer()
  const [month, setMonth] = useState(() => startOfMonth(todayDate))
  const [payLoan, setPayLoan] = useState<Loan | null>(null)
  const [transferOpen, setTransferOpen] = useState(false)

  const monthEntries = useMemo(
    () => inRange(entries, month, addMonths(month, 1)),
    [entries, month],
  )
  const totals = useMemo(() => totalsFor(monthEntries), [monthEntries])
  const allTime = useMemo(() => totalsFor(entries), [entries])

  const dueRecurring = useMemo(
    () => recurring.filter((item) => isRecurringDue(item, todayDate)),
    [recurring, todayDate],
  )
  const dueEmis = useMemo(
    () =>
      upcomingEmis(loans, 7, todayDate)
        .map((item) => ({
          item,
          loan: loans.find((l) => l.id === item.loanId) ?? null,
        }))
        .filter(
          (row): row is { item: ReturnType<typeof upcomingEmis>[number]; loan: Loan } =>
            row.loan !== null && canMarkLoanEmiPaid(row.loan, entries, todayDate),
        ),
    [loans, entries, todayDate],
  )

  const today = useMemo(() => totalsFor(entriesOn(entries, todayKey)), [entries, todayKey])

  const weeks = useMemo(() => {
    const thisWeek = startOfWeek(todayDate)
    return Array.from({ length: 8 }, (_, index) => {
      const start = addDays(thisWeek, (index - 7) * 7)
      const weekTotals = totalsFor(inRange(entries, start, addDays(start, 7)))
      return {
        label: start.toLocaleDateString('en-US', { day: 'numeric', month: 'short' }),
        in: weekTotals.in,
        out: weekTotals.out,
        highlight: index === 7,
      }
    })
  }, [entries, todayDate])

  const categories = useMemo(() => spendBreakdown(monthEntries).slice(0, 5), [monthEntries])
  const nonSpendOut = useMemo(() => nonSpendOutBreakdown(monthEntries), [monthEntries])
  const recent = useMemo(
    () => [...entries].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).slice(0, 7),
    [entries],
  )
  const people = useMemo(() => peopleLedger(entries), [entries])
  const activeAccountBalances = useMemo(
    () => accountBalances(accounts, entries).filter((row) => !row.account.archived),
    [accounts, entries],
  )
  const totalAccountsBalance = useMemo(
    () => activeAccountBalances.reduce((sum, row) => sum + row.balance, 0),
    [activeAccountBalances],
  )
  const savings = useMemo(() => savingsSummary(monthEntries, entries), [monthEntries, entries])

  if (status === 'loading' && entries.length === 0) return <MoneyPageSkeleton />
  if (status === 'error' && entries.length === 0) return <MoneyError onRetry={reload} />

  return (
    <div className="animate-rise">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
            Money
          </p>
          <h1 className="mt-2 text-[28px] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[32px]">
            Overview
          </h1>
          <p className="mt-2 max-w-md text-[13px] leading-relaxed text-ink-soft">
            {totals.count === 0
              ? 'Nothing recorded this month yet — one entry is enough to start.'
              : `${totals.count} entries this month · net ${formatMoney(totals.net)}.`}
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
            <kbd className="ml-0.5 hidden rounded border border-white/25 px-1 text-[10px] font-medium text-white/80 sm:inline dark:border-[#15132e]/25 dark:text-[#15132e]/70">
              N
            </kbd>
          </button>
        </div>
      </header>

      {dueRecurring.length > 0 ? (
        <Card className="mt-5 border-warning/40 bg-warning-soft/35 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-warning-soft text-warning">
                <Repeat className="size-4" strokeWidth={1.9} aria-hidden="true" />
              </span>
              <div>
                <p className="text-[13px] font-semibold text-ink">
                  Due now · {dueRecurring.length} recurring{' '}
                  {dueRecurring.length === 1 ? 'item' : 'items'}
                </p>
                <p className="text-[11.5px] text-ink-soft">
                  Confirm each entry to post it to this month&apos;s book.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/money/recurring"
                className="inline-flex h-8 items-center rounded-lg border border-line bg-surface px-2.5 text-[11.5px] font-medium text-ink-soft transition-colors hover:text-ink"
              >
                Manage
              </Link>
              {dueRecurring.length > 1 ? (
                <button
                  type="button"
                  onClick={() => generateRecurringEntries(dueRecurring)}
                  className="h-8 rounded-lg bg-accent px-3 text-[11.5px] font-semibold text-white transition-colors hover:bg-accent-hover dark:text-canvas"
                >
                  Generate all ({dueRecurring.length})
                </button>
              ) : null}
            </div>
          </div>

          <ul className="mt-3 divide-y divide-line/60 rounded-xl border border-line/70 bg-surface/90">
            {dueRecurring.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-medium text-ink">
                    {item.note || entryLabel(item.kind, item.category)}
                  </p>
                  <p className="text-[11px] text-muted">
                    Day {item.dayOfMonth} · {entryLabel(item.kind, item.category)}
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="text-[12.5px] font-semibold tabular-nums text-ink">
                    {formatMoney(item.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => generateRecurringEntries([item])}
                    className="h-7 rounded-lg bg-accent px-2.5 text-[11.5px] font-semibold text-white transition-colors hover:bg-accent-hover dark:text-canvas"
                  >
                    Add
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {dueEmis.length > 0 ? (
        <Card className="mt-4 border-accent/35 bg-accent-soft/25 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent-ink">
                <Landmark className="size-4" strokeWidth={1.9} aria-hidden="true" />
              </span>
              <div>
                <p className="text-[13px] font-semibold text-ink">
                  Upcoming EMIs · {dueEmis.length} due
                </p>
                <p className="text-[11.5px] text-ink-soft">
                  Tap Pay EMI to log money out and deduct from your bank account.
                </p>
              </div>
            </div>
            <Link
              to="/money/loans"
              className="inline-flex h-8 items-center rounded-lg border border-line bg-surface px-2.5 text-[11.5px] font-medium text-ink-soft transition-colors hover:text-ink"
            >
              All loans
            </Link>
          </div>

          <ul className="mt-3 divide-y divide-line/60 rounded-xl border border-line/70 bg-surface/90">
            {dueEmis.map(({ item, loan }) => (
              <li
                key={loan.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-medium text-ink">{loan.name}</p>
                  <p className="text-[11px] text-muted">
                    {item.daysAway < 0
                      ? `${Math.abs(item.daysAway)}d overdue`
                      : item.daysAway === 0
                        ? 'Due today'
                        : `Due ${formatShortDate(item.dueDate)} (in ${item.daysAway}d)`}
                    {loan.lender ? ` · ${loan.lender}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="text-[12.5px] font-semibold tabular-nums text-ink">
                    {formatMoney(item.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPayLoan(loan)}
                    className="h-7 rounded-lg bg-accent px-2.5 text-[11.5px] font-semibold text-white transition-colors hover:bg-accent-hover dark:text-canvas"
                  >
                    Pay EMI
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <MoneyStat
          label="Money in"
          value={formatMoney(totals.in)}
          note={`${monthEntries.filter((entry) => entry.direction === 'in').length} entries in`}
          tone="success"
        />
        <MoneyStat
          label="Money out"
          value={formatMoney(totals.out)}
          note={`${monthEntries.filter((entry) => entry.direction === 'out').length} entries out`}
          tone="danger"
        />
        <MoneyStat
          label="Net this month"
          value={formatMoney(totals.net)}
          note={`${Math.round(totals.savingsRate * 100)}% of income kept`}
          tone={totals.net >= 0 ? 'success' : 'danger'}
        />
        <MoneyStat
          label="Balance"
          value={formatMoney(allTime.net)}
          note="everything in, minus everything out"
        />
      </div>

      <p className="mt-2.5 text-[11.5px] text-muted">
        Net this month compares all cash in vs out. Savings rate compares real income vs real
        spending (loans and investments excluded).
      </p>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold tracking-[-0.015em]">Account balances</h2>
              <p className="mt-0.5 text-[11.5px] text-muted">
                {activeAccountBalances.length > 0
                  ? `${formatMoney(totalAccountsBalance)} across ${activeAccountBalances.length} ${activeAccountBalances.length === 1 ? 'account' : 'accounts'}`
                  : 'Add bank or cash accounts to see live balances.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {activeAccountBalances.length >= 2 ? (
                <button
                  type="button"
                  onClick={() => setTransferOpen(true)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-line bg-canvas/60 px-2.5 text-[11.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
                >
                  <ArrowRightLeft className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
                  Self transfer
                </button>
              ) : null}
              <Link
                to="/money/accounts"
                className="inline-flex h-8 items-center gap-1 text-[11.5px] font-medium text-muted transition-colors hover:text-ink"
              >
                Manage
                <ArrowRight className="size-3" strokeWidth={2} />
              </Link>
            </div>
          </div>

          {activeAccountBalances.length === 0 ? (
            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-dashed border-line bg-canvas/40 px-3.5 py-3">
              <span className="text-[12px] text-muted">No accounts added yet.</span>
              <Link
                to="/money/accounts"
                className="inline-flex h-7 items-center rounded-lg bg-accent px-2.5 text-[11.5px] font-semibold text-white hover:bg-accent-hover dark:text-canvas"
              >
                Add banks
              </Link>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-line/60">
              {activeAccountBalances.slice(0, 5).map(({ account, balance }) => (
                <li
                  key={account.id}
                  className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="truncate text-[13px] font-medium text-ink">{account.name}</span>
                    {account.linkedUpiApp ? (
                      <Badge tone="info">{upiAppMeta[account.linkedUpiApp].label}</Badge>
                    ) : null}
                  </div>
                  <span
                    className={cn(
                      'shrink-0 text-[13px] font-semibold tabular-nums',
                      balance < 0 ? 'text-danger' : 'text-ink',
                    )}
                  >
                    {formatMoney(balance)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-success-soft text-success">
                <PiggyBank className="size-4" strokeWidth={1.9} aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-[15px] font-semibold tracking-[-0.015em]">Savings manager</h2>
                <p className="text-[11.5px] text-muted">
                  Saved {formatMoney(savings.monthSaved)} this month ·{' '}
                  {formatMoney(savings.allTimeInvested)} invested overall
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openComposer({ direction: 'out', kind: 'investment' })}
              className="inline-flex h-8 items-center gap-1 rounded-xl border border-line bg-canvas/60 px-2.5 text-[11.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
            >
              <Plus className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
              Log saving
            </button>
          </div>

          <div
            className={cn(
              'mt-3.5 rounded-xl border px-3.5 py-2.5',
              savings.suggestion.tone === 'success'
                ? 'border-success/35 bg-success-soft/35'
                : savings.suggestion.tone === 'warning'
                  ? 'border-warning/40 bg-warning-soft/35'
                  : 'border-line bg-canvas/50',
            )}
          >
            <p className="text-[12.5px] font-semibold text-ink">{savings.suggestion.title}</p>
            <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-soft">
              {savings.suggestion.detail}
            </p>
          </div>

          {savings.investedItems.length > 0 ? (
            <div className="mt-3.5">
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted">
                What you&apos;ve saved
              </p>
              <ul className="mt-2 space-y-1.5">
                {savings.investedItems.slice(0, 4).map((item) => (
                  <li key={item.label} className="flex items-baseline justify-between gap-2 text-[12.5px]">
                    <span className="truncate font-medium text-ink-soft">
                      {item.label}
                      {item.count > 1 ? ` (${item.count})` : ''}
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-ink">
                      {formatMoney(item.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Money in vs out"
            description="The last eight weeks, Monday to Sunday."
            action={<InOutLegend />}
          />
          <div className="px-5 pb-5 pt-6">
            <InOutBars points={weeks} />
          </div>
        </Card>

        <Card className="flex flex-col p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold tracking-[-0.015em]">Today</h2>
              <p className="mt-1 text-[12px] text-muted">
                {todayDate.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'short' })}
              </p>
            </div>
            <button
              type="button"
              onClick={() => openComposer()}
              className="inline-flex h-8 items-center gap-1 rounded-xl border border-line px-2.5 text-[11.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
            >
              <Plus className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
              Add
            </button>
          </div>

          <dl className="mt-4 flex flex-1 flex-col justify-center gap-3">
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-[12px] text-muted">Money in</dt>
              <dd className="text-[13px] font-semibold tabular-nums text-success">
                {formatMoney(today.in)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-[12px] text-muted">Money out</dt>
              <dd className="text-[13px] font-semibold tabular-nums text-danger">
                {formatMoney(today.out)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-2 border-t border-line/70 pt-3">
              <dt className="text-[12px] font-medium text-ink-soft">Net</dt>
              <dd className="text-[15px] font-semibold tabular-nums">{formatMoney(today.net)}</dd>
            </div>
          </dl>

          <p className="mt-3 text-[10.5px] text-muted">
            {today.count === 0
              ? 'Nothing yet today — a quiet day.'
              : `${today.count} ${today.count === 1 ? 'entry' : 'entries'} recorded.`}
          </p>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader
            title="Where it went"
            description={`Spending categories in ${month.toLocaleDateString('en-US', { month: 'long' })}.`}
          />
          {categories.length === 0 && nonSpendOut.length === 0 ? (
            <EmptyState
              icon={Wallet}
              title="No spending yet"
              description="Once you record an expense, its category shows up here."
              className="py-8"
            />
          ) : (
            <div className="px-5 pb-5 pt-4">
              {categories.length === 0 ? (
                <p className="text-[12px] text-muted">No spending categories this month.</p>
              ) : (
                <ul className="space-y-3">
                  {categories.map((category) => (
                    <li key={category.key}>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-[12.5px] font-medium">{category.label}</span>
                        <span className="shrink-0 text-[11.5px] tabular-nums text-muted">
                          {formatCompactMoney(category.amount)}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-soft">
                        <div
                          className="h-full rounded-full bg-accent/70"
                          style={{ width: `${Math.max(category.share * 100, 2)}%` }}
                        />
                      </div>
                      <p className="mt-1 text-[10px] text-muted">
                        {Math.round(category.share * 100)}% · {category.count}{' '}
                        {category.count === 1 ? 'entry' : 'entries'}
                      </p>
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
                          {formatCompactMoney(item.amount)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader
            title="Recent"
            description="The last few things that moved."
            action={
              <Link
                to="/money/transactions"
                className="inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-[11.5px] font-medium text-muted transition-colors hover:text-accent-ink"
              >
                View all
                <ArrowRight className="size-3" aria-hidden="true" />
              </Link>
            }
          />
          <div className="px-3 pb-3 pt-2">
            {recent.length === 0 ? (
              <EmptyState
                icon={Wallet}
                title="An empty book"
                description="Add your first entry — salary, chai, anything."
                className="py-8"
                action={
                  <button
                    type="button"
                    onClick={() => openComposer()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-[12.5px] font-medium text-white transition-colors hover:bg-accent-hover dark:text-[#15132e]"
                  >
                    Add entry
                  </button>
                }
              />
            ) : (
              <ul>
                {recent.map((entry) => (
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
          </div>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader
          title="People"
          description="Money lent is not spending, and money borrowed is not income."
        />
        <div className="grid gap-5 px-5 pb-5 pt-3 sm:grid-cols-2">
          <div>
            <p className="text-[11px] font-medium text-muted">Owes you</p>
            {people.receivables.length === 0 ? (
              <p className="mt-2 text-[12px] text-muted">Nobody at the moment.</p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {people.receivables.map((person) => (
                  <li key={person.person} className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[12.5px] font-medium">{person.person}</span>
                    <span className="shrink-0 text-[12px] font-semibold tabular-nums text-success">
                      {formatMoney(person.balance)}
                    </span>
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
              <ul className="mt-2 space-y-1.5">
                {people.payables.map((person) => (
                  <li key={person.person} className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[12.5px] font-medium">{person.person}</span>
                    <span className="shrink-0 text-[12px] font-semibold tabular-nums text-warning">
                      {formatMoney(person.balance)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Card>

      {payLoan ? <PayEmiDialog loan={payLoan} onClose={() => setPayLoan(null)} /> : null}

      {transferOpen ? (
        <TransferDialog
          accounts={accounts}
          onClose={() => setTransferOpen(false)}
          onTransfer={(draft) => {
            transferBetweenAccounts(draft)
            notify(`${formatMoney(draft.amount)} transfer recorded.`)
          }}
        />
      ) : null}
    </div>
  )
}
