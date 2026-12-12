import { CheckSquare, Plus, Search, SearchX, X } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { CloseTaskDialog } from '../../components/projects/CloseTaskDialog'
import { ActionMenu } from '../../components/ui/action-menu'
import { Badge } from '../../components/ui/badge'
import { Card } from '../../components/ui/card'
import { ConfirmDialog } from '../../components/ui/confirm-dialog'
import { EmptyState } from '../../components/ui/empty-state'
import { FilterSelect } from '../../components/ui/filter-select'
import { Skeleton } from '../../components/ui/skeleton'
import type { Project, ProjectTask, TaskPriority, TaskStatus } from '../../data/projects/types'
import { cn } from '../../lib/cn'
import { formatDueDate, formatDuration } from '../../lib/format'
import {
  getProjectColor,
  isOverdue,
  matchesTaskDueFilter,
  subtaskProgress,
  taskColumns,
  taskPriorityMeta,
  taskStatusMeta,
  type TaskDueFilter,
} from '../../lib/projects/meta'
import {
  canDeleteProjectTask,
  isOwnedProject,
  isProjectManager,
  normalizeEmail,
} from '../../lib/projects/shared'
import { getMemberDisplayName, getMemberInitials } from '../../lib/projects/task-utils'
import { useAuth } from '../../store/auth-context'
import { useClock } from '../../store/clock-context'
import { useProjects } from '../../store/projects-context'
import { useOptionalStudy } from '../../store/study-context'
import { useToast } from '../../store/toast-context'

