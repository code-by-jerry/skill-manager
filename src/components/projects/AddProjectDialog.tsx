import { X } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import type { Project, ProjectColor, ProjectDraft, ProjectStatus } from '../../data/projects/types'
import { cn } from '../../lib/cn'
import { addDays, toISODate } from '../../lib/date'
import {
  projectColorLabels,
  projectColorStyles,
  projectColors,
  projectStatusMeta,
} from '../../lib/projects/meta'
import { useDialogFocus } from '../../lib/useDialogFocus'
import { ModalPortal } from '../ui/modal-portal'
import { useClock } from '../../store/clock-context'

const fieldClass =
  'mt-1.5 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2 text-[12.5px] text-ink transition-colors duration-200 focus:border-accent focus:bg-surface'

const projectStatuses: ProjectStatus[] = ['active', 'paused', 'done']

export function AddProjectDialog({
  project,
  onClose,
  onSave,
}: {
  project?: Project | null
  onClose: () => void
  onSave: (draft: ProjectDraft) => void
}) {
  const { todayDate } = useClock()
  const [name, setName] = useState(project?.name ?? '')
  const [description, setDescription] = useState(project?.description === 'No description yet.' ? '' : (project?.description ?? ''))
  const [color, setColor] = useState<ProjectColor>(project?.color ?? 'accent')
  const [status, setStatus] = useState<ProjectStatus>(project?.status ?? 'active')
  const [dueDate, setDueDate] = useState(
    project ? (project.dueDate ?? '') : toISODate(addDays(todayDate, 30)),
  )
  const [error, setError] = useState('')
  const dialogRef = useRef<HTMLDivElement>(null)
  const formRef = useRef<HTMLFormElement>(null)

  useDialogFocus(dialogRef, true, onClose)

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()

    if (!name.trim()) {
      setError('Give the project a name — even a working title.')
      return
    }

    onSave({
      name: name.trim(),
      description: description.trim(),
      color,
      status,
      dueDate: dueDate || null,
    })
  }

  return (
    <ModalPortal>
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

      <div
        ref={dialogRef}
        tabIndex={-1}
        onKeyDown={(event) => {
          if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
            event.preventDefault()
            formRef.current?.requestSubmit()
          }
        }}
        className="animate-rise relative max-h-[90dvh] w-full max-w-[440px] overflow-y-auto rounded-card border border-line bg-surface p-5 shadow-lift"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">
              {project ? 'Edit project' : 'New project'}
            </p>
            <h2 id="add-project-title" className="mt-1 text-[17px] font-semibold tracking-[-0.02em]">
              {project ? 'Adjust the details' : 'What are you working on?'}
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

        <form ref={formRef} onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label htmlFor="project-name" className="block text-[11.5px] font-medium text-ink-soft">
              Name
            </label>
            <input
              id="project-name"
              autoFocus
              value={name}
              onChange={(event) => {
                setError('')
                setName(event.target.value)
              }}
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

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="project-status" className="block text-[11.5px] font-medium text-ink-soft">
                Status
              </label>
              <select
                id="project-status"
                value={status}
                onChange={(event) => setStatus(event.target.value as ProjectStatus)}
                className={fieldClass}
              >
                {projectStatuses.map((item) => (
                  <option key={item} value={item}>
                    {projectStatusMeta[item].label}
                  </option>
                ))}
              </select>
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
          </div>

          <div>
            <span className="block text-[11.5px] font-medium text-ink-soft">Colour</span>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              {projectColors.map((item) => {
                const style = projectColorStyles[item]
                const selected = color === item
                return (
                  <button
                    key={item}
                    type="button"
                    aria-label={projectColorLabels[item]}
                    aria-pressed={selected}
                    onClick={() => setColor(item)}
                    className={cn(
                      'inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11.5px] font-medium transition-colors',
                      selected
                        ? 'border-accent bg-accent-soft text-accent-ink'
                        : 'border-line bg-surface text-ink-soft hover:bg-soft hover:text-ink',
                    )}
                  >
                    <span className={cn('size-2.5 rounded-full', style.dot)} aria-hidden="true" />
                    {projectColorLabels[item]}
                  </button>
                )
              })}
            </div>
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
              className="ml-auto h-9 rounded-xl bg-accent px-4 text-[12.5px] font-semibold text-white transition-all duration-200 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40 dark:text-canvas"
            >
              {project ? 'Save changes' : 'Create project'}
            </button>
          </div>
        </form>
      </div>
    </div>
    </ModalPortal>
  )
}
