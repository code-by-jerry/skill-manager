import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  GripVertical,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import { useEffect, useMemo, useState, type DragEvent } from 'react'
import { ActionMenu } from '../../components/ui/action-menu'
import { Badge } from '../../components/ui/badge'
import { Card, CardHeader } from '../../components/ui/card'
import { EmptyState } from '../../components/ui/empty-state'
import { ProgressBar } from '../../components/ui/progress'
import { Skeleton } from '../../components/ui/skeleton'
import { projectsApi } from '../../data/projects/repository'
import type { PlannerItem, ProjectTask } from '../../data/projects/types'
import { cn } from '../../lib/cn'
import { addDays, parseISODate, toISODate } from '../../lib/date'
import { formatDueDate, formatDuration, formatLongDate, formatHours } from '../../lib/format'
import {
  getProjectColor,
  isOverdue,
  taskPriorityMeta,
} from '../../lib/projects/meta'
import { normalizeEmail } from '../../lib/projects/shared'
import {
  DEFAULT_DAILY_CAPACITY_HOURS,
  summarizePlannerCapacity,
} from '../../lib/projects/time-utils'
import { useAuth } from '../../store/auth-context'
import { useClock } from '../../store/clock-context'
import { useProjects } from '../../store/projects-context'
import { useToast } from '../../store/toast-context'

type PickerTab = 'mine' | 'today' | 'overdue' | 'open'

