import { ChevronDown, X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type {
  MoneyDirection,
  MoneyEntryDraft,
  MoneyKind,
  MoneyMethod,
  SpendCategory,
} from '../../data/money/types'
import { toISODate } from '../../lib/date'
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
import { formatMoney } from '../../lib/money/format'
import { useComposer } from '../../store/composer-context'
import { useMoney } from '../../store/money-context'
import { useProjects } from '../../store/projects-context'

const fieldClass =
  'mt-1.5 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2 text-[12.5px] text-ink transition-colors duration-200 focus:border-accent focus:bg-surface'

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-[11.5px] font-medium text-ink-soft">
        {label}
      </label>
      {children}
    </div>
  )
}

const emptyDraft = (date: string, direction: MoneyDirection, kind?: MoneyKind): MoneyEntryDraft => ({
  date,
  time: '',
  direction,
  kind: kind ?? (direction === 'in' ? 'salary' : 'expense'),
  category: 'food',
  method: 'upi',
  amount: 0,
  note: '',
  person: '',
  projectId: '',
  loanId: '',
})

export function MoneyComposer() {
  const { composer, entries, closeComposer, addEntry, updateEntry } = useMoney()
  const { projects } = useProjects()
  const { notify } = useComposer()

  const editing = composer.entryId ? entries.find((entry) => entry.id === composer.entryId) ?? null : null

  const [draft, setDraft] = useState<MoneyEntryDraft>(() =>
    emptyDraft(toISODate(new Date()), 'out'),
  )
  const [error, setError] = useState('')
  const [expanded, setExpanded] = useState(true)
  const amountRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (!composer.open) return

    if (composer.entryId) {
      const entry = entries.find((item) => item.id === composer.entryId)
      setDraft({
        date: entry?.date ?? toISODate(new Date()),
        time: entry?.time ?? '',
        direction: entry?.direction ?? 'out',
        kind: entry?.kind ?? 'expense',
        category: entry?.category ?? 'food',
        method: entry?.method ?? 'upi',
        amount: entry?.amount ?? 0,
        note: entry?.note ?? '',
        person: entry?.person ?? '',
        projectId: entry?.projectId ?? '',
        loanId: entry?.loanId ?? '',
      })
      setExpanded(true)
    } else {
      const direction = composer.direction ?? 'out'
      setDraft(emptyDraft(composer.date ?? toISODate(new Date()), direction, composer.kind ?? undefined))
      setExpanded(!composer.date)
    }

    setError('')
    const focusTimer = window.setTimeout(() => amountRef.current?.focus(), 90)
    return () => window.clearTimeout(focusTimer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [composer.open, composer.entryId, composer.date, composer.direction, composer.kind])

  useEffect(() => {
    if (!composer.open) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        closeComposer()
      }
      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
        event.preventDefault()
        formRef.current?.requestSubmit()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [composer.open, closeComposer])

  useEffect(() => {
    if (!composer.open) return

    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [composer.open])

  if (!composer.open) return null

  const patch = (values: Partial<MoneyEntryDraft>) =>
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

    const kind = kindMeta[draft.kind].direction === draft.direction ? draft.kind : (draft.direction === 'in' ? 'salary' : 'expense')
    const next = { ...draft, kind }

    if (editing) {
      updateEntry(editing.id, next)
      notify('Entry updated.')
    } else {
      addEntry(next)
      notify(
        next.direction === 'in'
          ? `${formatMoney(next.amount)} recorded as money in.`
          : `${formatMoney(next.amount)} recorded as money out.`,
      )
    }

    closeComposer()
  }

  const kinds = orderedKinds(draft.direction)
  const summary = `${kindMeta[draft.kind].label} · ${methodMeta[draft.method].label}${
    draft.kind === 'expense' ? ` · ${categoryMeta[draft.category].label}` : ''
  }`

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="money-composer-title"
    >
      <button
        type="button"
        aria-label="Close without saving"
        tabIndex={-1}
        onClick={closeComposer}
        className="animate-fade absolute inset-0 cursor-default bg-ink/20 backdrop-blur-[2px]"
      />

      <div className="animate-slide-in relative flex h-full w-full flex-col border-l border-line bg-surface shadow-lift sm:max-w-[440px]">
        <header className="flex items-start justify-between gap-4 border-b border-line/70 px-5 py-4">
          <div className="min-w-0">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">
              {editing ? 'Edit entry' : 'New entry'}
            </p>
            <h2 id="money-composer-title" className="mt-1 text-[17px] font-semibold tracking-[-0.02em]">
              {editing ? 'Fix the details' : 'What moved?'}
            </h2>
          </div>
          <button
            type="button"
            onClick={closeComposer}
            aria-label="Close"
            className="grid size-8 shrink-0 place-items-center rounded-xl text-muted transition-colors hover:bg-soft hover:text-ink"
          >
            <X className="size-4" strokeWidth={2} aria-hidden="true" />
          </button>
        </header>

        <form ref={formRef} onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 overflow-y-auto px-5 py-4">
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-canvas/50 p-1">
              {(['in', 'out'] as MoneyDirection[]).map((direction) => (
                <button
                  key={direction}
                  type="button"
                  aria-pressed={draft.direction === direction}
                  onClick={() => setDirection(direction)}
                  className={cn(
                    'h-8 rounded-lg text-[12px] font-medium transition-colors duration-200',
                    draft.direction === direction
                      ? direction === 'in'
                        ? 'bg-success-soft text-success shadow-card'
                        : 'bg-danger-soft text-danger shadow-card'
                      : 'text-muted hover:text-ink',
                  )}
                >
                  {direction === 'in' ? 'Money in' : 'Money out'}
                </button>
              ))}
            </div>

            <label htmlFor="money-amount" className="mt-4 block text-[11.5px] font-medium text-ink-soft">
              Amount
            </label>
            <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-line bg-canvas/60 px-3 focus-within:border-accent focus-within:bg-surface">
              <span className="text-[22px] font-medium text-muted" aria-hidden="true">
                ₹
              </span>
              <input
                id="money-amount"
                ref={amountRef}
                type="number"
                inputMode="decimal"
                min={1}
                step={1}
                value={draft.amount || ''}
                onChange={(event) => patch({ amount: Number(event.target.value) })}
                placeholder="0"
                className="h-14 w-full bg-transparent text-[28px] font-semibold tracking-[-0.03em] text-ink outline-none placeholder:text-muted/50"
              />
            </div>

            <div className="mt-3.5">
              <Field label="Type" htmlFor="money-kind">
                <select
                  id="money-kind"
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
            </div>

            {draft.kind === 'expense' ? (
              <div className="mt-3.5">
                <Field label="Category" htmlFor="money-category">
                  <select
                    id="money-category"
                    value={draft.category}
                    onChange={(event) => patch({ category: event.target.value as SpendCategory })}
                    className={fieldClass}
                  >
                    {expenseCategories.map((category) => (
                      <option key={category} value={category}>
                        {categoryMeta[category].label}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            ) : null}

            <div className="mt-3.5">
              <span className="block text-[11.5px] font-medium text-ink-soft">Paid with</span>
              <div className="mt-1.5 grid grid-cols-4 gap-1 rounded-xl border border-line bg-canvas/50 p-1">
                {methods.map((method) => {
                  const Icon = methodMeta[method].icon
                  return (
                    <button
                      key={method}
                      type="button"
                      aria-pressed={draft.method === method}
                      onClick={() => patch({ method: method as MoneyMethod })}
                      className={cn(
                        'flex h-8 items-center justify-center gap-1 rounded-lg text-[11px] font-medium transition-colors duration-200',
                        draft.method === method
                          ? 'bg-surface text-ink shadow-card'
                          : 'text-muted hover:text-ink',
                      )}
                    >
                      <Icon className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
                      {methodMeta[method].label}
                    </button>
                  )
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setExpanded((current) => !current)}
              aria-expanded={expanded}
              aria-controls="money-details"
              className="mt-4 flex w-full items-center justify-between gap-3 rounded-xl border border-line bg-canvas/40 px-3 py-2.5 text-left transition-colors duration-200 hover:bg-soft/60"
            >
              <span className="truncate text-[12px] font-medium text-ink-soft">{summary}</span>
              <ChevronDown
                className={cn(
                  'size-3.5 shrink-0 text-muted transition-transform duration-200',
                  expanded && 'rotate-180',
                )}
                strokeWidth={2}
                aria-hidden="true"
              />
            </button>

            {expanded ? (
              <div id="money-details" className="animate-fade mt-3.5 space-y-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Date" htmlFor="money-date">
                    <input
                      id="money-date"
                      type="date"
                      value={draft.date}
                      onChange={(event) => patch({ date: event.target.value || toISODate(new Date()) })}
                      className={fieldClass}
                    />
                  </Field>
                  <Field label="Time (optional)" htmlFor="money-time">
                    <input
                      id="money-time"
                      type="time"
                      value={draft.time}
                      onChange={(event) => patch({ time: event.target.value })}
                      className={fieldClass}
                    />
                  </Field>
                </div>

                {needsPerson(draft.kind) ? (
                  <Field label="Person" htmlFor="money-person">
                    <input
                      id="money-person"
                      value={draft.person}
                      onChange={(event) => patch({ person: event.target.value })}
                      placeholder="Who is this with?"
                      className={fieldClass}
                    />
                  </Field>
                ) : null}

                <Field label="Project (optional)" htmlFor="money-project">
                  <select
                    id="money-project"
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

                <Field label="Note" htmlFor="money-note">
                  <input
                    id="money-note"
                    value={draft.note}
                    onChange={(event) => patch({ note: event.target.value })}
                    placeholder="Optional — a few words is enough"
                    className={fieldClass}
                  />
                </Field>
              </div>
            ) : null}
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
                onClick={closeComposer}
                className="h-9 rounded-xl border border-line px-3.5 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!draft.amount || draft.amount <= 0}
                className="ml-auto h-9 rounded-xl bg-accent px-4 text-[12.5px] font-semibold text-white transition-all duration-200 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40 dark:text-[#15132e]"
              >
                {editing ? 'Save changes' : 'Add entry'}
              </button>
            </div>
            <p className="mt-2 text-[10.5px] text-muted">
              <kbd className="rounded border border-line bg-soft px-1 py-px font-sans text-[10px]">N</kbd>{' '}
              opens this inside Money ·{' '}
              <kbd className="rounded border border-line bg-soft px-1 py-px font-sans text-[10px]">⌘↵</kbd>{' '}
              saves
            </p>
          </footer>
        </form>
      </div>
    </div>
  )
}
