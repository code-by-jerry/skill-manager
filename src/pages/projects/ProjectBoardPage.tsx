import { LayoutGrid, List, Plus, SearchX } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { TaskCard } from '../../components/projects/TaskCard'
import { Badge } from '../../components/ui/badge'
import { Card, CardHeader } from '../../components/ui/card'
import { EmptyState } from '../../components/ui/empty-state'
import { FilterSelect } from '../../components/ui/filter-select'
import type { TaskStatus } from '../../data/projects/types'
import { cn } from '../../lib/cn'
import { formatDueDate, formatShortDate } from '../../lib/format'
import { totalsFor } from '../../lib/money/aggregate'
import { formatMoney, formatSignedMoney } from '../../lib/money/format'
import { entryLabel } from '../../lib/money/meta'
import {
  isOverdue,
  projectColorStyles,
  subtaskProgress,
  taskColumns,
  taskPriorityMeta,
  taskStatusMeta,
} from '../../lib/projects/meta'
import { useComposer } from '../../store/composer-context'
import { useProjects } from '../../store/projects-context'
import { useStudy } from '../../store/study-context'

const columnTone: Record<TaskStatus, string> = {
  todo: 'bg-muted',
  doing: 'bg-warning',
  blocked: 'bg-danger',
  done: 'bg-success',
}

