import { X } from 'lucide-react'
import { useMemo, useRef, useState, type FormEvent } from 'react'
import { isPermissionDeniedError, projectsApi } from '../../data/projects/repository'
import type { Project, ProjectTask, ProjectTimeEntry } from '../../data/projects/types'
import { cn } from '../../lib/cn'
import { formatDuration } from '../../lib/format'
import { parseTimeDurationInput } from '../../lib/projects/time-utils'
import { useDialogFocus } from '../../lib/useDialogFocus'
import { ModalPortal } from '../ui/modal-portal'
import { useClock } from '../../store/clock-context'
import { useToast } from '../../store/toast-context'

const fieldClass =
  'mt-1.5 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2 text-[12.5px] text-ink transition-colors duration-200 focus:border-accent focus:bg-surface'

export function TimeEntryDialog({
  projects,
  tasks,
  editing,
  defaultTaskId,
  defaultDate,
  onClose,
}: {
  projects: Project[]
  tasks: ProjectTask[]
  editing?: ProjectTimeEntry | null
  defaultTaskId?: string
  defaultDate?: string
  onClose: () => void
}) {
  const { today } = useClock()
  const { notify } = useToast()

  const activeTaskOptions = useMemo(() => {
    const projMap = new Map(projects.map((p) => [p.id, p]))
    return tasks.filter(
      (task) => !projMap.get(task.projectId)?.archived || task.id === editing?.taskId,
    )
  }, [projects, tasks, editing?.taskId])

  const initialTaskId =
    editing?.taskId || defaultTaskId || activeTaskOptions[0]?.id || ''

  const [taskId, setTaskId] = useState(initialTaskId)
  const [date, setDate] = useState(editing?.date || defaultDate || today)
  const [durationText, setDurationText] = useState(
    editing ? formatDuration(editing.minutes) : '1h',
  )
  const [note, setNote] = useState(editing?.note ?? '')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const dialogRef = useRef<HTMLDivElement>(null)
  useDialogFocus(dialogRef, true, onClose)

  const selectedTask = tasks.find((t) => t.id === taskId)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (saving) return

    if (!selectedTask) {
      setError('Pick a task first.')
      return
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError('Enter a valid date.')
      return
    }

    const parsed = parseTimeDurationInput(durationText)
    if (!parsed.valid || parsed.minutes === undefined) {
      setError('Enter a duration between 1m and 24h (e.g. 1h 30m, 45m, 1.5h).')
      return
    }

    setSaving(true)
    try {
      if (editing) {
        await projectsApi.timeEntries.update({
          ...editing,
          taskId: selectedTask.id,
          taskCode: selectedTask.code,
          date,
          minutes: parsed.minutes,
          note: note.trim() || undefined,
        })
        notify('Time entry updated.')
      } else {
        await projectsApi.timeEntries.createManual({
          projectId: selectedTask.projectId,
          taskId: selectedTask.id,
          taskCode: selectedTask.code,
          date,
          minutes: parsed.minutes,
          note: note.trim() || undefined,
        })
        notify(`Logged ${formatDuration(parsed.minutes)} on ${selectedTask.code || selectedTask.title}.`)
      }
      onClose()
    } catch (err) {
      setError(
        isPermissionDeniedError(err)
          ? 'You do not have permission to save that time entry.'
          : 'Could not save time entry. Try again.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-50 grid place-items-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="time-entry-title"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close time entry dialog"
        onClick={onClose}
        className="animate-fade absolute inset-0 cursor-default bg-ink/20 backdrop-blur-[2px]"
      />

      <div
        ref={dialogRef}
        tabIndex={-1}
        className="animate-rise relative max-h-[90dvh] w-full max-w-[440px] overflow-y-auto rounded-card border border-line bg-surface p-5 shadow-lift"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">
              {editing ? 'Edit time' : 'Log time'}
            </p>
            <h2 id="time-entry-title" className="mt-1 text-[17px] font-semibold tracking-[-0.02em]">
              {editing ? 'Adjust time entry' : 'Add manual time entry'}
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

        <form onSubmit={(event) => void handleSubmit(event)} className="mt-4 space-y-3.5">
          <div>
            <label htmlFor="te-task" className="block text-[11.5px] font-medium text-ink-soft">
              Task
            </label>
            <select
              id="te-task"
              value={taskId}
              disabled={Boolean(editing) || Boolean(defaultTaskId)}
              onChange={(event) => setTaskId(event.target.value)}
              className={cn(fieldClass, (editing || defaultTaskId) && 'cursor-not-allowed opacity-75')}
            >
              {activeTaskOptions.map((task) => (
                <option key={task.id} value={task.id}>
                  {task.code ? `${task.code} — ` : ''}{task.title}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="te-date" className="block text-[11.5px] font-medium text-ink-soft">
                Date
              </label>
              <input
                id="te-date"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className={fieldClass}
              />
            </div>

            <div>
              <label htmlFor="te-duration" className="block text-[11.5px] font-medium text-ink-soft">
                Duration
              </label>
              <input
                id="te-duration"
                value={durationText}
                onChange={(event) => {
                  setError('')
                  setDurationText(event.target.value)
                }}
                placeholder="e.g. 1h 30m"
                className={fieldClass}
              />
            </div>
          </div>

          <div>
            <label htmlFor="te-note" className="block text-[11.5px] font-medium text-ink-soft">
              Note (optional)
            </label>
            <input
              id="te-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="What did you work on?"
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
              disabled={saving || !taskId}
              className="ml-auto h-9 rounded-xl bg-accent px-4 text-[12.5px] font-semibold text-white transition-all duration-200 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40 dark:text-canvas"
            >
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Save entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
    </ModalPortal>
  )
}
