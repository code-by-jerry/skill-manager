import { X } from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import type { Milestone, MilestoneDraft } from '../../data/types'

const fieldClass =
  'mt-1.5 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2 text-[12.5px] text-ink transition-colors duration-200 focus:border-accent focus:bg-surface'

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
    <div>
      <label htmlFor={htmlFor} className="block text-[11.5px] font-medium text-ink-soft">
        {label}
      </label>
      {children}
    </div>
  )
}

export function MilestoneDialog({
  milestone,
  onClose,
  onSave,
}: {
  /** When passed, the dialog edits that milestone instead of creating one. */
  milestone?: Milestone
  onClose: () => void
  onSave: (draft: MilestoneDraft) => void
}) {
  const [draft, setDraft] = useState<MilestoneDraft>({
    title: milestone?.title ?? '',
    dueDate: milestone?.dueDate ?? null,
  })
  const [error, setError] = useState('')

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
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

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()

    if (!draft.title.trim()) {
      setError('Name the milestone — a short phrase is enough.')
      return
    }

    onSave(draft)
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="milestone-dialog-title"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close without saving"
        onClick={onClose}
        className="animate-fade absolute inset-0 cursor-default bg-ink/20 backdrop-blur-[2px]"
      />

      <div className="animate-rise relative w-full max-w-[380px] rounded-card border border-line bg-surface p-5 shadow-lift">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">
              {milestone ? 'Edit milestone' : 'New milestone'}
            </p>
            <h2
              id="milestone-dialog-title"
              className="mt-1 text-[17px] font-semibold tracking-[-0.02em]"
            >
              {milestone ? 'Tweak the milestone' : 'What proof will you have?'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-8 shrink-0 place-items-center rounded-xl text-muted transition-colors hover:bg-soft hover:text-ink"
          >
            <X className="size-4" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <Field label="Milestone" htmlFor="milestone-title">
            <input
              id="milestone-title"
              autoFocus
              value={draft.title}
              onChange={(event) =>
                setDraft((current) => ({ ...current, title: event.target.value }))
              }
              placeholder="e.g. Ship a package with tests and CI"
              autoComplete="off"
              className="mt-1.5 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2.5 text-[14px] font-medium text-ink transition-colors duration-200 placeholder:font-normal placeholder:text-muted/70 focus:border-accent focus:bg-surface"
            />
          </Field>

          <Field label="Due date (optional)" htmlFor="milestone-due">
            <input
              id="milestone-due"
              type="date"
              value={draft.dueDate ?? ''}
              onChange={(event) =>
                setDraft((current) => ({ ...current, dueDate: event.target.value || null }))
              }
              className={fieldClass}
            />
          </Field>

          {error ? (
            <p role="alert" className="text-[11.5px] font-medium text-danger">
              {error}
            </p>
          ) : null}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-xl border border-line px-3.5 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!draft.title.trim()}
              className="ml-auto h-9 rounded-xl bg-accent px-4 text-[12.5px] font-semibold text-white transition-all duration-200 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40 dark:text-[#15132e]"
            >
              {milestone ? 'Save changes' : 'Add milestone'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
