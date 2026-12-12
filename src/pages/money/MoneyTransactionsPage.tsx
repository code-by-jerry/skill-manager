import { Download, Plus, SearchX, Wallet } from 'lucide-react'
import { useMemo, useState } from 'react'
import { MoneyEntryRow } from '../../components/money/MoneyEntryRow'
import { MoneyError, MoneyPageSkeleton } from '../../components/money/MoneyStates'
import { Card } from '../../components/ui/card'
import { EmptyState } from '../../components/ui/empty-state'
import { FilterSelect } from '../../components/ui/filter-select'
import { addDays, addMonths, startOfMonth, toISODate } from '../../lib/date'
import { exportMoneyCsv } from '../../lib/money/export'
import { groupByDate } from '../../lib/money/aggregate'
import { formatMoney } from '../../lib/money/format'
import { entryLabel, methodMeta, methods } from '../../lib/money/meta'
import { isOwnedProject } from '../../lib/projects/shared'
import { useAuth } from '../../store/auth-context'
import { useComposer } from '../../store/composer-context'
import { useMoney } from '../../store/money-context'
import { useProjects } from '../../store/projects-context'

type Period = 'this-month' | 'last-month' | 'last-30' | 'all'

const periodOptions = [
  { value: 'this-month', label: 'This month' },
  { value: 'last-month', label: 'Last month' },
  { value: 'last-30', label: 'Last 30 days' },
  { value: 'all', label: 'All entries' },
]

function rangeFor(period: Period): { from: string; to: string } | null {
  const now = new Date()
  const currentMonth = startOfMonth(now)

  if (period === 'this-month') {
    return { from: toISODate(currentMonth), to: toISODate(addMonths(currentMonth, 1)) }
  }
  if (period === 'last-month') {
    return {
      from: toISODate(addMonths(currentMonth, -1)),
      to: toISODate(currentMonth),
    }
  }
  if (period === 'last-30') {
    return { from: toISODate(addDays(now, -29)), to: toISODate(addDays(now, 1)) }
  }
  return null
}

