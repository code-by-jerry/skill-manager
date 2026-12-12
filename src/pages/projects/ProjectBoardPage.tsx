import { LayoutGrid, List, Plus, Search, SearchX, SlidersHorizontal, UserCheck, Users, X } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CloseTaskDialog } from '../../components/projects/CloseTaskDialog'
import { ProjectTeamDialog } from '../../components/projects/ProjectTeamDialog'
import { TaskCard } from '../../components/projects/TaskCard'
import { ActionMenu } from '../../components/ui/action-menu'
import { Badge } from '../../components/ui/badge'
import { Card, CardHeader } from '../../components/ui/card'
import { ConfirmDialog } from '../../components/ui/confirm-dialog'
import { EmptyState } from '../../components/ui/empty-state'
import { FilterSelect } from '../../components/ui/filter-select'
import type { ProjectTask, TaskPriority, TaskStatus } from '../../data/projects/types'
import { cn } from '../../lib/cn'
import { formatDueDate, formatDuration, formatShortDate } from '../../lib/format'
import { totalsFor } from '../../lib/money/aggregate'
import { formatMoney, formatSignedMoney } from '../../lib/money/format'
import { entryLabel } from '../../lib/money/meta'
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
import { canDeleteProjectTask, isOwnedProject, normalizeEmail } from '../../lib/projects/shared'
import { getMemberDisplayName, getMemberInitials } from '../../lib/projects/task-utils'
import { useAuth } from '../../store/auth-context'
import { useClock } from '../../store/clock-context'
import { useProjects } from '../../store/projects-context'
import { useOptionalStudy } from '../../store/study-context'
import { useToast } from '../../store/toast-context'

const columnTone: Record<TaskStatus, string> = {
  todo: 'bg-muted',
  doing: 'bg-warning',
  blocked: 'bg-danger',
  done: 'bg-success',
}

const emptyQuickAdd: Record<TaskStatus, string> = {
  todo: '',
  doing: '',
  blocked: '',
  done: '',
}

