import { Link2, Plus, Sparkles, Trash2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type {
  Project,
  ProjectTask,
  Subtask,
  TaskClosingStatus,
  TaskDepartment,
  TaskDraft,
  TaskPriority,
  TaskStatus,
  TaskType,
} from '../../data/projects/types'
import {
  aiEnabled,
  parseQuickTask,
  rewriteText,
  suggestSubtasks,
} from '../../lib/ai/client'
import { cn } from '../../lib/cn'
import { formatDuration } from '../../lib/format'
import {
  closingStatusMeta,
  departmentMeta,
  taskClosingStatuses,
  taskColumns,
  taskDepartments,
  taskPriorityMeta,
  taskStatusMeta,
  taskTypeMeta,
  taskTypes,
} from '../../lib/projects/meta'
import { canDeleteProjectTask, isOwnedProject, normalizeEmail } from '../../lib/projects/shared'
import {
  getMemberDisplayName,
  normalizeTags,
  parseEstimateInput,
} from '../../lib/projects/task-utils'
import { useDialogFocus } from '../../lib/useDialogFocus'
import { ModalPortal } from '../ui/modal-portal'
import { useAuth } from '../../store/auth-context'
import { useClock } from '../../store/clock-context'
import { useProjects } from '../../store/projects-context'
import { useOptionalStudy } from '../../store/study-context'
import { useToast } from '../../store/toast-context'
import { Badge } from '../ui/badge'
import { ConfirmDialog } from '../ui/confirm-dialog'
import { TaskActivityTab } from './TaskActivityTab'
import { TaskTimeSummary } from './TaskTimeSummary'

const fieldClass =
  'mt-1.5 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2 text-[16px] sm:text-[12.5px] text-ink transition-colors duration-200 focus:border-accent focus:bg-surface'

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
  composerAssigneeEmail: string | null,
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
      estimateMinutes: editing.estimateMinutes,
      tags: editing.tags ?? [],
      assigneeEmail: editing.assigneeEmail ?? null,
      reportingToEmail: editing.reportingToEmail ?? null,
      department: editing.department ?? 'engineering',
      taskType: editing.taskType ?? 'feature',
      closingStatus: editing.closingStatus ?? 'completed',
      closingNote: editing.closingNote ?? '',
      deliverables: editing.deliverables ?? [],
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
    estimateMinutes: undefined,
    tags: [],
    assigneeEmail: composerAssigneeEmail ?? null,
    reportingToEmail: null,
    department: 'engineering',
    taskType: 'feature',
    closingStatus: 'completed',
    closingNote: '',
    deliverables: [],
    subtasks: [],
    milestoneId: composerMilestoneId ?? '',
  }
}

