import { Plus, Trash2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type {
  Project,
  ProjectTask,
  Subtask,
  TaskDraft,
  TaskPriority,
  TaskStatus,
} from '../../data/projects/types'
import { cn } from '../../lib/cn'
import { taskColumns, taskPriorityMeta, taskStatusMeta } from '../../lib/projects/meta'
import { canDeleteProjectTask, isOwnedProject } from '../../lib/projects/shared'
import { useDialogFocus } from '../../lib/useDialogFocus'
import { useAuth } from '../../store/auth-context'
import { useProjects } from '../../store/projects-context'
import { useOptionalStudy } from '../../store/study-context'
import { useToast } from '../../store/toast-context'
import { ConfirmDialog } from '../ui/confirm-dialog'

const fieldClass =
  'mt-1.5 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2 text-[12.5px] text-ink transition-colors duration-200 focus:border-accent focus:bg-surface'

const priorities: TaskPriority[] = ['low', 'medium', 'high']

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

function buildInitialDraft(
  editing: ProjectTask | null,
  projects: Project[],
  composerProjectId: string | null,
  composerStatus: TaskStatus,
  composerMilestoneId: string | null,
  composerTitle: string | null,
): TaskDraft {
  const defaultProjectId = projects.find((project) => !project.archived)?.id ?? projects[0]?.id ?? ''
  if (editing) {
    return {
      projectId: editing.projectId || defaultProjectId,
      title: editing.title,
      notes: editing.notes ?? '',
      status: editing.status,
      priority: editing.priority,
      dueDate: editing.dueDate,
      subtasks: editing.subtasks,
      milestoneId: editing.milestoneId ?? '',
    }
  }
  return {
    projectId: composerProjectId ?? defaultProjectId,
    title: composerTitle ?? '',
    notes: '',
    status: composerStatus,
    priority: 'medium',
    dueDate: null,
    subtasks: [],
    milestoneId: composerMilestoneId ?? '',
  }
}

function TaskComposerPanel({ editing }: { editing: ProjectTask | null }) {
  const { user } = useAuth()
  const { composer, projects, closeComposer, saveTask, deleteTask } = useProjects()
  const study = useOptionalStudy()
  const dashboard = study?.dashboard ?? null
  const milestones = useMemo(() => study?.milestones ?? [], [study?.milestones])
  const { notify } = useToast()

  const skillNames = useMemo(
    () => new Map((dashboard?.skills ?? []).map((skill) => [skill.id, skill.name])),
    [dashboard],
  )

  const selectableProjects = useMemo(
    () =>
      projects.filter(
        (project) => !project.archived || project.id === editing?.projectId,
      ),
    [projects, editing?.projectId],
  )

  const [draft, setDraft] = useState<TaskDraft>(() =>
    buildInitialDraft(
      editing,
      projects,
      composer.projectId,
      composer.status,
      composer.milestoneId,
      composer.title,
    ),
  )
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [subtaskTitle, setSubtaskTitle] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const titleRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useDialogFocus(panelRef, !confirmDelete, closeComposer)

  useEffect(() => {
    const focusTimer = window.setTimeout(() => titleRef.current?.focus(), 80)
    return () => window.clearTimeout(focusTimer)
  }, [])

  const patch = (values: Partial<TaskDraft>) => setDraft((current) => ({ ...current, ...values }))

  const addSubtask = () => {
    const title = subtaskTitle.trim()
    if (!title) return

    const subtask: Subtask = {
      id: `st-${Date.now().toString(36)}`,
      title,
      done: false,
    }
    patch({ subtasks: [...draft.subtasks, subtask] })
    setSubtaskTitle('')
  }

  const selectedProject = projects.find((project) => project.id === draft.projectId)
  const canLinkMilestone = isOwnedProject(selectedProject, user?.uid)
  const allowDelete = Boolean(
    editing &&
      canDeleteProjectTask(
        projects.find((project) => project.id === editing.projectId),
        editing,
        user?.email,
        user?.uid,
      ),
  )

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (saving) return

    if (!draft.title.trim()) {
      setError('A task needs a name — three words is plenty.')
      titleRef.current?.focus()
      return
    }
    if (!draft.projectId) {
      setError('Pick a project, or create one from the Projects page.')
      return
    }

    setSaving(true)
    const ok = await saveTask(
      canLinkMilestone ? draft : { ...draft, milestoneId: '' },
      editing?.id,
    )
    setSaving(false)
    if (!ok) return

    notify(editing ? 'Task updated.' : `Added to ${taskStatusMeta[draft.status].label.toLowerCase()}.`)
    closeComposer()
  }

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex justify-end"
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-composer-title"
      >
        <button
          type="button"
          aria-label="Close without saving"
          tabIndex={-1}
          onClick={closeComposer}
          className="animate-fade absolute inset-0 cursor-default bg-ink/20 backdrop-blur-[2px]"
        />

        <div
          ref={panelRef}
          tabIndex={-1}
          onKeyDown={(event) => {
            if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
              event.preventDefault()
              formRef.current?.requestSubmit()
            }
          }}
          className="animate-slide-in relative flex h-full w-full flex-col border-l border-line bg-surface shadow-lift sm:max-w-[440px]"
        >
          <header className="flex items-start justify-between gap-4 border-b border-line/70 px-5 py-4">
            <div className="min-w-0">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">
                {editing ? 'Edit task' : 'New task'}
              </p>
              <h2 id="task-composer-title" className="mt-1 text-[17px] font-semibold tracking-[-0.02em]">
                {editing ? 'Adjust the task' : 'What needs doing?'}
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
              <Field label="Task" htmlFor="task-title">
                <input
                  id="task-title"
                  ref={titleRef}
                  value={draft.title}
                  onChange={(event) => {
                    setError('')
                    patch({ title: event.target.value })
                  }}
                  placeholder="e.g. Draft the case study intro"
                  autoComplete="off"
                  className="mt-1.5 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2.5 text-[14px] font-medium text-ink transition-colors duration-200 placeholder:font-normal placeholder:text-muted/70 focus:border-accent focus:bg-surface"
                />
              </Field>

              <div className="mt-3.5 grid grid-cols-2 gap-3">
                <Field label="Project" htmlFor="task-project">
                  <select
                    id="task-project"
                    value={draft.projectId}
                    onChange={(event) => patch({ projectId: event.target.value })}
                    className={fieldClass}
                  >
                    {selectableProjects.map((project) => (
                      <option key={project.id} value={project.id}>
                        {project.name}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="Due date" htmlFor="task-due">
                  <input
                    id="task-due"
                    type="date"
                    value={draft.dueDate ?? ''}
                    onChange={(event) => patch({ dueDate: event.target.value || null })}
                    className={fieldClass}
                  />
                </Field>
              </div>

              <div className="mt-3.5">
                <span className="block text-[11.5px] font-medium text-ink-soft">Status</span>
                <div className="mt-1.5 grid grid-cols-4 gap-1 rounded-xl border border-line bg-canvas/50 p-1">
                  {taskColumns.map((status) => (
                    <button
                      key={status}
                      type="button"
                      aria-pressed={draft.status === status}
                      onClick={() => patch({ status: status as TaskStatus })}
                      className={cn(
                        'h-7 rounded-lg text-[11px] font-medium transition-colors duration-200',
                        draft.status === status
                          ? 'bg-surface text-ink shadow-card'
                          : 'text-muted hover:text-ink',
                      )}
                    >
                      {taskStatusMeta[status].label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-3.5">
                <span className="block text-[11.5px] font-medium text-ink-soft">Priority</span>
                <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-xl border border-line bg-canvas/50 p-1">
                  {priorities.map((priority) => (
                    <button
                      key={priority}
                      type="button"
                      aria-pressed={draft.priority === priority}
                      onClick={() => patch({ priority })}
                      className={cn(
                        'h-7 rounded-lg text-[11px] font-medium transition-colors duration-200',
                        draft.priority === priority
                          ? 'bg-surface text-ink shadow-card'
                          : 'text-muted hover:text-ink',
                      )}
                    >
                      {taskPriorityMeta[priority].label}
                    </button>
                  ))}
                </div>
              </div>

              {canLinkMilestone ? (
                <div className="mt-3.5">
                  <Field label="Learning milestone (optional)" htmlFor="task-milestone">
                    <select
                      id="task-milestone"
                      value={draft.milestoneId}
                      onChange={(event) => patch({ milestoneId: event.target.value })}
                      className={fieldClass}
                    >
                      <option value="">No milestone</option>
                      {milestones.map((milestone) => (
                        <option key={milestone.id} value={milestone.id}>
                          {skillNames.get(milestone.skillId) ?? 'Study'} — {milestone.title}
                          {milestone.done ? ' (done)' : ''}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted">
                    Linking a milestone puts a Learning badge on the task and offers to tick it when
                    the task is done.
                  </p>
                </div>
              ) : null}

              <div className="mt-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="block text-[11.5px] font-medium text-ink-soft">Subtasks</span>
                  <span className="text-[10.5px] text-muted">
                    {draft.subtasks.filter((subtask) => subtask.done).length} of {draft.subtasks.length} done
                  </span>
                </div>

                {draft.subtasks.length > 0 ? (
                  <ul className="mt-2 space-y-1">
                    {draft.subtasks.map((subtask) => (
                      <li key={subtask.id} className="flex items-center gap-2 rounded-lg bg-canvas/50 px-2 py-1.5">
                        <input
                          type="checkbox"
                          checked={subtask.done}
                          onChange={() =>
                            patch({
                              subtasks: draft.subtasks.map((entry) =>
                                entry.id === subtask.id ? { ...entry, done: !entry.done } : entry,
                              ),
                            })
                          }
                          className="size-3.5 accent-[var(--accent)]"
                          aria-label={`Mark ${subtask.title} done`}
                        />
                        <span
                          className={cn(
                            'min-w-0 flex-1 truncate text-[12px]',
                            subtask.done ? 'text-muted line-through' : 'text-ink',
                          )}
                        >
                          {subtask.title}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            patch({ subtasks: draft.subtasks.filter((entry) => entry.id !== subtask.id) })
                          }
                          aria-label={`Remove ${subtask.title}`}
                          className="grid size-5 shrink-0 place-items-center rounded text-muted transition-colors hover:bg-soft hover:text-danger"
                        >
                          <X className="size-3" strokeWidth={2.2} aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}

                <div className="mt-2 flex items-center gap-1.5">
                  <input
                    value={subtaskTitle}
                    onChange={(event) => setSubtaskTitle(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        addSubtask()
                      }
                    }}
                    placeholder="Add a small step…"
                    aria-label="New subtask"
                    className="h-8 min-w-0 flex-1 rounded-lg border border-line bg-canvas/60 px-2.5 text-[12px] text-ink transition-colors placeholder:text-muted/70 focus:border-accent focus:bg-surface"
                  />
                  <button
                    type="button"
                    onClick={addSubtask}
                    disabled={!subtaskTitle.trim()}
                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-line px-2 text-[11px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink disabled:opacity-40"
                  >
                    <Plus className="size-3" strokeWidth={2.4} aria-hidden="true" />
                    Add
                  </button>
                </div>
              </div>

              <div className="mt-3.5">
                <Field label="Notes" htmlFor="task-notes">
                  <textarea
                    id="task-notes"
                    rows={3}
                    value={draft.notes}
                    onChange={(event) => patch({ notes: event.target.value })}
                    placeholder="Anything worth remembering later."
                    className={cn(fieldClass, 'resize-none leading-relaxed')}
                  />
                </Field>
              </div>
            </div>

            <footer className="border-t border-line/70 bg-surface px-5 py-3.5">
              {error ? (
                <p role="alert" className="mb-2 text-[11.5px] font-medium text-danger">
                  {error}
                </p>
              ) : null}
              <div className="flex items-center gap-2">
                {allowDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    aria-label="Delete task"
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line px-3 text-[12px] font-medium text-danger transition-colors hover:border-danger/40 hover:bg-danger-soft"
                  >
                    <Trash2 className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
                    Delete
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={closeComposer}
                  className="h-9 rounded-xl border border-line px-3.5 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!draft.title.trim() || saving}
                  className="ml-auto h-9 rounded-xl bg-accent px-4 text-[12.5px] font-semibold text-white transition-all duration-200 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40 dark:text-canvas"
                >
                  {saving ? 'Saving…' : editing ? 'Save changes' : 'Add task'}
                </button>
              </div>
              <p className="mt-2 text-[10.5px] text-muted">
                <kbd className="rounded border border-line bg-soft px-1 py-px font-sans text-[10px]">N</kbd>{' '}
                opens this inside Projects ·{' '}
                <kbd className="rounded border border-line bg-soft px-1 py-px font-sans text-[10px]">⌘↵</kbd>{' '}
                saves
              </p>
            </footer>
          </form>
        </div>
      </div>

      {confirmDelete && editing ? (
        <ConfirmDialog
          title={`Delete "${editing.title}"?`}
          description="This permanently deletes the task and its subtasks."
          confirmLabel="Delete task"
          confirmTone="danger"
          onConfirm={() => {
            deleteTask(editing.id)
            notify('Task deleted.')
            setConfirmDelete(false)
            closeComposer()
          }}
          onCancel={() => setConfirmDelete(false)}
        />
      ) : null}
    </>
  )
}

export function TaskComposer() {
  const { composer, tasks } = useProjects()
  if (!composer.open) return null

  const editing = composer.taskId ? tasks.find((task) => task.id === composer.taskId) ?? null : null
  const panelKey = `${editing?.id ?? 'new'}:${composer.projectId ?? ''}:${composer.status}:${composer.milestoneId ?? ''}:${composer.title ?? ''}`

  return <TaskComposerPanel key={panelKey} editing={editing} />
}