export function MoneyTransactionsPage() {
  const { user } = useAuth()
  const { status, entries, accounts, reload, openComposer, deleteEntry } = useMoney()
  const { projects } = useProjects()
  const { notify } = useComposer()
  const [query, setQuery] = useState('')
  const [direction, setDirection] = useState('all')
  const [method, setMethod] = useState('all')
  const [accountFilter, setAccountFilter] = useState('all')
  const [project, setProject] = useState('all')
  const [period, setPeriod] = useState<Period>('this-month')

  const filtered = useMemo(() => {
    const range = rangeFor(period)
    const needle = query.trim().toLowerCase()

    return entries
      .filter((entry) => {
        if (direction !== 'all' && entry.direction !== direction) return false
        if (method !== 'all' && entry.method !== method) return false
        if (accountFilter !== 'all' && (entry.accountId ?? '') !== accountFilter) return false
        if (project !== 'all' && entry.projectId !== project) return false
        if (range && (entry.date < range.from || entry.date >= range.to)) return false
        if (!needle) return true

        const haystack = [
          entry.note ?? '',
          entry.person ?? '',
          entryLabel(entry.kind, entry.category),
          entry.amount.toString(),
          methodMeta[entry.method].label,
        ]
          .join(' ')
          .toLowerCase()
        return haystack.includes(needle)
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
  }, [entries, direction, method, accountFilter, project, period, query])

  const groups = useMemo(() => groupByDate(filtered), [filtered])
  const totalIn = filtered.filter((entry) => entry.direction === 'in').reduce((total, entry) => total + entry.amount, 0)
  const totalOut = filtered.filter((entry) => entry.direction === 'out').reduce((total, entry) => total + entry.amount, 0)
  const filtering =
    query.trim() !== '' ||
    direction !== 'all' ||
    method !== 'all' ||
    accountFilter !== 'all' ||
    project !== 'all' ||
    period !== 'this-month'

  const handleExport = () => {
    const count = exportMoneyCsv(filtered)
    notify(`${count} ${count === 1 ? 'entry' : 'entries'} exported.`)
  }

  if (status === 'loading' && entries.length === 0) return <MoneyPageSkeleton />
  if (status === 'error' && entries.length === 0) return <MoneyError onRetry={reload} />

  return (
    <div className="animate-rise">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">Money</p>
          <h1 className="mt-2 text-[28px] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[32px]">
            Transactions
          </h1>
          <p className="mt-2 max-w-md text-[13px] leading-relaxed text-ink-soft">
            Every rupee in and out, grouped by the day it happened.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            disabled={filtered.length === 0}
            className="inline-flex h-[38px] items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="size-3.5" strokeWidth={2} aria-hidden="true" />
            Export CSV
          </button>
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

      <Card className="mt-6 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[180px] flex-1">
            <input
              type="text"
              role="searchbox"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search notes, people, amounts…"
              aria-label="Search transactions"
              className="h-9 w-full rounded-xl border border-line bg-canvas/60 px-3 text-[12.5px] text-ink transition-colors placeholder:text-muted/70 focus:border-accent focus:bg-surface"
            />
          </div>

          <FilterSelect
            label="Direction"
            value={direction}
            onChange={setDirection}
            options={[
              { value: 'all', label: 'In and out' },
              { value: 'in', label: 'Money in' },
              { value: 'out', label: 'Money out' },
            ]}
          />

          <FilterSelect
            label="Method"
            value={method}
            onChange={setMethod}
            options={[
              { value: 'all', label: 'Any method' },
              ...methods.map((item) => ({ value: item, label: methodMeta[item].label })),
            ]}
          />

          {accounts.length > 0 ? (
            <FilterSelect
              label="Account"
              value={accountFilter}
              onChange={setAccountFilter}
              options={[
                { value: 'all', label: 'All accounts' },
                ...accounts.map((acc) => ({ value: acc.id, label: acc.name })),
              ]}
            />
          ) : null}

          <FilterSelect
            label="Project"
            value={project}
            onChange={setProject}
            options={[
              { value: 'all', label: 'All projects' },
              ...projects
                .filter((item) => isOwnedProject(item, user?.uid))
                .map((item) => ({ value: item.id, label: item.name })),
            ]}
          />

          <FilterSelect
            label="Period"
            value={period}
            onChange={(value) => setPeriod(value as Period)}
            options={periodOptions}
          />

          {filtering ? (
            <button
              type="button"
              onClick={() => {
                setQuery('')
                setDirection('all')
                setMethod('all')
                setAccountFilter('all')
                setProject('all')
                setPeriod('this-month')
              }}
              className="h-9 rounded-xl px-2.5 text-[12px] font-medium text-muted transition-colors hover:text-ink"
            >
              Clear
            </button>
          ) : null}
        </div>
      </Card>

      <p className="mt-3 px-1 text-[11.5px] text-muted">
        {filtered.length} of {entries.length} entries
      </p>

      <Card className="mt-2">
        {groups.length === 0 ? (
          <EmptyState
            icon={query.trim() ? SearchX : Wallet}
            title={query.trim() ? 'Nothing matches that' : 'No entries in this range'}
            description={
              query.trim()
                ? 'Try a shorter search, or loosen one of the filters.'
                : 'Change the period, or add the first entry for it.'
            }
            action={
              <button
                type="button"
                onClick={() => openComposer()}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-[12.5px] font-medium text-white transition-colors hover:bg-accent-hover dark:text-[#15132e]"
              >
                <Plus className="size-3.5" strokeWidth={2.3} aria-hidden="true" />
                Add entry
              </button>
            }
          />
        ) : (
          <div className="divide-y divide-line/70">
            {groups.map((group) => (
              <section key={group.date} className="px-3 py-2">
                <div className="flex items-baseline justify-between gap-3 px-2 py-1.5">
                  <h2 className="text-[11.5px] font-semibold text-ink-soft">
                    {new Date(`${group.date}T00:00:00`).toLocaleDateString('en-US', {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                    })}
                  </h2>
                  <p className="text-[10.5px] tabular-nums text-muted">
                    <span className="text-success">+{formatMoney(group.in)}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="text-danger">−{formatMoney(group.out)}</span>
                  </p>
                </div>
                <ul>
                  {group.entries.map((entry) => (
                    <li key={entry.id}>
                      <MoneyEntryRow
                        entry={entry}
                        onEdit={(item) => openComposer({ entryId: item.id })}
                        onDelete={(item) => deleteEntry(item.id)}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </Card>

      {filtered.length > 0 ? (
        <p className="mt-3 px-1 text-[11.5px] text-muted">
          In {formatMoney(totalIn)} · Out {formatMoney(totalOut)} · Net{' '}
          <span className={totalIn - totalOut >= 0 ? 'text-success' : 'text-danger'}>
            {formatMoney(totalIn - totalOut)}
          </span>
        </p>
      ) : null}
    </div>
  )
}