function TaskComposerPanel({ editing }: { editing: ProjectTask | null }) {
  const { user } = useAuth()
  const { today } = useClock()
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
      composer.assigneeEmail,
      composer.milestoneId,
      composer.title,
    ),
  )
  const [tab, setTab] = useState<'details' | 'activity'>('details')
  const [estimateText, setEstimateText] = useState(() =>
    editing?.estimateMinutes ? formatDuration(editing.estimateMinutes) : '',
  )
  const [tagInput, setTagInput] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [subtaskTitle, setSubtaskTitle] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [aiQuickInput, setAiQuickInput] = useState('')
  const [aiBusy, setAiBusy] = useState<'quick' | 'subtasks' | 'rewrite' | null>(null)
  const titleRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useDialogFocus(panelRef, !confirmDelete, closeComposer)

  useEffect(() => {
    if (tab !== 'details') return
    const focusTimer = window.setTimeout(() => titleRef.current?.focus(), 80)
    return () => window.clearTimeout(focusTimer)
  }, [tab])

  const patch = (values: Partial<TaskDraft>) => setDraft((current) => ({ ...current, ...values }))

  const addTag = () => {
    const cleaned = normalizeTags(tagInput)
    if (cleaned.length === 0) return
    patch({ tags: normalizeTags([...(draft.tags ?? []), ...cleaned]) })
    setTagInput('')
  }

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
  const teamMembers = selectedProject?.team ?? []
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

  const [deliverableLabel, setDeliverableLabel] = useState('')
  const [deliverableUrl, setDeliverableUrl] = useState('')

  const missingBriefFields = useMemo(() => {
    const missing: string[] = []
    if (!draft.projectId) missing.push('project')
    if (!draft.assigneeEmail) missing.push('assignee')
    if (!draft.dueDate) missing.push('due date')
    const parsedEst = parseEstimateInput(estimateText)
    if (!parsedEst.valid || !parsedEst.minutes || parsedEst.minutes <= 0) {
      missing.push('planned hours')
    }
    return missing
  }, [draft.projectId, draft.assigneeEmail, draft.dueDate, estimateText])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (saving || tab !== 'details') return

    if (!draft.title.trim()) {
      setError('A task needs a name — three words is plenty.')
      titleRef.current?.focus()
      return
    }
    if (!draft.projectId) {
      setError('Pick a project, or create one from the Projects page.')
      return
    }

    const parsedEstimate = parseEstimateInput(estimateText)
    if (!parsedEstimate.valid) {
      setError('Use an estimate like 1h 30m, 45m, or 1.5h.')
      return
    }

    if (!editing && missingBriefFields.length > 0) {
      setError(`Complete required fields: ${missingBriefFields.join(', ')}.`)
      return
    }

    if (draft.status === 'done' && !draft.closingNote?.trim()) {
      setError('Add a short closing summary before marking this task Done.')
      return
    }

    const pendingTags = tagInput.trim()
      ? normalizeTags([...(draft.tags ?? []), ...normalizeTags(tagInput)])
      : (draft.tags ?? [])

    const pendingDeliverable = deliverableUrl.trim()
      ? [
          ...(draft.deliverables ?? []),
          { label: deliverableLabel.trim() || deliverableUrl.trim(), urlOrPath: deliverableUrl.trim() },
        ]
      : (draft.deliverables ?? [])

    const nextDraft: TaskDraft = {
      ...(canLinkMilestone ? draft : { ...draft, milestoneId: '' }),
      estimateMinutes: parsedEstimate.minutes,
      tags: pendingTags,
      deliverables: pendingDeliverable,
      assigneeEmail:
        draft.assigneeEmail &&
        selectedProject?.participants.includes(normalizeEmail(draft.assigneeEmail))
          ? normalizeEmail(draft.assigneeEmail)
          : null,
      reportingToEmail:
        draft.reportingToEmail &&
        selectedProject?.participants.includes(normalizeEmail(draft.reportingToEmail))
          ? normalizeEmail(draft.reportingToEmail)
          : null,
    }

    setSaving(true)
    const ok = await saveTask(nextDraft, editing?.id)
    setSaving(false)
    if (!ok) return

    notify(editing ? 'Task updated.' : `Added to ${taskStatusMeta[draft.status].label.toLowerCase()}.`)
    closeComposer()
  }

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-composer-title"
      >
        <button
          type="button"
          aria-label="Close without saving"
          tabIndex={-1}
          onClick={closeComposer}
          className="animate-fade absolute inset-0 cursor-default bg-ink/25 backdrop-blur-[2px]"
        />

        <div
          ref={panelRef}
          tabIndex={-1}
          onKeyDown={(event) => {
            if (tab === 'details' && (event.metaKey || event.ctrlKey) && event.key === 'Enter') {
              event.preventDefault()
              formRef.current?.requestSubmit()
            }
          }}
          className={cn(
            'animate-sheet-up sm:animate-rise relative flex max-h-[92dvh] w-full flex-col rounded-t-[22px] border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] shadow-lift sm:max-h-[88dvh] sm:rounded-2xl sm:border sm:pb-0',
            editing ? 'sm:max-w-[960px] sm:h-[88dvh]' : 'sm:max-w-[640px]',
          )}
        >
          <div
            aria-hidden="true"
            className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-line-strong sm:hidden"
          />
          <header className="border-b border-line/70 px-5 py-4">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">
                    {editing ? 'Edit task' : 'New task'}
                  </p>
                  {editing?.code ? (
                    <Badge tone="neutral" className="font-mono text-[10px]">
                      {editing.code}
                    </Badge>
                  ) : null}
                </div>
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
            </div>

            {editing ? (
              <div role="tablist" aria-label="Task sections" className="mt-3 grid grid-cols-2 gap-1 rounded-xl border border-line bg-canvas/50 p-1 lg:hidden">
                {(['details', 'activity'] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    role="tab"
                    aria-selected={tab === option}
                    onClick={() => setTab(option)}
                    className={cn(
                      'h-7 rounded-lg text-[11.5px] font-medium capitalize transition-colors',
                      tab === option
                        ? 'bg-surface text-ink shadow-card'
                        : 'text-muted hover:text-ink',
                    )}
                  >
                    {option === 'details' ? 'Details' : 'Activity'}
                  </button>
                ))}
              </div>
            ) : null}
          </header>

          <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
            <form
              ref={formRef}
              onSubmit={handleSubmit}
              className={cn(
                'flex min-h-0 flex-1 flex-col',
                editing && tab === 'activity' && 'hidden lg:flex',
              )}
            >
              <div className="flex-1 overflow-y-auto px-5 py-4">
                {!editing && aiEnabled ? (
                  <div className="mb-3.5 rounded-xl border border-line bg-canvas/50 p-2.5">
                    <div className="flex items-center gap-1.5">
                      <Sparkles className="size-3.5 shrink-0 text-accent" strokeWidth={2} aria-hidden="true" />
                      <input
                        type="text"
                        value={aiQuickInput}
                        onChange={(event) => setAiQuickInput(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' && aiQuickInput.trim() && !aiBusy) {
                            event.preventDefault()
                            setAiBusy('quick')
                            const activeList = projects
                              .filter((p) => !p.archived)
                              .map((p) => ({ id: p.id, name: p.name }))
                            void parseQuickTask(aiQuickInput, today, activeList).then((res) => {
                              setAiBusy(null)
                              if (!res.ok) {
                                notify(res.error, 'error')
                                return
                              }
                              const parsed = res.data
                              patch({
                                title: parsed.title,
                                notes: parsed.notes || draft.notes,
                                priority: parsed.priority,
                                dueDate: parsed.dueDate,
                                department: parsed.department ?? draft.department,
                                taskType: parsed.taskType ?? draft.taskType,
                                projectId: parsed.projectId || draft.projectId,
                                estimateMinutes: parsed.estimateMinutes,
                                subtasks:
                                  parsed.subtasks.length > 0
                                    ? parsed.subtasks.map((title, idx) => ({
                                        id: `ai-${Date.now()}-${idx}`,
                                        title,
                                        done: false,
                                      }))
                                    : draft.subtasks,
                              })
                              if (parsed.estimateMinutes) {
                                setEstimateText(formatDuration(parsed.estimateMinutes))
                              }
                              setAiQuickInput('')
                            })
                          }
                        }}
                        placeholder="Quick fill: e.g. Fix login bug high priority due Friday"
                        aria-label="Quick fill task with AI"
                        className="min-w-0 flex-1 bg-transparent text-[16px] text-ink placeholder:text-muted/75 focus:outline-none sm:text-[12px]"
                      />
                      <button
                        type="button"
                        disabled={!aiQuickInput.trim() || Boolean(aiBusy)}
                        onClick={() => {
                          setAiBusy('quick')
                          const activeList = projects
                            .filter((p) => !p.archived)
                            .map((p) => ({ id: p.id, name: p.name }))
                          void parseQuickTask(aiQuickInput, today, activeList).then((res) => {
                            setAiBusy(null)
                            if (!res.ok) {
                              notify(res.error, 'error')
                              return
                            }
                            const parsed = res.data
                            patch({
                              title: parsed.title,
                              notes: parsed.notes || draft.notes,
                              priority: parsed.priority,
                              dueDate: parsed.dueDate,
                              department: parsed.department ?? draft.department,
                              taskType: parsed.taskType ?? draft.taskType,
                              projectId: parsed.projectId || draft.projectId,
                              estimateMinutes: parsed.estimateMinutes,
                              subtasks:
                                parsed.subtasks.length > 0
                                  ? parsed.subtasks.map((title, idx) => ({
                                      id: `ai-${Date.now()}-${idx}`,
                                      title,
                                      done: false,
                                    }))
                                  : draft.subtasks,
                            })
                            if (parsed.estimateMinutes) {
                              setEstimateText(formatDuration(parsed.estimateMinutes))
                            }
                            setAiQuickInput('')
                          })
                        }}
                        className="inline-flex h-7 shrink-0 items-center rounded-lg bg-accent-soft px-2 text-[11px] font-medium text-accent-ink transition-colors hover:opacity-90 disabled:opacity-40"
                      >
                        {aiBusy === 'quick' ? 'Filling…' : 'Fill'}
                      </button>
                    </div>
                  </div>
                ) : null}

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
                    className="mt-1.5 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2.5 text-[16px] sm:text-[14px] font-medium text-ink transition-colors duration-200 placeholder:font-normal placeholder:text-muted/70 focus:border-accent focus:bg-surface"
                  />
                </Field>

                <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="Project" htmlFor="task-project">
                    <select
                      id="task-project"
                      value={draft.projectId}
                      disabled={Boolean(editing)}
                      onChange={(event) => {
                        const nextId = event.target.value
                        const nextProj = projects.find((p) => p.id === nextId)
                        const currentAssignee = draft.assigneeEmail
                          ? normalizeEmail(draft.assigneeEmail)
                          : null
                        const keepAssignee =
                          currentAssignee && nextProj?.participants.includes(currentAssignee)
                            ? currentAssignee
                            : null
                        patch({ projectId: nextId, assigneeEmail: keepAssignee })
                      }}
                      className={cn(fieldClass, editing && 'cursor-not-allowed opacity-70')}
                    >
                      {selectableProjects.map((project) => (
                        <option key={project.id} value={project.id}>
                          {project.name}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field label="Due date *" htmlFor="task-due">
                    <input
                      id="task-due"
                      type="date"
                      value={draft.dueDate ?? ''}
                      onChange={(event) => {
                        setError('')
                        patch({ dueDate: event.target.value || null })
                      }}
                      className={fieldClass}
                    />
                  </Field>
                </div>

                <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Field label="Assignee *" htmlFor="task-assignee">
                    <select
                      id="task-assignee"
                      value={draft.assigneeEmail ?? ''}
                      onChange={(event) => {
                        setError('')
                        patch({ assigneeEmail: event.target.value || null })
                      }}
                      className={fieldClass}
                    >
                      <option value="">Select assignee…</option>
                      {teamMembers.map((member) => {
                        const label = getMemberDisplayName(member.email, teamMembers)
                        return (
                          <option key={member.email} value={member.email}>
                            {label === member.email ? label : `${label} (${member.email})`}
                          </option>
                        )
                      })}
                    </select>
                  </Field>

                  <Field label="Reporting to" htmlFor="task-reporting">
                    <select
                      id="task-reporting"
                      value={draft.reportingToEmail ?? ''}
                      onChange={(event) =>
                        patch({ reportingToEmail: event.target.value || null })
                      }
                      className={fieldClass}
                    >
                      <option value="">Optional reviewer…</option>
                      {teamMembers.map((member) => {
                        const label = getMemberDisplayName(member.email, teamMembers)
                        return (
                          <option key={member.email} value={member.email}>
                            {label}
                          </option>
                        )
                      })}
                    </select>
                  </Field>

                  <Field label="Planned hours *" htmlFor="task-estimate">
                    <input
                      id="task-estimate"
                      value={estimateText}
                      onChange={(event) => {
                        setError('')
                        setEstimateText(event.target.value)
                      }}
                      placeholder="e.g. 2h or 45m"
                      className={fieldClass}
                    />
                  </Field>
                </div>

                <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="Department *" htmlFor="task-department">
                    <select
                      id="task-department"
                      value={draft.department ?? 'engineering'}
                      onChange={(event) =>
                        patch({ department: event.target.value as TaskDepartment })
                      }
                      className={fieldClass}
                    >
                      {taskDepartments.map((dept) => (
                        <option key={dept} value={dept}>
                          {departmentMeta[dept].label}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field label="Task type *" htmlFor="task-type">
                    <select
                      id="task-type"
                      value={draft.taskType ?? 'feature'}
                      onChange={(event) => patch({ taskType: event.target.value as TaskType })}
                      className={fieldClass}
                    >
                      {taskTypes.map((t) => (
                        <option key={t} value={t}>
                          {taskTypeMeta[t].label}
                        </option>
                      ))}
                    </select>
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

              <div className="mt-3.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="task-tags" className="block text-[11.5px] font-medium text-ink-soft">
                    Tags
                  </label>
                  <span className="text-[10.5px] text-muted">{(draft.tags ?? []).length}/20</span>
                </div>
                {(draft.tags ?? []).length > 0 ? (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {(draft.tags ?? []).map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 rounded-md border border-line bg-canvas/60 px-2 py-0.5 text-[11px] font-medium text-ink-soft"
                      >
                        #{tag}
                        <button
                          type="button"
                          onClick={() =>
                            patch({
                              tags: (draft.tags ?? []).filter((entry) => entry !== tag),
                            })
                          }
                          aria-label={`Remove tag ${tag}`}
                          className="text-muted hover:text-danger"
                        >
                          <X className="size-2.5" strokeWidth={2.2} aria-hidden="true" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : null}
                <div className="mt-1.5 flex items-center gap-1.5">
                  <input
                    id="task-tags"
                    value={tagInput}
                    onChange={(event) => setTagInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ',') {
                        event.preventDefault()
                        addTag()
                      }
                    }}
                    placeholder="Add tag, press Enter…"
                    className="h-8 min-w-0 flex-1 rounded-lg border border-line bg-canvas/60 px-2.5 text-[12px] text-ink transition-colors placeholder:text-muted/70 focus:border-accent focus:bg-surface"
                  />
                  <button
                    type="button"
                    onClick={addTag}
                    disabled={!tagInput.trim()}
                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-line px-2 text-[11px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink disabled:opacity-40"
                  >
                    <Plus className="size-3" strokeWidth={2.4} aria-hidden="true" />
                    Add
                  </button>
                </div>
              </div>

              {editing ? (
                <TaskTimeSummary key={editing.id} task={editing} project={selectedProject} />
              ) : null}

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
                  <div className="flex items-center gap-2">
                    {aiEnabled && draft.title.trim() ? (
                      <button
                        type="button"
                        disabled={Boolean(aiBusy)}
                        onClick={() => {
                          setAiBusy('subtasks')
                          void suggestSubtasks(draft.title, draft.notes).then((res) => {
                            setAiBusy(null)
                            if (!res.ok) {
                              notify(res.error, 'error')
                              return
                            }
                            const added: Subtask[] = res.data.map((title, index) => ({
                              id: `ai-${Date.now()}-${index}`,
                              title,
                              done: false,
                            }))
                            patch({ subtasks: [...draft.subtasks, ...added] })
                          })
                        }}
                        className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-accent-ink transition-colors hover:bg-accent-soft disabled:opacity-50"
                      >
                        <Sparkles className="size-3" strokeWidth={2} aria-hidden="true" />
                        {aiBusy === 'subtasks' ? 'Suggesting…' : 'Suggest'}
                      </button>
                    ) : null}
                    <span className="text-[10.5px] text-muted">
                      {draft.subtasks.filter((subtask) => subtask.done).length} of {draft.subtasks.length} done
                    </span>
                  </div>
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
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="task-notes" className="block text-[11.5px] font-medium text-ink-soft">
                    Notes
                  </label>
                  {aiEnabled && draft.notes.trim() ? (
                    <button
                      type="button"
                      disabled={Boolean(aiBusy)}
                      onClick={() => {
                        setAiBusy('rewrite')
                        void rewriteText(draft.notes, 'task notes').then((res) => {
                          setAiBusy(null)
                          if (res.ok) {
                            patch({ notes: res.data })
                          } else {
                            notify(res.error, 'error')
                          }
                        })
                      }}
                      className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-accent-ink transition-colors hover:bg-accent-soft disabled:opacity-50"
                    >
                      <Sparkles className="size-3" strokeWidth={2} aria-hidden="true" />
                      {aiBusy === 'rewrite' ? 'Rewriting…' : 'Rewrite'}
                    </button>
                  ) : null}
                </div>
                <textarea
                  id="task-notes"
                  rows={3}
                  value={draft.notes}
                  onChange={(event) => patch({ notes: event.target.value })}
                  placeholder="Anything worth remembering later."
                  className={cn(fieldClass, 'resize-none leading-relaxed')}
                />
              </div>

              {draft.status === 'done' ? (
                <div className="mt-4 space-y-3 rounded-xl border border-success/35 bg-success-soft/20 p-3.5">
                  <p className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-success">
                    Closing record
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Closing status" htmlFor="task-closing-status">
                      <select
                        id="task-closing-status"
                        value={draft.closingStatus ?? 'completed'}
                        onChange={(e) =>
                          patch({ closingStatus: e.target.value as TaskClosingStatus })
                        }
                        className={fieldClass}
                      >
                        {taskClosingStatuses.map((cs) => (
                          <option key={cs} value={cs}>
                            {closingStatusMeta[cs].label}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="What was completed? *" htmlFor="task-closing-note">
                      <input
                        id="task-closing-note"
                        value={draft.closingNote ?? ''}
                        onChange={(e) => {
                          setError('')
                          patch({ closingNote: e.target.value })
                        }}
                        placeholder="Short summary of work done…"
                        className={fieldClass}
                      />
                    </Field>
                  </div>

                  <div>
                    <p className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-ink-soft">
                      <Link2 className="size-3.5 text-muted" aria-hidden="true" />
                      Worked files / Deliverable links
                    </p>
                    {(draft.deliverables ?? []).length > 0 ? (
                      <ul className="mt-1.5 space-y-1">
                        {(draft.deliverables ?? []).map((item, idx) => (
                          <li
                            key={`${item.urlOrPath}-${idx}`}
                            className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface px-2.5 py-1 text-[11.5px]"
                          >
                            <span className="truncate">
                              <span className="font-medium text-ink">{item.label}</span>{' '}
                              <span className="text-muted">({item.urlOrPath})</span>
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                patch({
                                  deliverables: (draft.deliverables ?? []).filter(
                                    (_, i) => i !== idx,
                                  ),
                                })
                              }
                              aria-label={`Remove ${item.label}`}
                              className="text-muted hover:text-danger"
                            >
                              <Trash2 className="size-3" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
                      <input
                        value={deliverableLabel}
                        onChange={(e) => setDeliverableLabel(e.target.value)}
                        placeholder="Label (e.g. PR, File, Figma)"
                        className="h-8 rounded-lg border border-line bg-surface px-2.5 text-[16px] text-ink placeholder:text-ink-mute focus:border-accent sm:text-[12px]"
                      />
                      <div className="flex gap-1.5">
                        <input
                          value={deliverableUrl}
                          onChange={(e) => setDeliverableUrl(e.target.value)}
                          placeholder="URL or file path…"
                          className="h-8 min-w-0 flex-1 rounded-lg border border-line bg-surface px-2.5 text-[16px] text-ink placeholder:text-ink-mute focus:border-accent sm:text-[12px]"
                        />
                        <button
                          type="button"
                          disabled={!deliverableUrl.trim()}
                          onClick={() => {
                            const url = deliverableUrl.trim()
                            if (!url) return
                            patch({
                              deliverables: [
                                ...(draft.deliverables ?? []),
                                { label: deliverableLabel.trim() || url, urlOrPath: url },
                              ],
                            })
                            setDeliverableLabel('')
                            setDeliverableUrl('')
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-surface px-2.5 text-[11.5px] font-medium text-ink-soft hover:bg-soft disabled:opacity-40"
                        >
                          <Plus className="size-3" />
                          Add
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>

            <footer className="border-t border-line/70 bg-surface px-5 py-3.5">
              {error ? (
                <p role="alert" className="mb-2 text-[11.5px] font-medium text-danger">
                  {error}
                </p>
              ) : !editing && missingBriefFields.length > 0 ? (
                <p className="mb-2 text-[11px] text-warning">
                  Brief check: add {missingBriefFields.join(', ')}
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
                  {saving ? 'Saving…' : editing ? 'Save changes' : 'Create & assign'}
                </button>
              </div>
              <p className="mt-2 hidden text-[10.5px] text-muted sm:block">
                <kbd className="rounded border border-line bg-soft px-1 py-px font-sans text-[10px]">N</kbd>{' '}
                opens this inside Projects ·{' '}
                <kbd className="rounded border border-line bg-soft px-1 py-px font-sans text-[10px]">⌘↵</kbd>{' '}
                saves
              </p>
            </footer>
            </form>

            {editing ? (
              <div
                className={cn(
                  'min-h-0 flex-1 flex-col border-line/70 lg:flex lg:w-[340px] lg:flex-none lg:border-l',
                  tab === 'activity' ? 'flex' : 'hidden',
                )}
              >
                <TaskActivityTab key={editing.id} task={editing} project={selectedProject} />
              </div>
            ) : null}
          </div>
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
    </ModalPortal>
  )
}

export function TaskComposer() {
  const { composer, tasks } = useProjects()
  if (!composer.open) return null

  const editing = composer.taskId ? tasks.find((task) => task.id === composer.taskId) ?? null : null
  const panelKey = `${editing?.id ?? 'new'}:${composer.projectId ?? ''}:${composer.status}:${composer.milestoneId ?? ''}:${composer.title ?? ''}`

  return <TaskComposerPanel key={panelKey} editing={editing} />
}
