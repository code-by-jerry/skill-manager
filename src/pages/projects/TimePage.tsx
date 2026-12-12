import { ChevronLeft, ChevronRight, Clock, PencilLine, Plus, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { TimeEntryDialog } from '../../components/projects/TimeEntryDialog'
import { Badge } from '../../components/ui/badge'
import { Card, CardHeader } from '../../components/ui/card'
import { ConfirmDialog } from '../../components/ui/confirm-dialog'
import { EmptyState } from '../../components/ui/empty-state'
import { FilterSelect } from '../../components/ui/filter-select'
import { Skeleton } from '../../components/ui/skeleton'
import { isPermissionDeniedError, projectsApi } from '../../data/projects/repository'
import type { ProjectTimeEntry } from '../../data/projects/types'
import { cn } from '../../lib/cn'
import { parseISODate } from '../../lib/date'
import { formatDuration, formatShortDate } from '../../lib/format'
import { getProjectColor } from '../../lib/projects/meta'
import { isProjectManager, normalizeEmail } from '../../lib/projects/shared'
import { getMemberDisplayName } from '../../lib/projects/task-utils'
import {
  buildWeeklyTimesheet,
  getWeekDatesMonToSun,
  shiftWeekAnchor,
} from '../../lib/projects/time-utils'
import { useAuth } from '../../store/auth-context'
import { useClock } from '../../store/clock-context'
import { useProjects } from '../../store/projects-context'
import { useToast } from '../../store/toast-context'

export function TimePage() {
  const { user } = useAuth()
  const { today } = useClock()
  const { status: projectsStatus, projects, tasks, reload, openComposer } = useProjects()
  const { notify } = useToast()

  const myEmail = user?.email ? normalizeEmail(user.email) : ''
  const [weekAnchor, setWeekAnchor] = useState(() => today)
  const [projectFilter, setProjectFilter] = useState('all')
  const [scope, setScope] = useState<'mine' | 'team'>('mine')

  const [entriesByProject, setEntriesByProject] = useState<Record<string, ProjectTimeEntry[]>>({})
  const [loadedMap, setLoadedMap] = useState<Record<string, boolean>>({})
  const [errorFlag, setErrorFlag] = useState(false)
  const [dialogState, setDialogState] = useState<{
    open: boolean
    editing: ProjectTimeEntry | null
  }>({ open: false, editing: null })
  const [confirmDelete, setConfirmDelete] = useState<ProjectTimeEntry | null>(null)

  const weekDates = useMemo(() => getWeekDatesMonToSun(weekAnchor), [weekAnchor])
  const weekStart = weekDates[0]
  const weekEnd = weekDates[6]

  const isManagerAnywhere = useMemo(
    () => projects.some((project) => isProjectManager(project, user?.email, user?.uid)),
    [projects, user?.email, user?.uid],
  )
  const effectiveScope: 'mine' | 'team' = isManagerAnywhere ? scope : 'mine'

  const projectById = useMemo(
    () => new Map(projects.map((project) => [project.id, project])),
    [projects],
  )
  const taskById = useMemo(() => new Map(tasks.map((task) => [task.id, task])), [tasks])

  const projectQueryPlan = useMemo(
    () =>
      projects.map((project) => ({
        id: project.id,
        useManagerQuery:
          effectiveScope === 'team' && isProjectManager(project, user?.email, user?.uid),
      })),
    [projects, effectiveScope, user?.email, user?.uid],
  )

  useEffect(() => {
    if (projectsStatus !== 'ready' || projectQueryPlan.length === 0) return

    const unsubscribers = projectQueryPlan.map(({ id, useManagerQuery }) =>
      projectsApi.timeEntries.subscribeForProjectWeek(
        id,
        weekStart,
        weekEnd,
        useManagerQuery,
        (loaded) => {
          setEntriesByProject((current) => ({ ...current, [id]: loaded }))
          setLoadedMap((current) => ({ ...current, [id]: true }))
          setErrorFlag(false)
        },
        (err) => {
          if (!isPermissionDeniedError(err)) {
            setErrorFlag(true)
          }
          setLoadedMap((current) => ({ ...current, [id]: true }))
        },
      ),
    )

    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe())
    }
  }, [projectsStatus, projectQueryPlan, weekStart, weekEnd])

  const allEntriesLoaded =
    projectsStatus === 'ready' &&
    projects.every((project) => Boolean(loadedMap[project.id]))

  const weekEntries = useMemo(() => {
    return projects
      .filter((project) => projectFilter === 'all' || project.id === projectFilter)
      .flatMap((project) => entriesByProject[project.id] ?? [])
      .filter((entry) => entry.date >= weekStart && entry.date <= weekEnd)
      .filter((entry) =>
        effectiveScope === 'mine' ? normalizeEmail(entry.userEmail) === myEmail : true,
      )
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
  }, [projects, projectFilter, entriesByProject, weekStart, weekEnd, effectiveScope, myEmail])

  const timesheet = useMemo(
    () => buildWeeklyTimesheet(weekEntries, tasks, weekDates),
    [weekEntries, tasks, weekDates],
  )

  const currentWeekMonday = getWeekDatesMonToSun(today)[0]
  const isCurrentWeek = weekStart === currentWeekMonday

  const handleDelete = async (entry: ProjectTimeEntry) => {
    try {
      await projectsApi.timeEntries.remove(entry.projectId, entry.id)
      notify('Time entry deleted.')
      setConfirmDelete(null)
    } catch (err) {
      notify(
        isPermissionDeniedError(err)
          ? 'Only managers or the entry author can delete this time entry.'
          : 'Could not delete time entry.',
        'error',
      )
    }
  }

  if (projectsStatus === 'loading' || (projects.length > 0 && !allEntriesLoaded && weekEntries.length === 0)) {
    return (
      <div className="animate-fade">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="mt-3 h-8 w-44" />
        <Skeleton className="mt-6 h-56 rounded-card" />
        <Skeleton className="mt-4 h-44 rounded-card" />
      </div>
    )
  }

  if ((projectsStatus === 'error' || errorFlag) && weekEntries.length === 0 && projects.length === 0) {
    return (
      <Card className="mx-auto mt-8 max-w-md p-8 text-center sm:mt-16">
        <h2 className="text-[16px] font-semibold">Timesheet didn&apos;t load</h2>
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
            Time
          </h1>
          <p className="mt-2 max-w-md text-[13px] leading-relaxed text-ink-soft">
            {formatShortDate(weekStart)} – {formatShortDate(weekEnd)} ·{' '}
            <span className="font-medium text-ink">
              {timesheet.grandTotalMinutes > 0 ? formatDuration(timesheet.grandTotalMinutes) : '0m'}
            </span>{' '}
            logged
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-line bg-surface p-1">
            <button
              type="button"
              onClick={() => setWeekAnchor((cur) => shiftWeekAnchor(cur, -1))}
              aria-label="Previous week"
              className="grid size-7 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-soft hover:text-ink"
            >
              <ChevronLeft className="size-4" strokeWidth={2} aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={isCurrentWeek}
              onClick={() => setWeekAnchor(today)}
              className="h-7 rounded-lg px-2.5 text-[11.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink disabled:opacity-50"
            >
              This week
            </button>
            <button
              type="button"
              onClick={() => setWeekAnchor((cur) => shiftWeekAnchor(cur, 1))}
              aria-label="Next week"
              className="grid size-7 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-soft hover:text-ink"
            >
              <ChevronRight className="size-4" strokeWidth={2} aria-hidden="true" />
            </button>
          </div>

          {isManagerAnywhere ? (
            <div className="inline-flex rounded-xl border border-line bg-surface p-1" role="group" aria-label="Time scope">
              {([
                { id: 'mine' as const, label: 'My time' },
                { id: 'team' as const, label: 'Team' },
              ]).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={effectiveScope === option.id}
                  onClick={() => setScope(option.id)}
                  className={cn(
                    'inline-flex h-7 items-center rounded-lg px-2.5 text-[11.5px] font-medium transition-colors',
                    effectiveScope === option.id
                      ? 'bg-accent-soft text-accent-ink'
                      : 'text-muted hover:text-ink',
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          ) : null}

          <FilterSelect
            label="Project"
            value={projectFilter}
            onChange={setProjectFilter}
            options={[
              { value: 'all', label: 'All projects' },
              ...projects.map((project) => ({ value: project.id, label: project.name })),
            ]}
          />

          <button
            type="button"
            disabled={tasks.length === 0}
            onClick={() => setDialogState({ open: true, editing: null })}
            className="inline-flex h-[38px] items-center gap-2 rounded-xl bg-accent px-3.5 text-[12.5px] font-semibold text-white shadow-card transition-colors duration-200 hover:bg-accent-hover disabled:opacity-40 dark:text-canvas"
          >
            <Plus className="size-4" strokeWidth={2.3} aria-hidden="true" />
            Log time
          </button>
        </div>
      </header>

      <Card className="mt-6">
        <CardHeader
          title="Weekly timesheet"
          description="Hours per task from Monday to Sunday."
        />

        {timesheet.rows.length === 0 ? (
          <EmptyState
            icon={Clock}
            title="No time logged this week"
            description="Start a timer from any task card or add a manual time entry."
            action={
              tasks.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setDialogState({ open: true, editing: null })}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-[12.5px] font-medium text-white hover:bg-accent-hover dark:text-canvas"
                >
                  <Plus className="size-3.5" strokeWidth={2.3} aria-hidden="true" />
                  Log time
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto px-4 pb-4 pt-2">
            <table className="w-full min-w-[680px] border-collapse text-[12px]">
              <thead>
                <tr className="border-b border-line text-[10.5px] font-semibold uppercase tracking-[0.06em] text-muted">
                  <th className="py-2 pr-3 text-left">Task</th>
                  {weekDates.map((dateStr) => {
                    const parsed = parseISODate(dateStr)
                    const dayLabel = parsed.toLocaleDateString('en-US', { weekday: 'short' })
                    const dayNum = parsed.getDate()
                    const isTodayCol = dateStr === today
                    return (
                      <th
                        key={dateStr}
                        className={cn(
                          'w-16 px-1.5 py-2 text-right tabular-nums',
                          isTodayCol && 'text-accent-ink',
                        )}
                      >
                        <span className="block">{dayLabel}</span>
                        <span className="text-[10px] font-normal opacity-80">{dayNum}</span>
                      </th>
                    )
                  })}
                  <th className="w-20 pl-3 py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {timesheet.rows.map((row) => {
                  const project = projectById.get(row.projectId)
                  const color = project ? getProjectColor(project.color) : null
                  return (
                    <tr key={row.taskId} className="hover:bg-soft/40">
                      <td className="py-2.5 pr-3">
                        <button
                          type="button"
                          onClick={() => openComposer({ taskId: row.taskId })}
                          className="flex min-w-0 items-center gap-2 text-left hover:text-accent-ink"
                        >
                          {color ? (
                            <span
                              className={cn('size-1.5 shrink-0 rounded-full', color.dot)}
                              style={color.dotStyle}
                              aria-hidden="true"
                            />
                          ) : null}
                          {row.taskCode ? (
                            <span className="shrink-0 font-mono text-[10.5px] text-muted">
                              {row.taskCode}
                            </span>
                          ) : null}
                          <span className="max-w-[240px] truncate font-medium text-ink">
                            {row.taskTitle}
                          </span>
                        </button>
                      </td>
                      {weekDates.map((dateStr) => {
                        const mins = row.byDay[dateStr] ?? 0
                        return (
                          <td
                            key={dateStr}
                            className={cn(
                              'px-1.5 py-2.5 text-right tabular-nums',
                              mins > 0 ? 'font-medium text-ink' : 'text-muted/50',
                            )}
                          >
                            {mins > 0 ? formatDuration(mins) : '—'}
                          </td>
                        )
                      })}
                      <td className="pl-3 py-2.5 text-right font-semibold tabular-nums text-ink">
                        {formatDuration(row.totalMinutes)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-line bg-canvas/50 font-semibold text-ink">
                  <td className="py-2.5 pr-3 text-[11.5px] uppercase tracking-[0.06em] text-muted">
                    Daily total
                  </td>
                  {weekDates.map((dateStr) => {
                    const mins = timesheet.dailyTotals[dateStr] ?? 0
                    return (
                      <td
                        key={dateStr}
                        className={cn(
                          'px-1.5 py-2.5 text-right tabular-nums',
                          mins > 0 ? 'text-ink' : 'text-muted/60',
                        )}
                      >
                        {mins > 0 ? formatDuration(mins) : '—'}
                      </td>
                    )
                  })}
                  <td className="pl-3 py-2.5 text-right tabular-nums text-accent-ink">
                    {formatDuration(timesheet.grandTotalMinutes)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Card>

      <Card className="mt-4">
        <CardHeader
          title="Time entries"
          description={
            effectiveScope === 'team'
              ? 'All logged sessions on projects you manage for this week.'
              : 'Your logged sessions for this week.'
          }
        />

        {weekEntries.length === 0 ? (
          <p className="px-5 pb-5 pt-3 text-[12px] text-muted">
            No entries recorded for this selection.
          </p>
        ) : (
          <ul className="divide-y divide-line/60 px-3 pb-3 pt-1">
            {weekEntries.map((entry) => {
              const project = projectById.get(entry.projectId)
              const task = taskById.get(entry.taskId)
              const canManage =
                isProjectManager(project, user?.email, user?.uid) ||
                normalizeEmail(entry.userEmail) === myEmail

              return (
                <li
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl px-2 py-2.5 hover:bg-soft/40"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
                      <span className="shrink-0 text-[11px] tabular-nums text-muted">
                        {formatShortDate(entry.date)}
                      </span>
                      {entry.taskCode ? (
                        <span className="shrink-0 font-mono text-[10.5px] text-muted">
                          {entry.taskCode}
                        </span>
                      ) : null}
                      <span className="truncate font-medium text-ink">
                        {task?.title || entry.taskCode || 'Task'}
                      </span>
                      <Badge tone="neutral">{entry.source === 'timer' ? 'Timer' : 'Manual'}</Badge>
                      {effectiveScope === 'team' ? (
                        <span className="text-[11px] text-muted">
                          {getMemberDisplayName(entry.userEmail, project?.team)}
                        </span>
                      ) : null}
                    </div>
                    {entry.note ? (
                      <p className="mt-0.5 truncate text-[11.5px] text-ink-soft">{entry.note}</p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-[12.5px] font-semibold tabular-nums text-ink">
                      {formatDuration(entry.minutes)}
                    </span>
                    {canManage ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setDialogState({ open: true, editing: entry })}
                          aria-label="Edit time entry"
                          className="grid size-7 place-items-center rounded-lg text-muted transition-colors hover:bg-soft hover:text-ink"
                        >
                          <PencilLine className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(entry)}
                          aria-label="Delete time entry"
                          className="grid size-7 place-items-center rounded-lg text-muted transition-colors hover:bg-danger-soft hover:text-danger"
                        >
                          <Trash2 className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
                        </button>
                      </>
                    ) : null}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      {dialogState.open ? (
        <TimeEntryDialog
          projects={projects}
          tasks={tasks}
          editing={dialogState.editing}
          onClose={() => setDialogState({ open: false, editing: null })}
        />
      ) : null}

      {confirmDelete ? (
        <ConfirmDialog
          title="Delete time entry?"
          description={`Remove ${formatDuration(confirmDelete.minutes)} logged on ${formatShortDate(confirmDelete.date)}?`}
          confirmLabel="Delete entry"
          confirmTone="danger"
          onConfirm={() => void handleDelete(confirmDelete)}
          onCancel={() => setConfirmDelete(null)}
        />
      ) : null}
    </div>
  )
}
