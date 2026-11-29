import { X } from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import type { Skill, SkillDraft, SkillLevel } from '../../data/types'
import { cn } from '../../lib/cn'
import { addDays, toISODate } from '../../lib/date'

const fieldClass =
  'mt-1.5 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2 text-[12.5px] text-ink transition-colors duration-200 focus:border-accent focus:bg-surface'

const levels: SkillLevel[] = ['Beginner', 'Intermediate', 'Advanced']

/** Computed once at module load — a sensible default, not a render-time clock read. */
const DEFAULT_TARGET_DATE = toISODate(addDays(new Date(), 90))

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

export function SkillDialog({
  skill,
  onClose,
  onSave,
}: {
  /** When passed, the dialog edits that skill instead of creating one. */
  skill?: Skill
  onClose: () => void
  onSave: (draft: SkillDraft) => void
}) {
  const [draft, setDraft] = useState<SkillDraft>({
    name: skill?.name ?? '',
    level: skill?.level ?? 'Beginner',
    goal: skill?.goal ?? '',
    targetDate: skill?.targetDate ?? DEFAULT_TARGET_DATE,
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

  const patch = (values: Partial<SkillDraft>) =>
    setDraft((current) => ({ ...current, ...values }))

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()

    if (!draft.name.trim()) {
      setError('Give the skill a name — even a rough one works.')
      return
    }

    onSave(draft)
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="skill-dialog-title"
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
              {skill ? 'Edit skill' : 'New skill'}
            </p>
            <h2 id="skill-dialog-title" className="mt-1 text-[17px] font-semibold tracking-[-0.02em]">
              {skill ? 'Tweak the skill' : 'What are you building toward?'}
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
          <Field label="Name" htmlFor="skill-name">
            <input
              id="skill-name"
              autoFocus
              value={draft.name}
              onChange={(event) => patch({ name: event.target.value })}
              placeholder="e.g. Rust, Public speaking, Figma"
              autoComplete="off"
              className="mt-1.5 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2.5 text-[14px] font-medium text-ink transition-colors duration-200 placeholder:font-normal placeholder:text-muted/70 focus:border-accent focus:bg-surface"
            />
          </Field>

          <div>
            <span className="block text-[11.5px] font-medium text-ink-soft">Level</span>
            <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-xl border border-line bg-canvas/50 p-1">
              {levels.map((level) => (
                <button
                  key={level}
                  type="button"
                  aria-pressed={draft.level === level}
                  onClick={() => patch({ level })}
                  className={cn(
                    'h-7 rounded-lg text-[11px] font-medium transition-colors duration-200',
                    draft.level === level
                      ? 'bg-surface text-ink shadow-card'
                      : 'text-muted hover:text-ink',
                  )}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          <Field label="Goal" htmlFor="skill-goal">
            <input
              id="skill-goal"
              value={draft.goal}
              onChange={(event) => patch({ goal: event.target.value })}
              placeholder="What does good look like?"
              className={fieldClass}
            />
          </Field>

          <Field label="Target date" htmlFor="skill-target">
            <input
              id="skill-target"
              type="date"
              value={draft.targetDate}
              onChange={(event) => patch({ targetDate: event.target.value })}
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
              disabled={!draft.name.trim()}
              className="ml-auto h-9 rounded-xl bg-accent px-4 text-[12.5px] font-semibold text-white transition-all duration-200 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40 dark:text-[#15132e]"
            >
              {skill ? 'Save changes' : 'Add skill'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
