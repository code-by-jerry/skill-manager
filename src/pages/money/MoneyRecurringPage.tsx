import { Pause, Pencil, Play, Plus, Repeat, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { RecurringDialog } from '../../components/money/RecurringDialog'
import { MoneyError, MoneyPageSkeleton } from '../../components/money/MoneyStates'
import { Badge } from '../../components/ui/badge'
import { Card } from '../../components/ui/card'
import { ConfirmDialog } from '../../components/ui/confirm-dialog'
import { EmptyState } from '../../components/ui/empty-state'
import type { RecurringEntry } from '../../data/money/types'
import { cn } from '../../lib/cn'
import { formatSignedMoney } from '../../lib/money/format'
import { isRecurringDue } from '../../lib/money/loans'
import { entryLabel, methodMeta } from '../../lib/money/meta'
import { useClock } from '../../store/clock-context'
import { useMoney } from '../../store/money-context'

export function MoneyRecurringPage() {
  const { todayDate: todayRef } = useClock()
  const {
    status,
    recurring,
    reload,
    addRecurring,
    updateRecurring,
    deleteRecurring,
    generateRecurringEntries,
  } = useMoney()

  const [dialogState, setDialogState] = useState<{ open: boolean; item: RecurringEntry | null }>({
    open: false,
    item: null,
  })
  const [confirmDelete, setConfirmDelete] = useState<RecurringEntry | null>(null)

  const dueNow = useMemo(
    () => recurring.filter((item) => isRecurringDue(item, todayRef)),
    [recurring, todayRef],
  )
  const activeRules = useMemo(
    () => recurring.filter((item) => item.active),
    [recurring],
  )
  const pausedRules = useMemo(
    () => recurring.filter((item) => !item.active),
    [recurring],
  )

  if (status === 'loading' && recurring.length === 0) return <MoneyPageSkeleton />
  if (status === 'error' && recurring.length === 0) return <MoneyError onRetry={reload} />

  const toggleActive = (item: RecurringEntry) => {
    updateRecurring(item.id, {
      direction: item.direction,
      kind: item.kind,
      category: item.category ?? 'rent',
      method: item.method,
      amount: item.amount,
      note: item.note ?? '',
      person: item.person ?? '',
      projectId: item.projectId ?? '',
      dayOfMonth: item.dayOfMonth,
      active: !item.active,
    })
  }

  const renderRuleRow = (item: RecurringEntry) => {
    const due = isRecurringDue(item, todayRef)
    const title = item.note || entryLabel(item.kind, item.category)

    return (
      <li
        key={item.id}
        className="flex flex-wrap items-center justify-between gap-3 border-b border-line/60 px-4 py-3.5 last:border-b-0 sm:px-5"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate text-[13.5px] font-medium text-ink">{title}</span>
            {due ? <Badge tone="warning">Due now</Badge> : null}
            {!item.active ? <Badge tone="neutral">Paused</Badge> : null}
          </div>
          <p className="mt-0.5 text-[11.5px] text-muted">
            Day {item.dayOfMonth} · {entryLabel(item.kind, item.category)} · {methodMeta[item.method].label}
            {item.lastGeneratedMonth ? ` · Last added ${item.lastGeneratedMonth}` : ' · Not generated yet'}
          </p>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <span
            className={cn(
              'text-[13.5px] font-semibold tabular-nums',
              item.direction === 'in' ? 'text-success' : 'text-ink',
            )}
          >
            {formatSignedMoney(item.amount, item.direction)}
          </span>

          {due ? (
            <button
              type="button"
              onClick={() => generateRecurringEntries([item])}
              className="h-8 rounded-lg bg-accent px-2.5 text-[11.5px] font-semibold text-white transition-colors hover:bg-accent-hover dark:text-canvas"
            >
              Add now
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => toggleActive(item)}
            aria-label={item.active ? 'Pause rule' : 'Resume rule'}
            title={item.active ? 'Pause' : 'Resume'}
            className="grid size-8 place-items-center rounded-lg border border-line text-muted transition-colors hover:bg-soft hover:text-ink"
          >
            {item.active ? (
              <Pause className="size-3.5" strokeWidth={1.9} />
            ) : (
              <Play className="size-3.5" strokeWidth={1.9} />
            )}
          </button>

          <button
            type="button"
            onClick={() => setDialogState({ open: true, item })}
            aria-label="Edit rule"
            title="Edit"
            className="grid size-8 place-items-center rounded-lg border border-line text-muted transition-colors hover:bg-soft hover:text-ink"
          >
            <Pencil className="size-3.5" strokeWidth={1.9} />
          </button>

          <button
            type="button"
            onClick={() => setConfirmDelete(item)}
            aria-label="Delete rule"
            title="Delete"
            className="grid size-8 place-items-center rounded-lg border border-line text-muted transition-colors hover:border-danger/40 hover:bg-danger-soft hover:text-danger"
          >
            <Trash2 className="size-3.5" strokeWidth={1.9} />
          </button>
        </div>
      </li>
    )
  }

  return (
    <div className="animate-rise">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">Money</p>
          <h1 className="mt-1.5 text-[28px] font-semibold leading-[1.12] tracking-[-0.03em]">
            Recurring
          </h1>
          <p className="mt-1.5 text-[13.5px] text-ink-soft">
            Monthly rules like rent, salary, or subscriptions. Nothing posts until you confirm.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setDialogState({ open: true, item: null })}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-accent-hover dark:text-canvas"
        >
          <Plus className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
          Add recurring
        </button>
      </header>

      {dueNow.length > 0 ? (
        <Card className="mt-6 border-warning/40 bg-warning-soft/40 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[13px] font-semibold text-ink">
                {dueNow.length} {dueNow.length === 1 ? 'item is' : 'items are'} due this month
              </p>
              <p className="mt-0.5 text-[12px] text-ink-soft">
                Confirm to create the Money entries and mark them generated for this month.
              </p>
            </div>
            <button
              type="button"
              onClick={() => generateRecurringEntries(dueNow)}
              className="h-8 rounded-lg bg-accent px-3 text-[12px] font-semibold text-white transition-colors hover:bg-accent-hover dark:text-canvas"
            >
              Generate all ({dueNow.length})
            </button>
          </div>
        </Card>
      ) : null}

      {recurring.length === 0 ? (
        <Card className="mt-6">
          <EmptyState
            icon={Repeat}
            title="No recurring rules yet"
            description="Save monthly rules like rent, salary, or Wi-Fi so you can post them in one tap when due."
            action={
              <button
                type="button"
                onClick={() => setDialogState({ open: true, item: null })}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-4 text-[12.5px] font-semibold text-white transition-colors hover:bg-accent-hover dark:text-canvas"
              >
                <Plus className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
                Add recurring rule
              </button>
            }
          />
        </Card>
      ) : (
        <div className="mt-6 space-y-6">
          <section className="space-y-2.5">
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">
              Active ({activeRules.length})
            </h2>
            {activeRules.length === 0 ? (
              <Card className="p-5 text-[12.5px] text-muted">No active rules.</Card>
            ) : (
              <Card className="overflow-hidden">
                <ul>{activeRules.map(renderRuleRow)}</ul>
              </Card>
            )}
          </section>

          {pausedRules.length > 0 ? (
            <section className="space-y-2.5">
              <h2 className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">
                Paused ({pausedRules.length})
              </h2>
              <Card className="overflow-hidden">
                <ul>{pausedRules.map(renderRuleRow)}</ul>
              </Card>
            </section>
          ) : null}
        </div>
      )}

      {dialogState.open ? (
        <RecurringDialog
          key={dialogState.item?.id ?? 'new'}
          item={dialogState.item}
          onClose={() => setDialogState({ open: false, item: null })}
          onSave={(draft) => {
            if (dialogState.item) {
              updateRecurring(dialogState.item.id, draft)
            } else {
              addRecurring(draft)
            }
          }}
        />
      ) : null}

      {confirmDelete ? (
        <ConfirmDialog
          title={`Delete "${confirmDelete.note || entryLabel(confirmDelete.kind, confirmDelete.category)}"?`}
          description="This removes the monthly rule. Entries already generated in Transactions stay untouched."
          confirmLabel="Delete rule"
          confirmTone="danger"
          onConfirm={() => {
            deleteRecurring(confirmDelete.id)
            setConfirmDelete(null)
          }}
          onCancel={() => setConfirmDelete(null)}
        />
      ) : null}
    </div>
  )
}