export function ProjectBoardPage() {
  const { status, projects, tasks, entries, reload, moveTask, deleteTask, openComposer } =
    useProjects()
  const { status: studyStatus, milestones } = useStudy()
  const { notify } = useComposer()
  const [params, setParams] = useSearchParams()
  const [view, setView] = useState<'board' | 'list'>('board')
  const [dragging, setDragging] = useState<string | null>(null)
  const [overColumn, setOverColumn] = useState<TaskStatus | null>(null)

  const projectFilter = params.get('project') ?? 'all'
  const projectById = useMemo(
    () => new Map(projects.map((project) => [project.id, project])),
    [projects],
  )

  const visible = useMemo(
    () => (projectFilter === 'all' ? tasks : tasks.filter((task) => task.projectId === projectFilter)),
    [tasks, projectFilter],
  )

  const moneyEntries = useMemo(() => {
    const ids = new Set(
      projectFilter === 'all' ? projects.map((project) => project.id) : [projectFilter],
    )
    return entries
      .filter((entry) => entry.projectId && ids.has(entry.projectId))
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
  }, [entries, projectFilter, projects])

  const linkedSpend = useMemo(() => totalsFor(moneyEntries).expense, [moneyEntries])

  // "Create task from milestone" arrives as a query param and opens a prefilled task.
  const pendingMilestoneId = params.get('newTask')

  useEffect(() => {
    if (!pendingMilestoneId || status !== 'ready' || studyStatus === 'loading') return

    const milestone = milestones.find((entry) => entry.id === pendingMilestoneId)
    const projectId = projectFilter !== 'all' ? projectFilter : projects[0]?.id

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
    projects,
    openComposer,
    setParams,
  ])

  const handleEdit = (taskId: string) => openComposer({ taskId })

  if (status === 'error' && projects.length === 0) {
    return (
      <Card className="mx-auto mt-8 max-w-md p-8 text-center sm:mt-16">
        <h2 className="text-[16px] font-semibold">The board didn&apos;t load</h2>
        <p className="mt-1.5 text-[12.5px] text-muted">Try once more — nothing is lost.</p>
        <button
          type="button"
          onClick={reload}
          className="mt-5 inline-flex h-9 items-center rounded-xl bg-accent px-4 text-[13px] font-medium text-white hover:bg-accent-hover dark:text-[#15132e]"
        >
          Try again
        </button>
      </Card>
    )
  }

  const newTask = (column?: TaskStatus) =>
    openComposer({
      projectId: projectFilter === 'all' ? projects[0]?.id : projectFilter,
      status: column ?? 'todo',
    })

  return (
    <div className="animate-rise">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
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
          <FilterSelect
            label="Project"
            value={projectFilter}
            onChange={(value) =>
              setParams(value === 'all' ? {} : { project: value }, { replace: true })
            }
            options={[
              { value: 'all', label: 'All projects' },
              ...projects.map((project) => ({ value: project.id, label: project.name })),
            ]}
          />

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
            onClick={() => newTask()}
            className="inline-flex h-[38px] items-center gap-2 rounded-xl bg-accent px-3.5 text-[12.5px] font-semibold text-white shadow-card transition-colors duration-200 hover:bg-accent-hover dark:text-[#15132e]"
          >
            <Plus className="size-4" strokeWidth={2.3} aria-hidden="true" />
            Add task
            <kbd className="ml-0.5 hidden rounded border border-white/25 px-1 text-[10px] font-medium text-white/80 sm:inline dark:border-[#15132e]/25 dark:text-[#15132e]/70">
              N
            </kbd>
          </button>
        </div>
      </header>

      {view === 'board' ? (
        <div className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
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
                  event.preventDefault()
                  setOverColumn(column)
                }}
                onDragLeave={() => setOverColumn((current) => (current === column ? null : current))}
                onDrop={(event) => {
                  event.preventDefault()
                  const taskId = event.dataTransfer.getData('text/plain') || dragging
                  if (taskId) moveTask(taskId, column)
                  setDragging(null)
                  setOverColumn(null)
                }}
                aria-label={`${taskStatusMeta[column].label} column`}
                className={cn(
                  'flex flex-col rounded-card border p-2.5 transition-colors duration-200',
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
                    className="ml-auto grid size-6 place-items-center rounded-lg text-muted transition-colors hover:bg-surface hover:text-ink"
                  >
                    <Plus className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
                  </button>
                </header>

                <div className="flex flex-1 flex-col gap-2">
                  {columnTasks.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      project={projectById.get(task.projectId)}
                      onEdit={(item) => handleEdit(item.id)}
                      onToggleDone={(item) => moveTask(item.id, item.status === 'done' ? 'todo' : 'done')}
                      onMove={moveTask}
                      onDelete={(id) => {
                        deleteTask(id)
                        notify('Task deleted.')
                      }}
                      onDragStart={() => setDragging(task.id)}
                      onDragEnd={() => {
                        setDragging(null)
                        setOverColumn(null)
                      }}
                      dragging={dragging === task.id}
                    />
                  ))}

                  {columnTasks.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-line px-2 py-6 text-center text-[10.5px] text-muted">
                      Drop a task here
                    </p>
                  ) : null}
                </div>
              </section>
            )
          })}
        </div>
      ) : (
        <Card className="mt-6">
          {visible.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title="Nothing in this view"
              description="Pick another project, or add the first task."
              action={
                <button
                  type="button"
                  onClick={() => newTask()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-[12.5px] font-medium text-white hover:bg-accent-hover dark:text-[#15132e]"
                >
                  <Plus className="size-3.5" strokeWidth={2.3} aria-hidden="true" />
                  Add task
                </button>
              }
            />
          ) : (
            <div className="divide-y divide-line/70">
              {projects.map((project) => {
                const projectTasks = visible.filter((task) => task.projectId === project.id)
                if (projectTasks.length === 0) return null
                const color = projectColorStyles[project.color]

                return (
                  <section key={project.id} className="px-3 py-2">
                    <div className="flex items-center gap-2 px-2 py-1.5">
                      <span className={cn('size-1.5 rounded-full', color.dot)} aria-hidden="true" />
                      <h2 className="text-[11.5px] font-semibold text-ink-soft">{project.name}</h2>
                      <span className="text-[10.5px] text-muted">{projectTasks.length}</span>
                    </div>
                    <ul>
                      {projectTasks.map((task) => {
                        const priority = taskPriorityMeta[task.priority]
                        const steps = subtaskProgress(task)

                        return (
                          <li key={task.id}>
                            <button
                              type="button"
                              onClick={() => handleEdit(task.id)}
                              className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-soft/60"
                            >
                              <span
                                className={cn(
                                  'min-w-0 flex-1 truncate text-[12.5px] font-medium',
                                  task.status === 'done' ? 'text-muted line-through' : 'text-ink',
                                )}
                              >
                                {task.title}
                              </span>
                              {steps ? (
                                <span className="hidden shrink-0 text-[10.5px] tabular-nums text-muted sm:inline">
                                  {steps.done}/{steps.total} steps
                                </span>
                              ) : null}
                              <span
                                className={cn(
                                  'hidden w-24 shrink-0 text-right text-[10.5px] text-muted sm:inline',
                                  isOverdue(task.dueDate) && task.status !== 'done' && 'font-medium text-danger',
                                )}
                              >
                                {task.status === 'done' ? 'Done' : formatDueDate(task.dueDate) ?? 'No date'}
                              </span>
                              <Badge tone={priority.tone}>{priority.label}</Badge>
                              {task.milestoneId ? <Badge tone="info">Learning</Badge> : null}
                              <Badge tone={taskStatusMeta[task.status].tone}>
                                {taskStatusMeta[task.status].label}
                              </Badge>
                            </button>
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

      {view === 'board' ? (
        <p className="mt-4 text-center text-[11px] text-muted">
          Drag a card between columns — or open its menu, which works from the keyboard too.
        </p>
      ) : null}
    </div>
  )
}
