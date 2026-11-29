import { X } from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import type { GoalSummary, Skill, StudyGoalDraft } from '../../data/types'
import { cn } from '../../lib/cn'
import { addDays, toISODate } from '../../lib/date'
import { Checkbox } from '../ui/checkbox'

const fieldClass =
  'mt-1.5 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2 text-[12.5px] text-ink transition-colors duration-200 focus:border-accent focus:bg-surface'

/** Computed once at module load — a sensible default, not a render-time clock read. */
const DEFAULT_TARGET_DATE = toISODate(addDays(new Date(), 180))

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

export function GoalDialog({
  goal,
  skills,
  onClose,
  onSave,
}: {
  /** When passed, the dialog edits that goal instead of creating one. */
  goal?: GoalSummary
  skills: Skill[]
  onClose: () => void
  onSave: (draft: StudyGoalDraft) => void
}) {
  const [draft, setDraft] = useState<StudyGoalDraft>({
    title: goal?.title ?? '',
    description: goal?.description ?? '',
    targetDate: goal?.targetDate ?? DEFAULT_TARGET_DATE,
    skillIds: goal?.skills.map((skill) => skill.id) ?? [],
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

  const toggleSkill = (skillId: string) => {
    setDraft((current) => ({
      ...current,
      skillIds: current.skillIds.includes(skillId)
        ? current.skillIds.filter((id) => id !== skillId)
        : [...current.skillIds, skillId],
    }))
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()

    if (!draft.title.trim()) {
      setError('Give the goal a name — a role like "Full-stack Developer" works well.')
      return
    }

    onSave(draft)
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="goal-dialog-title"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close without saving"
        onClick={onClose}
        className="animate-fade absolute inset-0 cursor-default bg-ink/20 backdrop-blur-[2px]"
      />

      <div className="animate-rise relative flex max-h-[85vh] w-full max-w-[440px] flex-col rounded-card border border-line bg-surface p-5 shadow-lift">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">
              {goal ? 'Edit goal' : 'New goal'}
            </p>
            <h2 id="goal-dialog-title" className="mt-1 text-[17px] font-semibold tracking-[-0.02em]">
              {goal ? 'Tweak the goal' : 'What role are you building toward?'}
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

        <form onSubmit={handleSubmit} className="mt-4 flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto">
            <Field label="Goal" htmlFor="goal-title">
              <input
                id="goal-title"
                autoFocus
                value={draft.title}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, title: event.target.value }))
                }
                placeholder="e.g. Full-stack Developer"
                autoComplete="off"
                className="mt-1.5 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2.5 text-[14px] font-medium text-ink transition-colors duration-200 placeholder:font-normal placeholder:text-muted/70 focus:border-accent focus:bg-surface"
              />
            </Field>

            <Field label="Why it matters (optional)" htmlFor="goal-description">
              <textarea
                id="goal-description"
                rows={2}
                value={draft.description}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, description: event.target.value }))
                }
                placeholder="What should you be able to do when this is done?"
                className={cn(fieldClass, 'resize-none leading-relaxed')}
              />
            </Field>

            <Field label="Target date" htmlFor="goal-target">
              <input
                id="goal-target"
                type="date"
                value={draft.targetDate}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, targetDate: event.target.value }))
                }
                className={fieldClass}
              />
            </Field>

            <div>
              <span className="block text-[11.5px] font-medium text-ink-soft">
                Skills in this goal
              </span>
              {skills.length === 0 ? (
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
                  You have no skills yet — add one and it can join this goal.
                </p>
              ) : (
                <ul className="mt-1.5 divide-y divide-line/60 rounded-xl border border-line bg-canvas/40">
                  {skills.map((skill) => (
                    <li key={skill.id}>
                      <div className="flex items-center gap-2.5 px-3 py-2">
                        <Checkbox
                          checked={draft.skillIds.includes(skill.id)}
                          onChange={() => toggleSkill(skill.id)}
                          label={`Include ${skill.name}`}
                        />
                        <button
                          type="button"
                          onClick={() => toggleSkill(skill.id)}
                          className="min-w-0 flex-1 text-left text-[12.5px] font-medium text-ink-soft transition-colors hover:text-ink"
                        >
                          <span className="block truncate">{skill.name}</span>
                          <span className="mt-0.5 block text-[10.5px] text-muted">
                            {skill.level} · {skill.progress}%
                          </span>
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {error ? (
              <p role="alert" className="text-[11.5px] font-medium text-danger">
                {error}
              </p>
            ) : null}
          </div>

          <div className="flex items-center gap-2 pt-3.5">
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
              {goal ? 'Save changes' : 'Add goal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