export function ProjectBoardPage() {
  const { user } = useAuth()
  const { today } = useClock()
  const {
    status,
    projects,
    organizations,
    selectedOrgId,
    setSelectedOrgId,
    meMode,
    setMeMode,
    tasks,
    entries,
    runningTimer,
    reload,
    saveTask,
    moveTask,
    deleteTask,
    startTaskTimer,
    openComposer,
  } = useProjects()
  const study = useOptionalStudy()
  const studyStatus = study?.status ?? 'ready'
  const milestones = useMemo(() => study?.milestones ?? [], [study?.milestones])
  const ownedMilestoneIds = useMemo(() => new Set(milestones.map((m) => m.id)), [milestones])
  const { notify } = useToast()
  const [params, setParams] = useSearchParams()
  const [view, setView] = useState<'board' | 'list'>('board')
  const [query, setQuery] = useState('')
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all')
  const [dueFilter, setDueFilter] = useState<TaskDueFilter>('all')
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all')
  const [quickTitles, setQuickTitles] = useState<Record<TaskStatus, string>>(emptyQuickAdd)
  const [quickSaving, setQuickSaving] = useState<Record<TaskStatus, boolean>>({
    todo: false,
    doing: false,
    blocked: false,
    done: false,
  })
  const [confirmDeleteTask, setConfirmDeleteTask] = useState<ProjectTask | null>(null)
  const [closingTask, setClosingTask] = useState<ProjectTask | null>(null)
  const [teamOpen, setTeamOpen] = useState(false)
  const [dragging, setDragging] = useState<string | null>(null)
  const [overColumn, setOverColumn] = useState<TaskStatus | null>(null)
  const [mobileColumn, setMobileColumn] = useState<TaskStatus>('todo')
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)
  const [isTouchDevice] = useState(
    () => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches),
  )

  const userEmail = user?.email ? normalizeEmail(user.email) : ''
  const visibleOrganizations = useMemo(
    () =>
      meMode
        ? organizations.filter(
            (org) =>
              normalizeEmail(org.ownerEmail) === userEmail ||
              org.memberEmails.some((e) => normalizeEmail(e) === userEmail),
          )
        : organizations,
    [organizations, meMode, userEmail],
  )
  const effectiveOrgId = useMemo(() => {
    if (selectedOrgId === 'all' || selectedOrgId === 'none') return selectedOrgId
    return visibleOrganizations.some((org) => org.id === selectedOrgId) ? selectedOrgId : 'all'
  }, [selectedOrgId, visibleOrganizations])

  const projectFilter = params.get('project') ?? 'all'
  const projectById = useMemo(
    () => new Map(projects.map((project) => [project.id, project])),
    [projects],
  )
  const activeProjects = useMemo(
    () =>
      projects.filter((project) => {
        if (project.archived) return false
        if (meMode && userEmail && !project.participants.includes(userEmail)) return false
        if (effectiveOrgId === 'all') return true
        if (effectiveOrgId === 'none') return !project.organizationId
        return project.organizationId === effectiveOrgId
      }),
    [projects, meMode, userEmail, effectiveOrgId],
  )

  const projectOptions = useMemo(() => {
    const list = [...activeProjects]
    const selected = projectFilter !== 'all' ? projectById.get(projectFilter) : undefined
    if (selected && selected.archived) {
      list.push(selected)
    }
    return list
  }, [activeProjects, projectFilter, projectById])

  const projectScoped = useMemo(() => {
    if (projectFilter !== 'all') {
      return tasks.filter((task) => task.projectId === projectFilter)
    }
    const visibleIds = new Set(activeProjects.map((p) => p.id))
    return tasks.filter((task) => visibleIds.has(task.projectId))
  }, [tasks, projectFilter, activeProjects])

  const filtering =
    meMode ||
    query.trim().length > 0 ||
    priorityFilter !== 'all' ||
    statusFilter !== 'all' ||
    dueFilter !== 'all' ||
    assigneeFilter !== 'all'

  const assigneeOptions = useMemo(() => {
    const scopeProjects =
      projectFilter !== 'all'
        ? projectOptions.filter((p) => p.id === projectFilter)
        : projectOptions
    const seen = new Map<string, string>()
    for (const proj of scopeProjects) {
      for (const member of proj.team) {
        const email = normalizeEmail(member.email)
        if (!seen.has(email)) {
          seen.set(email, getMemberDisplayName(email, proj.team))
        }
      }
    }
    return [...seen.entries()].map(([email, label]) => ({ value: email, label }))
  }, [projectFilter, projectOptions])

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return projectScoped.filter((task) => {
      if (meMode && (!task.assigneeEmail || normalizeEmail(task.assigneeEmail) !== userEmail)) {
        return false
      }
      if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false
      if (statusFilter !== 'all' && task.status !== statusFilter) return false
      if (!matchesTaskDueFilter(task, dueFilter, today)) return false
      if (assigneeFilter === 'unassigned') {
        if (task.assigneeEmail) return false
      } else if (assigneeFilter !== 'all') {
        if (!task.assigneeEmail || normalizeEmail(task.assigneeEmail) !== assigneeFilter) return false
      }
      if (needle) {
        const hay = `${task.code} ${task.title} ${task.notes ?? ''} ${(task.tags ?? []).join(' ')}`.toLowerCase()
        if (!hay.includes(needle)) return false
      }
      return true
    })
  }, [projectScoped, meMode, userEmail, priorityFilter, statusFilter, dueFilter, assigneeFilter, query, today])

  const clearFilters = () => {
    setMeMode(false)
    setQuery('')
    setPriorityFilter('all')
    setStatusFilter('all')
    setDueFilter('all')
    setAssigneeFilter('all')
  }

  const selectedProject = projectFilter !== 'all' ? projectById.get(projectFilter) : undefined
  const showMoneyCard =
    projectFilter === 'all' || !selectedProject || isOwnedProject(selectedProject, user?.uid)

  const ownedActiveProjects = useMemo(
    () => activeProjects.filter((project) => isOwnedProject(project, user?.uid)),
    [activeProjects, user?.uid],
  )

  const moneyEntries = useMemo(() => {
    const ids = new Set(
      projectFilter === 'all'
        ? ownedActiveProjects.map((project) => project.id)
        : isOwnedProject(selectedProject, user?.uid)
          ? [projectFilter]
          : [],
    )
    return entries
      .filter((entry) => entry.projectId && ids.has(entry.projectId))
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
  }, [entries, projectFilter, ownedActiveProjects, selectedProject, user?.uid])

  const linkedSpend = useMemo(() => totalsFor(moneyEntries).expense, [moneyEntries])

  // "Create task from milestone" arrives as a query param and opens a prefilled task.
  const pendingMilestoneId = params.get('newTask')

  useEffect(() => {
    if (!pendingMilestoneId || status !== 'ready' || studyStatus === 'loading') return

    const milestone = milestones.find((entry) => entry.id === pendingMilestoneId)
    const ownedProjects = projects.filter((project) => isOwnedProject(project, user?.uid))
    const projectId =
      projectFilter !== 'all'
        ? isOwnedProject(projectById.get(projectFilter), user?.uid)
          ? projectFilter
          : undefined
        : (ownedActiveProjects[0]?.id ?? ownedProjects[0]?.id)

    if (milestone && projectId) {
      openComposer({
        projectId,
        milestoneId: milestone.id,
        title: milestone.title,
        status: 'todo',
      })
    }

    setParams(projectFilter === 'all' ? {} : { project: projectFilter }, { replace: true })
  }, [
    pendingMilestoneId,
    status,
    studyStatus,
    milestones,
    projectFilter,
    projectById,
    ownedActiveProjects,
    projects,
    user?.uid,
    openComposer,
    setParams,
  ])

  const handleEdit = (taskId: string) => openComposer({ taskId })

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

  if (status === 'error' && projects.length === 0) {
    return (
      <Card className="mx-auto mt-8 max-w-md p-8 text-center sm:mt-16">
        <h2 className="text-[16px] font-semibold">The board didn&apos;t load</h2>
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

  if (status === 'ready' && projectFilter !== 'all' && !selectedProject) {
    return (
      <Card className="mx-auto mt-8 max-w-md p-8 text-center sm:mt-16">
        <h2 className="text-[16px] font-semibold">You no longer have access to this project</h2>
        <p className="mt-1.5 text-[12.5px] text-muted">
          Ask the project owner or a manager if you still need access, or view your other projects.
        </p>
        <button
          type="button"
          onClick={() => setParams({}, { replace: true })}
          className="mt-5 inline-flex h-9 items-center rounded-xl bg-accent px-4 text-[13px] font-medium text-white hover:bg-accent-hover dark:text-canvas"
        >
          View all projects
        </button>
      </Card>
    )
  }

  const defaultProjectId =
    projectFilter !== 'all' ? projectFilter : (activeProjects[0]?.id ?? projects[0]?.id ?? '')

  const newTask = (column?: TaskStatus) =>
    openComposer({
      projectId: defaultProjectId || undefined,
      status: column ?? 'todo',
    })

  const handleQuickAdd = async (event: FormEvent, column: TaskStatus) => {
    event.preventDefault()
    if (quickSaving[column]) return
    const title = quickTitles[column].trim()
    if (!title) return
    if (!defaultProjectId) {
      notify('Create a project first before adding tasks.', 'error')
      return
    }

    setQuickSaving((current) => ({ ...current, [column]: true }))
    try {
      const saved = await saveTask({
        projectId: defaultProjectId,
        title,
        notes: '',
        status: column,
        priority: 'medium',
        dueDate: null,
        subtasks: [],
        milestoneId: '',
      })
      if (saved) {
        setQuickTitles((current) => ({ ...current, [column]: '' }))
        notify(`Added to ${taskStatusMeta[column].label.toLowerCase()}.`)
      }
    } finally {
      setQuickSaving((current) => ({ ...current, [column]: false }))
    }
  }

  return (
    <div className="animate-rise min-w-0">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
            Projects
          </p>
          <h1 className="mt-2 text-[28px] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[32px]">
            Board
          </h1>
          <p className="mt-2 max-w-md text-[13px] leading-relaxed text-ink-soft">
            {visible.filter((task) => task.status !== 'done').length} open ·{' '}
            {visible.filter((task) => task.status === 'done').length} done
            {projectFilter !== 'all' ? ` · ${projectById.get(projectFilter)?.name ?? ''}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedProject ? (
            <button
              type="button"
              onClick={() => setTeamOpen(true)}
              className="inline-flex h-[38px] items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
            >
              <Users className="size-3.5" strokeWidth={2} aria-hidden="true" />
              Team ({selectedProject.team.length})
            </button>
          ) : null}

          <div className="inline-flex rounded-xl border border-line bg-surface p-1">
            {([
              { id: 'board' as const, label: 'Board', icon: LayoutGrid },
              { id: 'list' as const, label: 'List', icon: List },
            ]).map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={view === option.id}
                onClick={() => setView(option.id)}
                className={cn(
                  'inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-[11.5px] font-medium transition-colors duration-200',
                  view === option.id ? 'bg-accent-soft text-accent-ink' : 'text-muted hover:text-ink',
                )}
              >
                <option.icon className="size-3.5" strokeWidth={2} aria-hidden="true" />
                {option.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            aria-pressed={meMode}
            onClick={() => setMeMode(!meMode)}
            className={cn(
              'inline-flex h-[38px] items-center gap-1.5 rounded-xl border px-3 text-[12.5px] font-medium transition-colors',
              meMode
                ? 'border-accent bg-accent-soft text-accent-ink'
                : 'border-line bg-surface text-ink-soft hover:bg-soft hover:text-ink',
            )}
          >
            <UserCheck className="size-3.5" strokeWidth={2} aria-hidden="true" />
            Me mode
          </button>

          <button
            type="button"
            onClick={() => newTask()}
            className="inline-flex h-[38px] items-center gap-2 rounded-xl bg-accent px-3.5 text-[12.5px] font-semibold text-white shadow-card transition-colors duration-200 hover:bg-accent-hover dark:text-canvas"
          >
            <Plus className="size-4" strokeWidth={2.3} aria-hidden="true" />
            Add task
            <kbd className="ml-0.5 hidden rounded border border-white/25 px-1 text-[10px] font-medium text-white/80 sm:inline dark:border-canvas/25 dark:text-canvas/70">
              N
            </kbd>
          </button>
        </div>
      </header>

      <Card className="mt-4 p-3 sm:mt-5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 flex-1 sm:min-w-[180px]">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted"
              strokeWidth={2}
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search tasks…"
              aria-label="Search tasks"
              className="h-9 w-full rounded-xl border border-line bg-canvas/60 pl-8 pr-8 text-[16px] text-ink placeholder:text-muted/70 transition-colors focus:border-accent focus:bg-surface sm:text-[12.5px]"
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

          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            aria-expanded={mobileFiltersOpen}
            className={cn(
              'inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-[12px] font-medium transition-colors sm:hidden',
              mobileFiltersOpen || filtering
                ? 'border-accent bg-accent-soft text-accent-ink'
                : 'border-line bg-canvas/60 text-ink-soft hover:bg-soft',
            )}
          >
            <SlidersHorizontal className="size-3.5" aria-hidden="true" />
            Filters
          </button>

          <div className={cn(mobileFiltersOpen ? 'contents' : 'hidden sm:contents')}>

          {visibleOrganizations.length > 0 ? (
            <FilterSelect
              label="Organization"
              value={effectiveOrgId}
              onChange={(value) => setSelectedOrgId(value)}
              options={[
                { value: 'all', label: 'All orgs' },
                ...visibleOrganizations.map((org) => {
                  const owner = normalizeEmail(org.ownerEmail)
                  const suffix = owner && owner !== userEmail ? ` (${owner})` : ''
                  return { value: org.id, label: `${org.name}${suffix}` }
                }),
                { value: 'none', label: 'No org' },
              ]}
            />
          ) : null}

          <FilterSelect
            label="Project"
            value={projectFilter}
            onChange={(value) =>
              setParams(value === 'all' ? {} : { project: value }, { replace: true })
            }
            options={[
              { value: 'all', label: 'All projects' },
              ...projectOptions.map((project) => ({ value: project.id, label: project.name })),
            ]}
          />

          <FilterSelect
            label="Assignee"
            value={assigneeFilter}
            onChange={(value) => setAssigneeFilter(value)}
            options={[
              { value: 'all', label: 'Anyone' },
              { value: 'unassigned', label: 'Unassigned' },
              ...assigneeOptions,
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
            label="Status"
            value={statusFilter}
            onChange={(value) => setStatusFilter(value as 'all' | TaskStatus)}
            options={[
              { value: 'all', label: 'Any status' },
              ...taskColumns.map((statusOption) => ({
                value: statusOption,
                label: taskStatusMeta[statusOption].label,
              })),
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

          {filtering ? (
            <button
              type="button"
              onClick={clearFilters}
              className="h-9 rounded-xl px-2.5 text-[12px] font-medium text-muted transition-colors hover:text-ink"
            >
              Clear
            </button>
          ) : null}
          </div>
        </div>
      </Card>

      {filtering && visible.length === 0 && view === 'board' ? (
        <Card className="mt-4 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
            <span className="text-ink-soft">No tasks match the current search or filters.</span>
            <button
              type="button"
              onClick={clearFilters}
              className="font-medium text-accent-ink hover:underline"
            >
              Clear filters
            </button>
          </div>
        </Card>
      ) : null}

      {view === 'board' ? (
        <>
          <div
            role="tablist"
            aria-label="Board status columns"
            className="mt-4 grid grid-cols-4 gap-1 rounded-xl border border-line bg-canvas/60 p-1 md:hidden"
          >
            {taskColumns.map((column) => {
              const count = visible.filter((task) => task.status === column).length
              const active = mobileColumn === column
              return (
                <button
                  key={column}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMobileColumn(column)}
                  className={cn(
                    'flex h-9 items-center justify-center gap-1 rounded-lg px-1 text-[11px] font-medium transition-colors',
                    active
                      ? 'bg-surface text-ink shadow-card'
                      : 'text-muted hover:text-ink',
                  )}
                >
                  <span className={cn('size-1.5 shrink-0 rounded-full', columnTone[column])} aria-hidden="true" />
                  <span className="truncate">{taskStatusMeta[column].label}</span>
                  <span className="text-[10px] tabular-nums opacity-75">{count}</span>
                </button>
              )
            })}
          </div>

          <div className="mt-3 grid gap-3 md:mt-5 md:grid-cols-2 xl:grid-cols-4">
          {taskColumns.map((column) => {
            const columnTasks = visible
              .filter((task) => task.status === column)
              .sort((a, b) => {
                const order = { high: 0, medium: 1, low: 2 }
                if (order[a.priority] !== order[b.priority]) return order[a.priority] - order[b.priority]
                return (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999')
              })

            return (
              <section
                key={column}
                onDragOver={(event) => {
                  if (isTouchDevice) return
                  event.preventDefault()
                  setOverColumn(column)
                }}
                onDragLeave={() => setOverColumn((current) => (current === column ? null : current))}
                onDrop={(event) => {
                  if (isTouchDevice) return
                  event.preventDefault()
                  const taskId = event.dataTransfer.getData('text/plain') || dragging
                  if (taskId) requestMoveTask(taskId, column)
                  setDragging(null)
                  setOverColumn(null)
                }}
                aria-label={`${taskStatusMeta[column].label} column`}
                className={cn(
                  'min-w-0 flex-col rounded-card border p-2.5 transition-colors duration-200',
                  mobileColumn === column ? 'flex' : 'hidden md:flex',
                  overColumn === column
                    ? 'border-accent/60 bg-accent-soft/40'
                    : 'border-line bg-soft/40',
                )}
              >
                <header className="flex items-center gap-2 px-1.5 pb-2 pt-1">
                  <span className={cn('size-1.5 rounded-full', columnTone[column])} aria-hidden="true" />
                  <h2 className="text-[11.5px] font-semibold text-ink-soft">
                    {taskStatusMeta[column].label}
                  </h2>
                  <span className="text-[10.5px] tabular-nums text-muted">{columnTasks.length}</span>
                  <button
                    type="button"
                    onClick={() => newTask(column)}
                    aria-label={`Add task to ${taskStatusMeta[column].label}`}
                    className="ml-auto grid size-7 place-items-center rounded-lg text-muted transition-colors hover:bg-surface hover:text-ink"
                  >
                    <Plus className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
                  </button>
                </header>

                <div className="flex flex-1 flex-col gap-2">
                  {columnTasks.map((task) => {
                    const taskProject = projectById.get(task.projectId)
                    const showLearningBadge = Boolean(
                      task.milestoneId &&
                        isOwnedProject(taskProject, user?.uid) &&
                        ownedMilestoneIds.has(task.milestoneId),
                    )
                    return (
                      <TaskCard
                        key={task.id}
                        task={task}
                        project={taskProject}
                        showLearningBadge={showLearningBadge}
                        canDelete={canDeleteProjectTask(taskProject, task, user?.email, user?.uid)}
                        isTimerRunning={runningTimer?.taskId === task.id}
                        onToggleTimer={(item) => void startTaskTimer(item)}
                        onEdit={(item) => handleEdit(item.id)}
                        onToggleDone={(item) => requestMoveTask(item.id, item.status === 'done' ? 'todo' : 'done')}
                        onMove={requestMoveTask}
                        onDelete={(item) => setConfirmDeleteTask(item)}
                        onDragStart={isTouchDevice ? undefined : () => setDragging(task.id)}
                        onDragEnd={
                          isTouchDevice
                            ? undefined
                            : () => {
                                setDragging(null)
                                setOverColumn(null)
                              }
                        }
                        dragging={dragging === task.id}
                      />
                    )
                  })}

                  {columnTasks.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-line px-2 py-5 text-center text-[10.5px] text-muted">
                      {filtering ? 'No matching tasks' : isTouchDevice ? 'No tasks yet' : 'Drop a task here'}
                    </p>
                  ) : null}
                </div>

                <form onSubmit={(event) => handleQuickAdd(event, column)} className="mt-2">
                  <input
                    value={quickTitles[column]}
                    onChange={(event) =>
                      setQuickTitles((current) => ({ ...current, [column]: event.target.value }))
                    }
                    disabled={!defaultProjectId || quickSaving[column]}
                    placeholder={defaultProjectId ? '+ Add task, press Enter…' : 'Create a project first'}
                    aria-label={`Quick add task to ${taskStatusMeta[column].label}`}
                    className="h-8 w-full rounded-lg border border-transparent bg-surface/80 px-2.5 text-[11.5px] text-ink placeholder:text-muted/75 transition-colors hover:border-line focus:border-accent focus:bg-surface focus:outline-none disabled:opacity-50"
                  />
                </form>
              </section>
            )
          })}
        </div>
        </>
      ) : (
        <Card className="mt-5">
          {visible.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title={filtering ? 'No tasks match those filters' : 'Nothing in this view'}
              description={
                filtering
                  ? 'Try a shorter search or clear one of the filters.'
                  : 'Pick another project, or add the first task.'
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
                ) : (
                  <button
                    type="button"
                    onClick={() => newTask()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-[12.5px] font-medium text-white hover:bg-accent-hover dark:text-canvas"
                  >
                    <Plus className="size-3.5" strokeWidth={2.3} aria-hidden="true" />
                    Add task
                  </button>
                )
              }
            />
          ) : (
            <div className="divide-y divide-line/70">
              {projectOptions.map((project) => {
                const projectTasks = visible.filter((task) => task.projectId === project.id)
                if (projectTasks.length === 0) return null
                const color = getProjectColor(project.color)

                return (
                  <section key={project.id} className="px-3 py-2">
                    <div className="flex items-center gap-2 px-2 py-1.5">
                      <span
                        className={cn('size-1.5 rounded-full', color.dot)}
                        style={color.dotStyle}
                        aria-hidden="true"
                      />
                      <h2 className="text-[11.5px] font-semibold text-ink-soft">{project.name}</h2>
                      <span className="text-[10.5px] text-muted">{projectTasks.length}</span>
                    </div>
                    <ul>
                      {projectTasks.map((task) => {
                        const priority = taskPriorityMeta[task.priority]
                        const steps = subtaskProgress(task)

                        return (
                          <li key={task.id} className="flex items-center gap-2 rounded-xl px-2 py-1.5 transition-colors hover:bg-soft/60">
                              <button
                                type="button"
                                onClick={() => handleEdit(task.id)}
                                className="flex min-w-0 flex-1 items-center gap-2.5 py-0.5 text-left"
                              >
                                {task.code ? (
                                  <span className="hidden shrink-0 font-mono text-[10.5px] text-muted sm:inline">
                                    {task.code}
                                  </span>
                                ) : null}
                                <span
                                  className={cn(
                                    'min-w-0 flex-1 truncate text-[12.5px] font-medium',
                                    task.status === 'done' ? 'text-muted line-through' : 'text-ink',
                                  )}
                                >
                                  {task.title}
                                </span>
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
                                    {steps.done}/{steps.total} steps
                                  </span>
                                ) : null}
                                {task.assigneeEmail ? (
                                  <span
                                    title={`Assigned to ${getMemberDisplayName(task.assigneeEmail, project.team)}`}
                                    className="hidden size-5 shrink-0 place-items-center rounded-full bg-accent-soft text-[9px] font-semibold text-accent-ink sm:grid"
                                  >
                                    {getMemberInitials(task.assigneeEmail, project.team)}
                                  </span>
                                ) : null}
                                <span
                                  className={cn(
                                    'hidden w-24 shrink-0 text-right text-[10.5px] text-muted sm:inline',
                                    isOverdue(task.dueDate, today) &&
                                      task.status !== 'done' &&
                                      'font-medium text-danger',
                                  )}
                                >
                                  {task.status === 'done'
                                    ? 'Done'
                                    : formatDueDate(task.dueDate) ?? 'No date'}
                                </span>
                                <Badge tone={priority.tone}>{priority.label}</Badge>
                                {task.milestoneId &&
                                isOwnedProject(project, user?.uid) &&
                                ownedMilestoneIds.has(task.milestoneId) ? (
                                  <Badge tone="info">Learning</Badge>
                                ) : null}
                                <Badge tone={taskStatusMeta[task.status].tone}>
                                  {taskStatusMeta[task.status].label}
                                </Badge>
                              </button>

                            <ActionMenu
                              label={`Actions for ${task.title}`}
                              triggerClassName="size-8 sm:size-7 shrink-0"
                              actions={[
                                { label: 'Edit task', onSelect: () => handleEdit(task.id) },
                                {
                                  label:
                                    runningTimer?.taskId === task.id ? 'Stop timer' : 'Start timer',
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
                      })}
                    </ul>
                  </section>
                )
              })}
            </div>
          )}
        </Card>
      )}

      {showMoneyCard ? (
        <Card className="mt-4">
          <CardHeader
            title="Money"
            description={
              projectFilter === 'all'
                ? 'Spending linked to your projects.'
                : `Spending linked to ${projectById.get(projectFilter)?.name ?? 'this project'}.`
            }
            action={
              <div className="text-right">
                <p className="text-[16px] font-semibold leading-none tracking-[-0.03em] tabular-nums">
                  {formatMoney(linkedSpend)}
                </p>
                <p className="mt-1 text-[10px] text-muted">spent</p>
              </div>
            }
          />

          {moneyEntries.length === 0 ? (
            <p className="px-5 pb-5 pt-3 text-[12px] leading-relaxed text-muted">
              No entries are linked yet — add one from Money and pick this project.
            </p>
          ) : (
            <ul className="px-3 pb-3 pt-2">
              {moneyEntries.slice(0, 6).map((entry) => (
                <li key={entry.id} className="flex items-center gap-3 rounded-xl px-2 py-2">
                  <span className="w-12 shrink-0 text-[10.5px] tabular-nums text-muted">
                    {formatShortDate(entry.date)}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[12px] text-ink">
                    {entry.note || entryLabel(entry.kind, entry.category)}
                    {projectFilter === 'all' && entry.projectId ? (
                      <span className="ml-1.5 text-[10.5px] text-muted">
                        {projectById.get(entry.projectId)?.name ?? ''}
                      </span>
                    ) : null}
                  </span>
                  <span
                    className={cn(
                      'shrink-0 text-[12px] font-medium tabular-nums',
                      entry.direction === 'in' ? 'text-success' : 'text-ink',
                    )}
                  >
                    {formatSignedMoney(entry.amount, entry.direction)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : null}

      {view === 'board' ? (
        <p className="mt-4 text-center text-[11px] text-muted">
          {isTouchDevice
            ? 'Use the card menu (⋯) to move, edit, or delete any task.'
            : 'Drag a card between columns — or use its menu (⋯), which works on touch and keyboard.'}
        </p>
      ) : null}

      {selectedProject && teamOpen ? (
        <ProjectTeamDialog project={selectedProject} onClose={() => setTeamOpen(false)} />
      ) : null}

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
