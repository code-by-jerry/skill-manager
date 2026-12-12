import { PencilLine, Trash2 } from 'lucide-react'
import { createElement, useState } from 'react'
import type { MoneyEntry } from '../../data/money/types'
import { cn } from '../../lib/cn'
import { formatSignedMoney } from '../../lib/money/format'
import { entryIcon, entryLabel, methodMeta, upiAppMeta } from '../../lib/money/meta'
import { useMoney } from '../../store/money-context'
import { ActionMenu } from '../ui/action-menu'

export function MoneyEntryRow({
  entry,
  onEdit,
  onDelete,
}: {
  entry: MoneyEntry
  onEdit: (entry: MoneyEntry) => void
  onDelete: (entry: MoneyEntry) => void
}) {
  const [confirming, setConfirming] = useState(false)
  const { accounts } = useMoney()
  const account = entry.accountId ? accounts.find((a) => a.id === entry.accountId) : undefined
  const MethodIcon = methodMeta[entry.method].icon
  const incoming = entry.direction === 'in'

  if (confirming) {
    return (
      <div className="flex items-center gap-3 rounded-xl bg-danger-soft/60 px-2 py-2.5">
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-medium text-ink">Delete this entry?</p>
          <p className="mt-0.5 truncate text-[10.5px] text-muted">
            {entryLabel(entry.kind, entry.category)} · {formatSignedMoney(entry.amount, entry.direction)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          className="h-7 rounded-lg border border-line bg-surface px-2.5 text-[11px] font-medium text-ink-soft transition-colors hover:bg-soft"
        >
          Keep
        </button>
        <button
          type="button"
          onClick={() => onDelete(entry)}
          className="h-7 rounded-lg bg-danger px-2.5 text-[11px] font-semibold text-white transition-opacity hover:opacity-90"
        >
          Delete
        </button>
      </div>
    )
  }

  return (
    <div className="group flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors duration-200 hover:bg-soft/60">
      <span
        className={cn(
          'grid size-8 shrink-0 place-items-center rounded-lg',
          incoming ? 'bg-success-soft text-success' : 'bg-soft text-ink-soft',
        )}
      >
        {createElement(entryIcon(entry.kind, entry.category), {
          className: 'size-4',
          strokeWidth: 1.9,
          'aria-hidden': true,
        })}
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate text-[12.5px] font-medium text-ink">
          {entry.note || entryLabel(entry.kind, entry.category)}
        </p>
        <p className="mt-0.5 flex items-center gap-1.5 truncate text-[10.5px] text-muted">
          <span>{entryLabel(entry.kind, entry.category)}</span>
          {entry.time ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{entry.time}</span>
            </>
          ) : null}
          {entry.person ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate">{entry.person}</span>
            </>
          ) : null}
          <span aria-hidden="true">·</span>
          <MethodIcon className="size-3" strokeWidth={2} aria-hidden="true" />
          <span>
            {entry.method === 'upi' && entry.upiApp
              ? upiAppMeta[entry.upiApp].label
              : methodMeta[entry.method].label}
          </span>
          {account ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate">{account.name}</span>
            </>
          ) : null}
        </p>
      </div>

      <span
        className={cn(
          'shrink-0 text-[12.5px] font-semibold tabular-nums',
          incoming ? 'text-success' : 'text-ink',
        )}
      >
        {formatSignedMoney(entry.amount, entry.direction)}
      </span>

      <ActionMenu
        label={`Actions for ${entry.note ?? entryLabel(entry.kind, entry.category)}`}
        actions={[
          { label: 'Edit entry', icon: PencilLine, onSelect: () => onEdit(entry) },
          { label: 'Delete entry', icon: Trash2, tone: 'danger', onSelect: () => setConfirming(true) },
        ]}
      />
    </div>
  )
}