export function PlannerPage() {
  const { user } = useAuth()
  const { today } = useClock()
  const {
    status: projectsStatus,
    projects,
    tasks,
    runningTimer,
    reload,
    moveTask,
    startTaskTimer,
    openComposer,
  } = useProjects()
  const { notify } = useToast()

  const myEmail = user?.email ? normalizeEmail(user.email) : ''
  const [selectedDate, setSelectedDate] = useState(() => today)
  const [planItems, setPlanItems] = useState<PlannerItem[]>([])
  const [planLoaded, setPlanLoaded] = useState(false)
  const [planError, setPlanError] = useState(false)

  const [capacityHours, setCapacityHours] = useState(DEFAULT_DAILY_CAPACITY_HOURS)
  const [capacityInput, setCapacityInput] = useState(String(DEFAULT_DAILY_CAPACITY_HOURS))
  const [pickerTab, setPickerTab] = useState<PickerTab>('mine')
  const [pickerQuery, setPickerQuery] = useState('')
  const [movingTomorrow, setMovingTomorrow] = useState(false)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [isTouchDevice] = useState(
    () => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches),
  )

  useEffect(() => {
    const unsubscribePlan = projectsApi.planner.subscribeDay(
      selectedDate,
      (items) => {
        setPlanItems(items)
        setPlanLoaded(true)
        setPlanError(false)
      },
      () => {
        setPlanError(true)
        setPlanLoaded(true)
      },
    )
    return () => {
      unsubscribePlan()
    }
  }, [selectedDate])

  useEffect(() => {
    const unsubscribeSettings = projectsApi.planner.subscribeSettings(
      (settings) => {
        setCapacityHours(settings.dailyCapacityHours)
        setCapacityInput(String(settings.dailyCapacityHours))
      },
      () => {},
    )
    return () => {
      unsubscribeSettings()
    }
  }, [])

  const projectById = useMemo(
    () => new Map(projects.map((project) => [project.id, project])),
    [projects],
  )
  const taskById = useMemo(() => new Map(tasks.map((task) => [task.id, task])), [tasks])

  const plannedEntries = useMemo(() => {
    return planItems
      .map((item) => ({ item, task: taskById.get(item.taskId) }))
      .filter((entry): entry is { item: PlannerItem; task: ProjectTask } => Boolean(entry.task))
  }, [planItems, taskById])

  const plannedIdSet = useMemo(
    () => new Set(plannedEntries.map((entry) => entry.task.id)),
    [plannedEntries],
  )

  const unfinishedEntries = useMemo(
    () => plannedEntries.filter((entry) => entry.task.status !== 'done'),
    [plannedEntries],
  )

  const capacity = useMemo(
    () =>
      summarizePlannerCapacity(
        plannedEntries.map((entry) => entry.task),
        capacityHours,
      ),
    [plannedEntries, capacityHours],
  )

  const pickerTasks = useMemo(() => {
    const needle = pickerQuery.trim().toLowerCase()
    return tasks
      .filter((task) => {
        const project = projectById.get(task.projectId)
        if (project?.archived) return false
        if (task.status === 'done') return false
        if (plannedIdSet.has(task.id)) return false

        if (pickerTab === 'mine') {
          if (!myEmail || !task.assigneeEmail || normalizeEmail(task.assigneeEmail) !== myEmail) {
            return false
          }
        } else if (pickerTab === 'today') {
          if (task.dueDate !== selectedDate) return false
        } else if (pickerTab === 'overdue') {
          if (!isOverdue(task.dueDate, today)) return false
        }

        if (needle) {
          const hay = `${task.code} ${task.title} ${(task.tags ?? []).join(' ')}`.toLowerCase()
          if (!hay.includes(needle)) return false
        }
        return true
      })
      .sort((a, b) => {
        const aDue = a.dueDate ?? '9999-12-31'
        const bDue = b.dueDate ?? '9999-12-31'
        return aDue.localeCompare(bDue) || b.createdAt.localeCompare(a.createdAt)
      })
  }, [tasks, projectById, plannedIdSet, pickerTab, myEmail, selectedDate, today, pickerQuery])

  const persistItems = (nextItems: PlannerItem[]) => {
    const previous = planItems
    setPlanItems(nextItems)
    void projectsApi.planner.saveDay(selectedDate, nextItems).catch(() => {
      setPlanItems(previous)
      notify('Could not update day plan. Changes reverted.', 'error')
    })
  }

  const addTaskToPlan = (task: ProjectTask) => {
    if (plannedIdSet.has(task.id)) return
    persistItems([...planItems, { projectId: task.projectId, taskId: task.id }])
  }

  const removeTaskFromPlan = (taskId: string) => {
    persistItems(planItems.filter((item) => item.taskId !== taskId))
  }

  const movePlannedItem = (taskId: string, direction: 'up' | 'down') => {
    const idx = planItems.findIndex((item) => item.taskId === taskId)
    if (idx < 0) return
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1
    if (targetIdx < 0 || targetIdx >= planItems.length) return
    const next = [...planItems]
    const [removed] = next.splice(idx, 1)
    next.splice(targetIdx, 0, removed)
    persistItems(next)
  }

  const reorderByDrop = (draggedTaskId: string, targetTaskId: string) => {
    if (draggedTaskId === targetTaskId) return
    const fromIdx = planItems.findIndex((item) => item.taskId === draggedTaskId)
    const toIdx = planItems.findIndex((item) => item.taskId === targetTaskId)
    if (fromIdx < 0 || toIdx < 0) return
    const next = [...planItems]
    const [removed] = next.splice(fromIdx, 1)
    next.splice(toIdx, 0, removed)
    persistItems(next)
  }

  const handleMoveUnfinishedTomorrow = async () => {
    if (movingTomorrow || unfinishedEntries.length === 0) return
    const tomorrowStr = toISODate(addDays(parseISODate(selectedDate), 1))
    const itemsToMove = unfinishedEntries.map((entry) => entry.item)
    const remainingDone = planItems.filter((item) => {
      const t = taskById.get(item.taskId)
      return t?.status === 'done'
    })

    setMovingTomorrow(true)
    try {
      await projectsApi.planner.moveUnfinishedToTomorrow(
        selectedDate,
        tomorrowStr,
        itemsToMove,
        remainingDone,
      )
      notify(
        `Moved ${itemsToMove.length} unfinished ${itemsToMove.length === 1 ? 'task' : 'tasks'} to tomorrow.`,
      )
    } catch {
      notify('Could not move unfinished tasks to tomorrow.', 'error')
    } finally {
      setMovingTomorrow(false)
    }
  }

  const parsedCapacity = Number(capacityInput)
  const capacityValid =
    Number.isFinite(parsedCapacity) && parsedCapacity >= 1 && parsedCapacity <= 24
  const capacityDirty = capacityValid && parsedCapacity !== capacityHours

  const handleSaveCapacity = async () => {
    if (!capacityDirty) return
    const next = Math.round(parsedCapacity * 10) / 10
    setCapacityHours(next)
    try {
      await projectsApi.planner.saveSettings({ dailyCapacityHours: next })
      notify(`Daily planner capacity set to ${next}h.`)
    } catch {
      notify('Could not save daily capacity setting.', 'error')
    }
  }

  if (projectsStatus === 'loading' || !planLoaded) {
    return (
      <div className="animate-fade">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="mt-3 h-8 w-44" />
        <Skeleton className="mt-6 h-28 rounded-card" />
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-64 rounded-card" />
          <Skeleton className="h-64 rounded-card" />
        </div>
      </div>
    )
  }

  if (planError || (projectsStatus === 'error' && projects.length === 0)) {
    return (
      <Card className="mx-auto mt-8 max-w-md p-8 text-center sm:mt-16">
        <h2 className="text-[16px] font-semibold">Planner didn&apos;t load</h2>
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

  return (
    <div className="animate-rise">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
            Projects
          </p>
          <h1 className="mt-2 text-[28px] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[32px]">
            Planner
          </h1>
          <p className="mt-2 text-[13px] text-ink-soft">
            {formatLongDate(parseISODate(selectedDate))} · {plannedEntries.length}{' '}
            {plannedEntries.length === 1 ? 'task' : 'tasks'} planned
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-line bg-surface p-1">
            <button
              type="button"
              onClick={() => setSelectedDate((cur) => toISODate(addDays(parseISODate(cur), -1)))}
              aria-label="Previous day"
              className="grid size-7 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-soft hover:text-ink"
            >
              <ChevronLeft className="size-4" strokeWidth={2} aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={selectedDate === today}
              onClick={() => setSelectedDate(today)}
              className="h-7 rounded-lg px-2.5 text-[11.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink disabled:opacity-50"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate((cur) => toISODate(addDays(parseISODate(cur), 1)))}
              aria-label="Next day"
              className="grid size-7 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-soft hover:text-ink"
            >
              <ChevronRight className="size-4" strokeWidth={2} aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            disabled={unfinishedEntries.length === 0 || movingTomorrow}
            onClick={() => void handleMoveUnfinishedTomorrow()}
            className="inline-flex h-[38px] items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ArrowRight className="size-3.5" strokeWidth={2} aria-hidden="true" />
            {movingTomorrow ? 'Moving…' : 'Move unfinished to tomorrow'}
          </button>
        </div>
      </header>

      <Card className="mt-6 p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0 w-full sm:min-w-[200px] sm:flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[12px] font-semibold text-ink">
                {formatDuration(capacity.plannedMinutes)} planned
              </span>
              <span className="text-[12px] text-muted">
                of {formatHours(capacity.capacityMinutes)} daily capacity
              </span>
              <Badge
                tone={
                  capacity.status === 'over'
                    ? 'danger'
                    : capacity.status === 'near'
                      ? 'warning'
                      : 'success'
                }
              >
                {capacity.status === 'over'
                  ? 'Over capacity'
                  : capacity.status === 'near'
                    ? 'Near limit'
                    : 'On track'}
              </Badge>
            </div>
            <div className="mt-2.5">
              <ProgressBar
                value={capacity.percent}
                size="md"
                tone={
                  capacity.status === 'over'
                    ? 'danger'
                    : capacity.status === 'near'
                      ? 'warning'
                      : 'accent'
                }
                label="Daily planner capacity"
              />
            </div>
            {capacity.unestimatedCount > 0 ? (
              <p className="mt-1.5 text-[11px] text-muted">
                {capacity.unestimatedCount}{' '}
                {capacity.unestimatedCount === 1 ? 'task has' : 'tasks have'} no estimate yet.
              </p>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5">
            <label htmlFor="planner-capacity" className="text-[11.5px] font-medium text-ink-soft">
              Capacity (h)
            </label>
            <input
              id="planner-capacity"
              type="number"
              min={1}
              max={24}
              step={0.5}
              value={capacityInput}
              onChange={(event) => setCapacityInput(event.target.value)}
              className="h-8 w-16 rounded-lg border border-line bg-canvas/60 px-2 text-right text-[12px] tabular-nums text-ink focus:border-accent focus:bg-surface"
            />
            {capacityDirty ? (
              <button
                type="button"
                onClick={() => void handleSaveCapacity()}
                className="inline-flex h-8 items-center rounded-lg bg-accent px-2.5 text-[11px] font-semibold text-white hover:bg-accent-hover dark:text-canvas"
              >
                Save
              </button>
            ) : null}
          </div>
        </div>
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader
            title="Today's plan"
            description={
              isTouchDevice
                ? 'Use task menus (⋯) to reorder, start a timer, or remove.'
                : 'Drag rows to prioritize, or use the row menu (⋯).'
            }
          />

          {plannedEntries.length === 0 ? (
            <EmptyState
              icon={CalendarCheck2}
              title="Nothing planned for this day"
              description="Pick tasks from the list on the right to build your plan."
            />
          ) : (
            <ul className="divide-y divide-line/60 px-3 pb-3 pt-1">
              {plannedEntries.map(({ task }, index) => {
                const project = projectById.get(task.projectId)
                const color = project ? getProjectColor(project.color) : null
                const priority = taskPriorityMeta[task.priority]

                const handleDrop = (event: DragEvent<HTMLLIElement>) => {
                  if (isTouchDevice) return
                  event.preventDefault()
                  const fromId = event.dataTransfer.getData('text/plain') || draggingId
                  if (fromId) reorderByDrop(fromId, task.id)
                  setDraggingId(null)
                }

                return (
                  <li
                    key={task.id}
                    draggable={!isTouchDevice}
                    onDragStart={(event) => {
                      if (isTouchDevice) return
                      event.dataTransfer.setData('text/plain', task.id)
                      event.dataTransfer.effectAllowed = 'move'
                      setDraggingId(task.id)
                    }}
                    onDragOver={(event) => {
                      if (!isTouchDevice) event.preventDefault()
                    }}
                    onDrop={handleDrop}
                    onDragEnd={() => setDraggingId(null)}
                    className={cn(
                      'flex items-center gap-2 rounded-xl px-2 py-2.5 transition-colors hover:bg-soft/50',
                      draggingId === task.id && 'opacity-40',
                    )}
                  >
                    {!isTouchDevice ? (
                      <GripVertical
                        className="size-3.5 shrink-0 cursor-grab text-muted/60"
                        aria-hidden="true"
                      />
                    ) : null}

                    <button
                      type="button"
                      onClick={() => moveTask(task.id, task.status === 'done' ? 'todo' : 'done')}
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
                      className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5 text-left"
                    >
                      {color ? (
                        <span
                          className={cn('size-1.5 shrink-0 rounded-full', color.dot)}
                          style={color.dotStyle}
                          aria-hidden="true"
                        />
                      ) : null}
                      {task.code ? (
                        <span className="shrink-0 font-mono text-[10.5px] text-muted">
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
                      {task.estimateMinutes ? (
                        <span className="shrink-0 text-[10.5px] tabular-nums text-muted">
                          {formatDuration(task.estimateMinutes)}
                        </span>
                      ) : null}
                      <Badge tone={priority.tone}>{priority.label}</Badge>
                    </button>

                    <ActionMenu
                      label={`Actions for ${task.title}`}
                      triggerClassName="size-8 sm:size-7 shrink-0"
                      actions={[
                        {
                          label: runningTimer?.taskId === task.id ? 'Stop timer' : 'Start timer',
                          onSelect: () => void startTaskTimer(task),
                        },
                        ...(index > 0
                          ? [
                              {
                                label: 'Move up',
                                icon: ArrowUp,
                                onSelect: () => movePlannedItem(task.id, 'up'),
                              },
                            ]
                          : []),
                        ...(index < plannedEntries.length - 1
                          ? [
                              {
                                label: 'Move down',
                                icon: ArrowDown,
                                onSelect: () => movePlannedItem(task.id, 'down'),
                              },
                            ]
                          : []),
                        {
                          label: 'Edit task',
                          onSelect: () => openComposer({ taskId: task.id }),
                        },
                        {
                          label: 'Remove from plan',
                          icon: Trash2,
                          tone: 'danger',
                          onSelect: () => removeTaskFromPlan(task.id),
                        },
                      ]}
                    />
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader title="Pick tasks" description="Add tasks from across your projects." />
          <div className="px-4 pb-4 pt-2">
            <div className="grid grid-cols-4 gap-1 rounded-xl border border-line bg-canvas/50 p-1" role="tablist" aria-label="Task groups">
              {([
                { id: 'mine' as const, label: 'Mine' },
                { id: 'today' as const, label: 'Due today' },
                { id: 'overdue' as const, label: 'Overdue' },
                { id: 'open' as const, label: 'All open' },
              ]).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  role="tab"
                  aria-selected={pickerTab === option.id}
                  onClick={() => setPickerTab(option.id)}
                  className={cn(
                    'h-7 rounded-lg px-1.5 text-[11px] font-medium transition-colors',
                    pickerTab === option.id
                      ? 'bg-surface text-ink shadow-card'
                      : 'text-muted hover:text-ink',
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <div className="relative mt-2.5">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted"
                strokeWidth={2}
                aria-hidden="true"
              />
              <input
                type="search"
                value={pickerQuery}
                onChange={(event) => setPickerQuery(event.target.value)}
                placeholder="Search open tasks…"
                aria-label="Search open tasks"
                className="h-8 w-full rounded-xl border border-line bg-canvas/60 pl-8 pr-3 text-[12px] text-ink placeholder:text-muted/70 focus:border-accent focus:bg-surface"
              />
            </div>

            {pickerTasks.length === 0 ? (
              <p className="py-6 text-center text-[12px] text-muted">
                No remaining tasks in this group.
              </p>
            ) : (
              <ul className="mt-3 max-h-[380px] space-y-1.5 overflow-y-auto pr-0.5">
                {pickerTasks.map((task) => {
                  const project = projectById.get(task.projectId)
                  const color = project ? getProjectColor(project.color) : null
                  return (
                    <li
                      key={task.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-line/70 bg-canvas/40 px-2.5 py-2"
                    >
                      <button
                        type="button"
                        onClick={() => openComposer({ taskId: task.id })}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate text-[12px] font-medium text-ink">
                          {task.code ? (
                            <span className="mr-1.5 font-mono text-[10.5px] text-muted">
                              {task.code}
                            </span>
                          ) : null}
                          {task.title}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-muted">
                          {color ? (
                            <span
                              className={cn('size-1.5 shrink-0 rounded-full', color.dot)}
                              style={color.dotStyle}
                              aria-hidden="true"
                            />
                          ) : null}
                          <span className="truncate">{project?.name ?? 'Project'}</span>
                          {task.estimateMinutes ? (
                            <span>· {formatDuration(task.estimateMinutes)}</span>
                          ) : null}
                          {task.dueDate ? (
                            <span
                              className={cn(
                                isOverdue(task.dueDate, today) && 'font-medium text-danger',
                              )}
                            >
                              · {formatDueDate(task.dueDate)}
                            </span>
                          ) : null}
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => addTaskToPlan(task)}
                        aria-label={`Add ${task.title} to plan`}
                        className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-line bg-surface px-2 text-[11px] font-medium text-ink-soft transition-colors hover:border-accent/40 hover:bg-accent-soft hover:text-accent-ink"
                      >
                        <Plus className="size-3" strokeWidth={2.3} aria-hidden="true" />
                        Add
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}
