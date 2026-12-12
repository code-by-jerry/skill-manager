import { CheckCircle2, Link2, Plus, Trash2, X } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import type {
  ProjectTask,
  TaskClosingStatus,
  TaskDeliverable,
} from '../../data/projects/types'
import { closingStatusMeta, taskClosingStatuses } from '../../lib/projects/meta'
import { useDialogFocus } from '../../lib/useDialogFocus'
import { ModalPortal } from '../ui/modal-portal'

export function CloseTaskDialog({
  task,
  onClose,
  onConfirm,
}: {
  task: ProjectTask
  onClose: () => void
  onConfirm: (closing: {
    closingStatus: TaskClosingStatus
    closingNote: string
    deliverables: TaskDeliverable[]
  }) => void
}) {
  const [closingStatus, setClosingStatus] = useState<TaskClosingStatus>(
    task.closingStatus ?? 'completed',
  )
  const [closingNote, setClosingNote] = useState(task.closingNote ?? '')
  const [deliverables, setDeliverables] = useState<TaskDeliverable[]>(task.deliverables ?? [])
  const [newLabel, setNewLabel] = useState('')
  const [newUrlOrPath, setNewUrlOrPath] = useState('')
  const [error, setError] = useState('')
  const dialogRef = useRef<HTMLDivElement>(null)

  useDialogFocus(dialogRef, true, onClose)

  const addDeliverable = () => {
    const target = newUrlOrPath.trim()
    if (!target) return
    setDeliverables((current) => [
      ...current,
      { label: newLabel.trim() || target, urlOrPath: target },
    ])
    setNewLabel('')
    setNewUrlOrPath('')
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!closingNote.trim()) {
      setError('Add a short closing summary so reports track what was completed.')
      return
    }
    const pendingTarget = newUrlOrPath.trim()
    const finalDeliverables = pendingTarget
      ? [...deliverables, { label: newLabel.trim() || pendingTarget, urlOrPath: pendingTarget }]
      : deliverables

    onConfirm({
      closingStatus,
      closingNote: closingNote.trim(),
      deliverables: finalDeliverables,
    })
    onClose()
  }

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-50 grid place-items-center p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="close-task-title"
      >
        <button
          type="button"
          aria-label="Cancel closing task"
          tabIndex={-1}
          onClick={onClose}
          className="animate-fade fixed inset-0 cursor-default bg-ink/25 backdrop-blur-[2px]"
        />

        <div
          ref={dialogRef}
          tabIndex={-1}
          className="animate-rise relative z-10 max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-line bg-surface p-5 shadow-lift"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-success">
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                Closing record · {task.code}
              </p>
              <h2 id="close-task-title" className="mt-1 text-[16px] font-semibold text-ink">
                Complete &ldquo;{task.title}&rdquo;
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="grid size-8 place-items-center rounded-lg text-muted hover:bg-soft hover:text-ink"
            >
              <X className="size-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="close-status" className="block text-[11.5px] font-medium text-ink-soft">
                Closing status
              </label>
              <select
                id="close-status"
                value={closingStatus}
                onChange={(e) => setClosingStatus(e.target.value as TaskClosingStatus)}
                className="mt-1.5 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2 text-[16px] text-ink focus:border-accent focus:bg-surface sm:text-[12.5px]"
              >
                {taskClosingStatuses.map((status) => (
                  <option key={status} value={status}>
                    {closingStatusMeta[status].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="close-note" className="block text-[11.5px] font-medium text-ink-soft">
                What was completed? (required)
              </label>
              <textarea
                id="close-note"
                rows={3}
                value={closingNote}
                onChange={(e) => {
                  setError('')
                  setClosingNote(e.target.value)
                }}
                placeholder="e.g. Implemented API endpoint, verified mobile layout, pushed build…"
                className="mt-1.5 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2 text-[16px] text-ink placeholder:text-ink-mute focus:border-accent focus:bg-surface sm:text-[12.5px]"
                autoFocus
              />
            </div>

            <div className="rounded-xl border border-line bg-canvas/50 p-3">
              <p className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-ink-soft">
                <Link2 className="size-3.5 text-muted" aria-hidden="true" />
                Worked files / Deliverable links (optional)
              </p>

              {deliverables.length > 0 ? (
                <ul className="mt-2 space-y-1.5">
                  {deliverables.map((item, idx) => (
                    <li
                      key={`${item.urlOrPath}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[12px]"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-ink">{item.label}</p>
                        <p className="truncate text-[10.5px] text-muted">{item.urlOrPath}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDeliverables((current) => current.filter((_, i) => i !== idx))
                        }
                        aria-label={`Remove ${item.label}`}
                        className="text-muted hover:text-danger"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}

              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <input
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="Label (e.g. PR #42, Figma)"
                  className="h-8 rounded-lg border border-line bg-surface px-2.5 text-[16px] text-ink placeholder:text-ink-mute focus:border-accent sm:text-[12px]"
                />
                <div className="flex gap-1.5">
                  <input
                    value={newUrlOrPath}
                    onChange={(e) => setNewUrlOrPath(e.target.value)}
                    placeholder="URL or file path…"
                    className="h-8 min-w-0 flex-1 rounded-lg border border-line bg-surface px-2.5 text-[16px] text-ink placeholder:text-ink-mute focus:border-accent sm:text-[12px]"
                  />
                  <button
                    type="button"
                    onClick={addDeliverable}
                    disabled={!newUrlOrPath.trim()}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-surface px-2.5 text-[11.5px] font-medium text-ink-soft hover:bg-soft disabled:opacity-40"
                  >
                    <Plus className="size-3" />
                    Add
                  </button>
                </div>
              </div>
            </div>

            {error ? <p className="text-[12px] font-medium text-danger">{error}</p> : null}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="h-9 rounded-xl border border-line px-3.5 text-[12.5px] font-medium text-ink-soft hover:bg-soft"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 rounded-xl bg-accent px-4 text-[12.5px] font-semibold text-white hover:bg-accent-hover dark:text-canvas"
              >
                Save &amp; mark done
              </button>
            </div>
          </form>
        </div>
      </div>
    </ModalPortal>
  )
}
