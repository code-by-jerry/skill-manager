import { X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type {
  MoneyDirection,
  MoneyKind,
  RecurringDraft,
  RecurringEntry,
  SpendCategory,
} from '../../data/money/types'
import { cn } from '../../lib/cn'
import { orderedKinds } from '../../lib/money/aggregate'
import {
  categoryMeta,
  expenseCategories,
  kindMeta,
  methodMeta,
  methods,
  needsPerson,
} from '../../lib/money/meta'
import { useProjects } from '../../store/projects-context'

const fieldClass =
  'h-9 w-full rounded-xl border border-line bg-surface px-3 text-[12.5px] text-ink placeholder:text-muted/70 transition-colors focus-visible:border-accent focus-visible:outline-none'

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string
  htmlFor: string
  children: ReactNode
}) {
  return (
    <label htmlFor={htmlFor} className="block">
      <span className="mb-1.5 block text-[11px] font-medium text-muted">{label}</span>
      {children}
    </label>
  )
}

interface RecurringDialogProps {
  item: RecurringEntry | null
  onClose: () => void
  onSave: (draft: RecurringDraft) => void
}

export function RecurringDialog({ item, onClose, onSave }: RecurringDialogProps) {
  const { projects } = useProjects()
  const [draft, setDraft] = useState<RecurringDraft>(() =>
    item
      ? {
          direction: item.direction,
          kind: item.kind,
          category: item.category ?? 'rent',
          method: item.method,
          amount: item.amount,
          note: item.note ?? '',
          person: item.person ?? '',
          projectId: item.projectId ?? '',
          dayOfMonth: item.dayOfMonth,
          active: item.active,
        }
      : {
          direction: 'out',
          kind: 'expense',
          category: 'rent',
          method: 'bank',
          amount: 0,
          note: '',
          person: '',
          projectId: '',
          dayOfMonth: 1,
          active: true,
        },
  )
  const [error, setError] = useState('')
  const amountRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => amountRef.current?.focus(), 80)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
        event.preventDefault()
        formRef.current?.requestSubmit()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [])

  const patch = (values: Partial<RecurringDraft>) =>
    setDraft((current) => ({ ...current, ...values }))

  const setDirection = (direction: MoneyDirection) => {
    if (draft.direction === direction) return
    patch({ direction, kind: direction === 'in' ? 'salary' : 'expense' })
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()

    if (!Number.isFinite(draft.amount) || draft.amount <= 0) {
      setError('Add an amount — even ₹1 counts.')
      amountRef.current?.focus()
      return
    }
    if (!Number.isFinite(draft.dayOfMonth) || draft.dayOfMonth < 1 || draft.dayOfMonth > 31) {
      setError('Due day must be between 1 and 31.')
      return
    }

    const kind: MoneyKind =
      kindMeta[draft.kind].direction === draft.direction
        ? draft.kind
        : draft.direction === 'in'
          ? 'salary'
          : 'expense'

    onSave({
      ...draft,
      kind,
      amount: Math.round(draft.amount),
      dayOfMonth: Math.round(draft.dayOfMonth),
      note: draft.note.trim(),
      person: draft.person.trim(),
    })
    onClose()
  }

  const kinds = orderedKinds(draft.direction)

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="recurring-dialog-title"
    >
      <button
        type="button"
        aria-label="Close without saving"
        tabIndex={-1}
        onClick={onClose}
        className="animate-fade absolute inset-0 cursor-default bg-ink/20 backdrop-blur-[2px]"
      />

      <div className="animate-slide-in relative flex h-full w-full flex-col border-l border-line bg-surface shadow-lift sm:max-w-[440px]">
        <header className="flex items-start justify-between gap-4 border-b border-line/70 px-5 py-4">
          <div className="min-w-0">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">
              {item ? 'Edit recurring' : 'New recurring'}
            </p>
            <h2
              id="recurring-dialog-title"
              className="mt-1 text-[17px] font-semibold tracking-[-0.02em]"
            >
              {item ? 'Update monthly rule' : 'Monthly recurring rule'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-soft hover:text-ink"
          >
            <X className="size-4" strokeWidth={1.9} />
          </button>
        </header>

        <form ref={formRef} onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
            <div className="grid grid-cols-2 rounded-xl bg-soft p-1">
              {(['out', 'in'] as const).map((direction) => (
                <button
                  key={direction}
                  type="button"
                  onClick={() => setDirection(direction)}
                  className={cn(
                    'h-8 rounded-lg text-[12.5px] font-medium transition-colors',
                    draft.direction === direction
                      ? 'bg-surface text-ink shadow-card'
                      : 'text-muted hover:text-ink',
                  )}
                >
                  {direction === 'out' ? 'Money out' : 'Money in'}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Amount (₹)" htmlFor="rec-amount">
                <input
                  ref={amountRef}
                  id="rec-amount"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  value={draft.amount || ''}
                  onChange={(event) => {
                    setError('')
                    const parsed = Number.parseInt(event.target.value, 10)
                    patch({ amount: Number.isNaN(parsed) ? 0 : Math.max(0, parsed) })
                  }}
                  placeholder="14000"
                  className={cn(fieldClass, 'tabular-nums')}
                />
              </Field>

              <Field label="Day of month (1-31)" htmlFor="rec-day">
                <input
                  id="rec-day"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={31}
                  step={1}
                  value={draft.dayOfMonth || ''}
                  onChange={(event) => {
                    setError('')
                    const parsed = Number.parseInt(event.target.value, 10)
                    patch({ dayOfMonth: Number.isNaN(parsed) ? 1 : parsed })
                  }}
                  className={cn(fieldClass, 'tabular-nums')}
                />
              </Field>
            </div>

            <Field label="Kind" htmlFor="rec-kind">
              <select
                id="rec-kind"
                value={draft.kind}
                onChange={(event) => patch({ kind: event.target.value as MoneyKind })}
                className={fieldClass}
              >
                {kinds.map((kind) => (
                  <option key={kind} value={kind}>
                    {kindMeta[kind].label}
                  </option>
                ))}
              </select>
            </Field>

            <div className="grid grid-cols-2 gap-3">
              {draft.kind === 'expense' ? (
                <Field label="Category" htmlFor="rec-category">
                  <select
                    id="rec-category"
                    value={draft.category}
                    onChange={(event) =>
                      patch({ category: event.target.value as SpendCategory })
                    }
                    className={fieldClass}
                  >
                    {expenseCategories.map((category) => (
                      <option key={category} value={category}>
                        {categoryMeta[category].label}
                      </option>
                    ))}
                  </select>
                </Field>
              ) : null}

              <Field label="Method" htmlFor="rec-method">
                <select
                  id="rec-method"
                  value={draft.method}
                  onChange={(event) =>
                    patch({ method: event.target.value as RecurringDraft['method'] })
                  }
                  className={fieldClass}
                >
                  {methods.map((method) => (
                    <option key={method} value={method}>
                      {methodMeta[method].label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <Field label="Label / note" htmlFor="rec-note">
              <input
                id="rec-note"
                value={draft.note}
                onChange={(event) => patch({ note: event.target.value })}
                placeholder="Rent, Internet bill, Monthly salary..."
                className={fieldClass}
              />
            </Field>

            {needsPerson(draft.kind) ? (
              <Field label="Person (optional)" htmlFor="rec-person">
                <input
                  id="rec-person"
                  value={draft.person}
                  onChange={(event) => patch({ person: event.target.value })}
                  placeholder="Who is this with?"
                  className={fieldClass}
                />
              </Field>
            ) : null}

            <Field label="Project (optional)" htmlFor="rec-project">
              <select
                id="rec-project"
                value={draft.projectId}
                onChange={(event) => patch({ projectId: event.target.value })}
                className={fieldClass}
              >
                <option value="">No project</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </Field>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-soft/40 px-3.5 py-2.5">
              <input
                type="checkbox"
                checked={draft.active}
                onChange={(event) => patch({ active: event.target.checked })}
                className="size-4 rounded border-line accent-accent"
              />
              <span className="text-[12.5px] text-ink">
                Active — prompt me when due each month
              </span>
            </label>
          </div>

          <footer className="border-t border-line/70 bg-surface px-5 py-3.5">
            {error ? (
              <p role="alert" className="mb-2 text-[11.5px] font-medium text-danger">
                {error}
              </p>
            ) : null}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-9 rounded-xl border border-line px-3.5 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="ml-auto h-9 rounded-xl bg-accent px-4 text-[12.5px] font-semibold text-white transition-all duration-200 hover:bg-accent-hover dark:text-canvas"
              >
                {item ? 'Save changes' : 'Add rule'}
              </button>
            </div>
            <p className="mt-2 text-[10.5px] text-muted">
              Entries are only created when you confirm from the Due now banner.
            </p>
          </footer>
        </form>
      </div>
    </div>
  )
}
