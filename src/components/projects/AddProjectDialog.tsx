import { X } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import type { ProjectDraft } from '../../data/projects/types'
import { addDays, toISODate } from '../../lib/date'

const fieldClass =
  'mt-1.5 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2 text-[12.5px] text-ink transition-colors duration-200 focus:border-accent focus:bg-surface'

const DEFAULT_DUE = toISODate(addDays(new Date(), 30))

export function AddProjectDialog({
  onClose,
  onSave,
}: {
  onClose: () => void
  onSave: (draft: ProjectDraft) => void
}) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [dueDate, setDueDate] = useState(DEFAULT_DUE)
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

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()

    if (!name.trim()) {
      setError('Give the project a name — even a working title.')
      return
    }

    onSave({ name, description, dueDate: dueDate || null })
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-project-title"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close without saving"
        onClick={onClose}
        className="animate-fade absolute inset-0 cursor-default bg-ink/20 backdrop-blur-[2px]"
      />

      <div className="animate-rise relative w-full max-w-[420px] rounded-card border border-line bg-surface p-5 shadow-lift">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">
              New project
            </p>
            <h2 id="add-project-title" className="mt-1 text-[17px] font-semibold tracking-[-0.02em]">
              What are you working on?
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
          <div>
            <label htmlFor="project-name" className="block text-[11.5px] font-medium text-ink-soft">
              Name
            </label>
            <input
              id="project-name"
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Portfolio redesign"
              autoComplete="off"
              className="mt-1.5 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2.5 text-[14px] font-medium text-ink transition-colors duration-200 placeholder:font-normal placeholder:text-muted/70 focus:border-accent focus:bg-surface"
            />
          </div>

          <div>
            <label htmlFor="project-description" className="block text-[11.5px] font-medium text-ink-soft">
              One line about it
            </label>
            <input
              id="project-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What does finished look like?"
              className={fieldClass}
            />
          </div>

          <div>
            <label htmlFor="project-due" className="block text-[11.5px] font-medium text-ink-soft">
              Target date
            </label>
            <input
              id="project-due"
              type="date"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
              className={fieldClass}
            />
          </div>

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
              disabled={!name.trim()}
              className="ml-auto h-9 rounded-xl bg-accent px-4 text-[12.5px] font-semibold text-white transition-all duration-200 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40 dark:text-[#15132e]"
            >
              Create project
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