export function MyTasksPage() {
  const { user } = useAuth()
  const { today } = useClock()
  const {
    status,
    projects,
    selectedOrgId,
    tasks,
    runningTimer,
    reload,
    saveTask,
    moveTask,
    deleteTask,
    startTaskTimer,
    openComposer,
  } = useProjects()
  const study = useOptionalStudy()
  const ownedMilestoneIds = useMemo(
    () => new Set((study?.milestones ?? []).map((m) => m.id)),
    [study?.milestones],
  )
  const { notify } = useToast()

  const myEmail = user?.email ? normalizeEmail(user.email) : ''

  const [scope, setScope] = useState<'mine' | 'all'>('mine')
  const [groupBy, setGroupBy] = useState<'status' | 'project'>('status')
  const [query, setQuery] = useState('')
  const [projectFilter, setProjectFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all')
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all')
  const [dueFilter, setDueFilter] = useState<TaskDueFilter>('all')
  const [tagFilter, setTagFilter] = useState('all')
  const [assigneeFilter, setAssigneeFilter] = useState('all')

  const [quickProjectId, setQuickProjectId] = useState('')
  const [quickTitle, setQuickTitle] = useState('')
  const [quickSaving, setQuickSaving] = useState(false)
  const [confirmDeleteTask, setConfirmDeleteTask] = useState<ProjectTask | null>(null)
  const [closingTask, setClosingTask] = useState<ProjectTask | null>(null)

  const requestMoveTask = (taskId: string, next: TaskStatus) => {
    if (next === 'done') {
      const target = tasks.find((t) => t.id === taskId)
      if (target && target.status !== 'done') {
        setClosingTask(target)
        return
      }
    }
    moveTask(taskId, next)
  }

  const projectById = useMemo(
    () => new Map(projects.map((project) => [project.id, project])),
    [projects],
  )
  const activeProjects = useMemo(
    () =>
      projects.filter((project) => {
        if (project.archived) return false
        if (selectedOrgId === 'all') return true
        if (selectedOrgId === 'none') return !project.organizationId
        return project.organizationId === selectedOrgId
      }),
    [projects, selectedOrgId],
  )

  const canFilterAnyAssignee = useMemo(
    () =>
      scope === 'all' &&
      projects.some((project) => isProjectManager(project, user?.email, user?.uid)),
    [scope, projects, user?.email, user?.uid],
  )

  const effectiveQuickProjectId = useMemo(() => {
    if (quickProjectId && activeProjects.some((p) => p.id === quickProjectId)) {
      return quickProjectId
    }
    if (projectFilter !== 'all' && activeProjects.some((p) => p.id === projectFilter)) {
      return projectFilter
    }
    return activeProjects[0]?.id ?? projects[0]?.id ?? ''
  }, [quickProjectId, projectFilter, activeProjects, projects])

  const allTagOptions = useMemo(() => {
    const tags = new Set<string>()
    for (const task of tasks) {
      for (const tag of task.tags ?? []) {
        tags.add(tag)
      }
    }
    return [...tags].sort((a, b) => a.localeCompare(b))
  }, [tasks])

  const assigneeOptions = useMemo(() => {
    const seen = new Map<string, string>()
    for (const proj of projects) {
      if (!isProjectManager(proj, user?.email, user?.uid)) continue
      for (const member of proj.team) {
        const email = normalizeEmail(member.email)
        if (!seen.has(email)) {
          seen.set(email, getMemberDisplayName(email, proj.team))
        }
      }
    }
    return [...seen.entries()].map(([email, label]) => ({ value: email, label }))
  }, [projects, user?.email, user?.uid])

  const scopedTasks = useMemo(() => {
    return tasks.filter((task) => {
      const proj = projectById.get(task.projectId)
      if (projectFilter === 'all') {
        if (proj?.archived) return false
        if (selectedOrgId === 'none' && proj?.organizationId) return false
        if (selectedOrgId !== 'all' && selectedOrgId !== 'none' && proj?.organizationId !== selectedOrgId) {
          return false
        }
      }
      if (projectFilter !== 'all' && task.projectId !== projectFilter) return false
      if (scope === 'mine') {
        return Boolean(myEmail && task.assigneeEmail && normalizeEmail(task.assigneeEmail) === myEmail)
      }
      return true
    })
  }, [tasks, projectById, projectFilter, selectedOrgId, scope, myEmail])

  const filtering =
    query.trim().length > 0 ||
    projectFilter !== 'all' ||
    statusFilter !== 'all' ||
    priorityFilter !== 'all' ||
    dueFilter !== 'all' ||
    tagFilter !== 'all' ||
    (canFilterAnyAssignee && assigneeFilter !== 'all')

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return scopedTasks
      .filter((task) => {
        if (statusFilter !== 'all' && task.status !== statusFilter) return false
        if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false
        if (!matchesTaskDueFilter(task, dueFilter, today)) return false
        if (tagFilter !== 'all' && !(task.tags ?? []).includes(tagFilter)) return false
        if (canFilterAnyAssignee && assigneeFilter !== 'all') {
          if (assigneeFilter === 'unassigned') {
            if (task.assigneeEmail) return false
          } else if (!task.assigneeEmail || normalizeEmail(task.assigneeEmail) !== assigneeFilter) {
            return false
          }
        }
        if (needle) {
          const hay = `${task.code} ${task.title} ${task.notes ?? ''} ${(task.tags ?? []).join(' ')}`.toLowerCase()
          if (!hay.includes(needle)) return false
        }
        return true
      })
      .sort((a, b) => {
        const aDone = a.status === 'done' ? 1 : 0
        const bDone = b.status === 'done' ? 1 : 0
        if (aDone !== bDone) return aDone - bDone
        const aDue = a.dueDate ?? '9999-12-31'
        const bDue = b.dueDate ?? '9999-12-31'
        return aDue.localeCompare(bDue) || b.createdAt.localeCompare(a.createdAt)
      })
  }, [
    scopedTasks,
    statusFilter,
    priorityFilter,
    dueFilter,
    tagFilter,
    canFilterAnyAssignee,
    assigneeFilter,
    query,
    today,
  ])

  const clearFilters = () => {
    setQuery('')
    setProjectFilter('all')
    setStatusFilter('all')
    setPriorityFilter('all')
    setDueFilter('all')
    setTagFilter('all')
    setAssigneeFilter('all')
  }

  const handleQuickAdd = async (event: FormEvent) => {
    event.preventDefault()
    if (quickSaving) return
    const title = quickTitle.trim()
    if (!title) return
    if (!effectiveQuickProjectId) {
      notify('Select a project first before creating a task.', 'error')
      return
    }

    const targetProject = projectById.get(effectiveQuickProjectId)
    const assignToMe =
      scope === 'mine' && Boolean(myEmail && targetProject?.participants.includes(myEmail))

    setQuickSaving(true)
    try {
      const saved = await saveTask({
        projectId: effectiveQuickProjectId,
        title,
        notes: '',
        status: 'todo',
        priority: 'medium',
        dueDate: null,
        assigneeEmail: assignToMe ? myEmail : null,
        tags: [],
        subtasks: [],
        milestoneId: '',
      })
      if (saved) {
        setQuickTitle('')
        notify(`Task added to ${targetProject?.name ?? 'project'}.`)
      }
    } finally {
      setQuickSaving(false)
    }
  }

  if (status === 'loading' && tasks.length === 0) {
    return (
      <div className="animate-fade">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="mt-3 h-8 w-44" />
        <Skeleton className="mt-6 h-14 rounded-card" />
        <Skeleton className="mt-4 h-64 rounded-card" />
      </div>
    )
  }

  if (status === 'error' && projects.length === 0) {
    return (
      <Card className="mx-auto mt-8 max-w-md p-8 text-center sm:mt-16">
        <h2 className="text-[16px] font-semibold">Tasks didn&apos;t load</h2>
        <p className="mt-1.5 text-[12.5px] text-muted">Try once more — nothing is lost.</p>
        <button
          type="button"
          onClick={reload}
          className="mt-5 inline-flex h-9 items-center rounded-xl bg-accent px-4 text-[13px] font-medium text-white hover:bg-accent-hover dark:text-canvas"
        >
          Try again
        </button>
      </Card>
    )
  }

  const renderTaskRow = (task: ProjectTask, project?: Project) => {
    const color = project ? getProjectColor(project.color) : null
    const priority = taskPriorityMeta[task.priority]
    const steps = subtaskProgress(task)
    const showLearning = Boolean(
      task.milestoneId &&
        isOwnedProject(project, user?.uid) &&
        ownedMilestoneIds.has(task.milestoneId),
    )

    return (
      <li
        key={task.id}
        className="flex items-center gap-2 rounded-xl px-2 py-2 transition-colors hover:bg-soft/60"
      >
        <button
          type="button"
          onClick={() => requestMoveTask(task.id, task.status === 'done' ? 'todo' : 'done')}
          aria-label={task.status === 'done' ? `Reopen ${task.title}` : `Mark ${task.title} done`}
          className={cn(
            'grid size-4 shrink-0 place-items-center rounded-[5px] border transition-colors',
            task.status === 'done'
              ? 'border-success bg-success/15 text-success'
              : 'border-line-strong text-transparent hover:border-success hover:text-success',
          )}
        >
          <span className="size-2 rounded-[2px] bg-current" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => openComposer({ taskId: task.id })}
          className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-1 text-left sm:flex-nowrap"
        >
          {task.code ? (
            <span className="shrink-0 font-mono text-[10.5px] text-muted">{task.code}</span>
          ) : null}
          <span
            className={cn(
              'min-w-0 flex-1 truncate text-[12.5px] font-medium',
              task.status === 'done' ? 'text-muted line-through' : 'text-ink',
            )}
          >
            {task.title}
          </span>

          {groupBy === 'status' && project ? (
            <span className="hidden shrink-0 items-center gap-1.5 text-[11px] text-muted md:inline-flex">
              {color ? (
                <span
                  className={cn('size-1.5 rounded-full', color.dot)}
                  style={color.dotStyle}
                  aria-hidden="true"
                />
              ) : null}
              <span className="max-w-[14ch] truncate">{project.name}</span>
            </span>
          ) : null}

          {(task.tags ?? []).slice(0, 2).map((tag) => (
            <span
              key={tag}
              className="hidden shrink-0 rounded bg-soft px-1.5 py-px text-[10px] font-medium text-ink-soft md:inline"
            >
              #{tag}
            </span>
          ))}

          {task.estimateMinutes ? (
            <span className="hidden shrink-0 text-[10.5px] tabular-nums text-muted sm:inline">
              {formatDuration(task.estimateMinutes)}
            </span>
          ) : null}

          {steps ? (
            <span className="hidden shrink-0 text-[10.5px] tabular-nums text-muted sm:inline">
              {steps.done}/{steps.total}
            </span>
          ) : null}

          {task.assigneeEmail ? (
            <span
              title={`Assigned to ${getMemberDisplayName(task.assigneeEmail, project?.team)}`}
              className="hidden size-5 shrink-0 place-items-center rounded-full bg-accent-soft text-[9px] font-semibold text-accent-ink sm:grid"
            >
              {getMemberInitials(task.assigneeEmail, project?.team)}
            </span>
          ) : null}

          <span
            className={cn(
              'hidden w-24 shrink-0 text-right text-[10.5px] text-muted sm:inline',
              isOverdue(task.dueDate, today) && task.status !== 'done' && 'font-medium text-danger',
            )}
          >
            {task.status === 'done' ? 'Done' : formatDueDate(task.dueDate) ?? 'No date'}
          </span>

          <Badge tone={priority.tone}>{priority.label}</Badge>
          {showLearning ? <Badge tone="info">Learning</Badge> : null}
          {groupBy === 'project' ? (
            <Badge tone={taskStatusMeta[task.status].tone}>
              {taskStatusMeta[task.status].label}
            </Badge>
          ) : null}
        </button>

        <ActionMenu
          label={`Actions for ${task.title}`}
          triggerClassName="size-8 sm:size-7 shrink-0"
          actions={[
            { label: 'Edit task', onSelect: () => openComposer({ taskId: task.id }) },
            {
              label: runningTimer?.taskId === task.id ? 'Stop timer' : 'Start timer',
              onSelect: () => void startTaskTimer(task),
            },
            ...taskColumns
              .filter((col) => col !== task.status)
              .map((col) => ({
                label: `Move to ${taskStatusMeta[col].label}`,
                onSelect: () => requestMoveTask(task.id, col),
              })),
            ...(canDeleteProjectTask(project, task, user?.email, user?.uid)
              ? [
                  {
                    label: 'Delete task',
                    tone: 'danger' as const,
                    onSelect: () => setConfirmDeleteTask(task),
                  },
                ]
              : []),
          ]}
        />
      </li>
    )
  }

  return (
    <div className="animate-rise">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
            Projects
          </p>
          <h1 className="mt-2 text-[28px] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[32px]">
            My Tasks
          </h1>
          <p className="mt-2 max-w-md text-[13px] leading-relaxed text-ink-soft">
            {visible.filter((t) => t.status !== 'done').length} open ·{' '}
            {visible.filter((t) => t.status === 'done').length} done
            {scope === 'mine' ? ' assigned to you' : ' across your projects'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-line bg-surface p-1" role="group" aria-label="Task scope">
            {([
              { id: 'mine' as const, label: 'Assigned to me' },
              { id: 'all' as const, label: 'All tasks I can see' },
            ]).map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={scope === option.id}
                onClick={() => setScope(option.id)}
                className={cn(
                  'inline-flex h-7 items-center rounded-lg px-2.5 text-[11.5px] font-medium transition-colors duration-200',
                  scope === option.id ? 'bg-accent-soft text-accent-ink' : 'text-muted hover:text-ink',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-xl border border-line bg-surface p-1" role="group" aria-label="Group tasks">
            {([
              { id: 'status' as const, label: 'By status' },
              { id: 'project' as const, label: 'By project' },
            ]).map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={groupBy === option.id}
                onClick={() => setGroupBy(option.id)}
                className={cn(
                  'inline-flex h-7 items-center rounded-lg px-2.5 text-[11.5px] font-medium transition-colors duration-200',
                  groupBy === option.id ? 'bg-accent-soft text-accent-ink' : 'text-muted hover:text-ink',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              openComposer({
                projectId: effectiveQuickProjectId || undefined,
                assigneeEmail: scope === 'mine' && myEmail ? myEmail : null,
              })
            }
            disabled={projects.length === 0}
            className="inline-flex h-[38px] items-center gap-2 rounded-xl bg-accent px-3.5 text-[12.5px] font-semibold text-white shadow-card transition-colors duration-200 hover:bg-accent-hover disabled:opacity-40 dark:text-canvas"
          >
            <Plus className="size-4" strokeWidth={2.3} aria-hidden="true" />
            Add task
          </button>
        </div>
      </header>

      <Card className="mt-5 p-3">
        <form onSubmit={(event) => void handleQuickAdd(event)} className="flex flex-wrap items-center gap-2">
          <FilterSelect
            label="Quick-add project"
            value={effectiveQuickProjectId}
            onChange={(value) => setQuickProjectId(value)}
            options={
              activeProjects.length > 0
                ? activeProjects.map((project) => ({ value: project.id, label: project.name }))
                : [{ value: '', label: 'No active project' }]
            }
          />
          <input
            value={quickTitle}
            onChange={(event) => setQuickTitle(event.target.value)}
            disabled={!effectiveQuickProjectId || quickSaving}
            placeholder={
              effectiveQuickProjectId
                ? scope === 'mine'
                  ? 'Quick add a task assigned to me…'
                  : 'Quick add a task to this project…'
                : 'Join or create a project first'
            }
            aria-label="Quick add task title"
            className="h-9 min-w-0 w-full flex-1 rounded-xl border border-line bg-canvas/60 px-3 text-[16px] text-ink placeholder:text-muted/70 transition-colors focus:border-accent focus:bg-surface disabled:opacity-50 sm:w-auto sm:min-w-[200px] sm:text-[12.5px]"
          />
          <button
            type="submit"
            disabled={!effectiveQuickProjectId || !quickTitle.trim() || quickSaving}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-[12px] font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40 dark:text-canvas"
          >
            <Plus className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
            {quickSaving ? 'Adding…' : 'Quick add'}
          </button>
        </form>
      </Card>

      <Card className="mt-3 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[180px] flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted"
              strokeWidth={2}
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search code, title, tag…"
              aria-label="Search tasks"
              className="h-9 w-full rounded-xl border border-line bg-canvas/60 pl-8 pr-8 text-[12.5px] text-ink placeholder:text-muted/70 transition-colors focus:border-accent focus:bg-surface"
            />
            {query ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery('')}
                className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-muted hover:text-ink"
              >
                <X className="size-3.5" />
              </button>
            ) : null}
          </div>

          <FilterSelect
            label="Project"
            value={projectFilter}
            onChange={setProjectFilter}
            options={[
              { value: 'all', label: 'All projects' },
              ...projects.map((project) => ({ value: project.id, label: project.name })),
            ]}
          />

          <FilterSelect
            label="Status"
            value={statusFilter}
            onChange={(value) => setStatusFilter(value as 'all' | TaskStatus)}
            options={[
              { value: 'all', label: 'Any status' },
              ...taskColumns.map((col) => ({ value: col, label: taskStatusMeta[col].label })),
            ]}
          />

          <FilterSelect
            label="Priority"
            value={priorityFilter}
            onChange={(value) => setPriorityFilter(value as 'all' | TaskPriority)}
            options={[
              { value: 'all', label: 'Any priority' },
              { value: 'high', label: 'High' },
              { value: 'medium', label: 'Medium' },
              { value: 'low', label: 'Low' },
            ]}
          />

          <FilterSelect
            label="Due"
            value={dueFilter}
            onChange={(value) => setDueFilter(value as TaskDueFilter)}
            options={[
              { value: 'all', label: 'Any date' },
              { value: 'today', label: 'Today' },
              { value: 'this-week', label: 'This week' },
              { value: 'overdue', label: 'Overdue' },
              { value: 'no-date', label: 'No date' },
            ]}
          />

          {allTagOptions.length > 0 ? (
            <FilterSelect
              label="Tag"
              value={tagFilter}
              onChange={setTagFilter}
              options={[
                { value: 'all', label: 'All tags' },
                ...allTagOptions.map((tag) => ({ value: tag, label: `#${tag}` })),
              ]}
            />
          ) : null}

          {canFilterAnyAssignee ? (
            <FilterSelect
              label="Assignee"
              value={assigneeFilter}
              onChange={setAssigneeFilter}
              options={[
                { value: 'all', label: 'Anyone' },
                { value: 'unassigned', label: 'Unassigned' },
                ...assigneeOptions,
              ]}
            />
          ) : null}

          {filtering ? (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-line px-3 text-[12px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
            >
              <X className="size-3.5" aria-hidden="true" />
              Clear
            </button>
          ) : null}
        </div>
      </Card>

      <Card className="mt-4">
        {visible.length === 0 ? (
          <EmptyState
            icon={filtering ? SearchX : CheckSquare}
            title={
              filtering
                ? 'No tasks match those filters'
                : scope === 'mine'
                  ? 'Nothing assigned to you yet'
                  : 'No tasks across your projects yet'
            }
            description={
              filtering
                ? 'Try clearing a filter or broadening your search.'
                : scope === 'mine'
                  ? 'Assign a task to yourself or use the quick-add bar above.'
                  : 'Create a task in any project to see it here.'
            }
            action={
              filtering ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex h-9 items-center rounded-xl border border-line px-3.5 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
                >
                  Clear filters
                </button>
              ) : scope === 'mine' ? (
                <button
                  type="button"
                  onClick={() => setScope('all')}
                  className="inline-flex h-9 items-center rounded-xl border border-line px-3.5 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
                >
                  View all tasks I can see
                </button>
              ) : undefined
            }
          />
        ) : groupBy === 'status' ? (
          <div className="divide-y divide-line/70">
            {taskColumns.map((col) => {
              const group = visible.filter((task) => task.status === col)
              if (group.length === 0) return null
              return (
                <section key={col} className="px-3 py-2.5">
                  <div className="flex items-center gap-2 px-2 py-1">
                    <Badge tone={taskStatusMeta[col].tone}>{taskStatusMeta[col].label}</Badge>
                    <span className="text-[11px] tabular-nums text-muted">{group.length}</span>
                  </div>
                  <ul>{group.map((task) => renderTaskRow(task, projectById.get(task.projectId)))}</ul>
                </section>
              )
            })}
          </div>
        ) : (
          <div className="divide-y divide-line/70">
            {projects.map((project) => {
              const group = visible.filter((task) => task.projectId === project.id)
              if (group.length === 0) return null
              const color = getProjectColor(project.color)
              return (
                <section key={project.id} className="px-3 py-2.5">
                  <div className="flex items-center gap-2 px-2 py-1">
                    <span
                      className={cn('size-1.5 rounded-full', color.dot)}
                      style={color.dotStyle}
                      aria-hidden="true"
                    />
                    <h2 className="text-[12px] font-semibold text-ink-soft">{project.name}</h2>
                    <span className="text-[11px] tabular-nums text-muted">{group.length}</span>
                  </div>
                  <ul>{group.map((task) => renderTaskRow(task, project))}</ul>
                </section>
              )
            })}
          </div>
        )}
      </Card>

      {closingTask ? (
        <CloseTaskDialog
          task={closingTask}
          onClose={() => setClosingTask(null)}
          onConfirm={(closing) => moveTask(closingTask.id, 'done', closing)}
        />
      ) : null}

      {confirmDeleteTask ? (
        <ConfirmDialog
          title={`Delete "${confirmDeleteTask.title}"?`}
          description="This permanently deletes the task and its subtasks."
          confirmLabel="Delete task"
          confirmTone="danger"
          onConfirm={() => {
            deleteTask(confirmDeleteTask.id)
            notify('Task deleted.')
            setConfirmDeleteTask(null)
          }}
          onCancel={() => setConfirmDeleteTask(null)}
        />
      ) : null}
    </div>
  )
}
