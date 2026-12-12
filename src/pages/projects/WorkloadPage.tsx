import { ChevronLeft, ChevronRight, Gauge } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '../../components/ui/badge'
import { Card, CardHeader } from '../../components/ui/card'
import { EmptyState } from '../../components/ui/empty-state'
import { FilterSelect } from '../../components/ui/filter-select'
import { Skeleton } from '../../components/ui/skeleton'
import { cn } from '../../lib/cn'
import { formatDueDate, formatDuration, formatHours, formatShortDate } from '../../lib/format'
import { getProjectColor, isOverdue, taskStatusMeta } from '../../lib/projects/meta'
import { buildWeeklyWorkload } from '../../lib/projects/reports-utils'
import { isProjectManager } from '../../lib/projects/shared'
import { getMemberInitials } from '../../lib/projects/task-utils'
import { getWeekDatesMonToSun, shiftWeekAnchor } from '../../lib/projects/time-utils'
import { useAuth } from '../../store/auth-context'
import { useClock } from '../../store/clock-context'
import { useProjects } from '../../store/projects-context'

export function WorkloadPage() {
  const { user } = useAuth()
  const { today } = useClock()
  const { status, projects, tasks, reload, openComposer } = useProjects()

  const [weekAnchor, setWeekAnchor] = useState(() => today)
  const [projectFilter, setProjectFilter] = useState('all')

  const weekDates = useMemo(() => getWeekDatesMonToSun(weekAnchor), [weekAnchor])
  const weekStart = weekDates[0]
  const weekEnd = weekDates[6]
  const isCurrentWeek = weekStart === getWeekDatesMonToSun(today)[0]

  const managedProjects = useMemo(
    () =>
      projects.filter(
        (project) => !project.archived && isProjectManager(project, user?.email, user?.uid),
      ),
    [projects, user?.email, user?.uid],
  )

  const projectById = useMemo(
    () => new Map(projects.map((project) => [project.id, project])),
    [projects],
  )

  const workload = useMemo(
    () =>
      buildWeeklyWorkload({
        projects,
        tasks,
        weekDates,
        today,
        viewerEmail: user?.email ?? '',
        viewerUid: user?.uid,
        projectFilter,
      }),
    [projects, tasks, weekDates, today, user?.email, user?.uid, projectFilter],
  )

  if (status === 'loading' && projects.length === 0) {
    return (
      <div className="animate-fade">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="mt-3 h-8 w-44" />
        <Skeleton className="mt-6 h-56 rounded-card" />
      </div>
    )
  }

  if (status === 'error' && projects.length === 0) {
    return (
      <Card className="mx-auto mt-8 max-w-md p-8 text-center sm:mt-16">
        <h2 className="text-[16px] font-semibold">Workload didn&apos;t load</h2>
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

  if (status === 'ready' && managedProjects.length === 0) {
    return (
      <Card className="mx-auto mt-8 max-w-md p-8 text-center sm:mt-16">
        <h2 className="text-[16px] font-semibold">Managers only</h2>
        <p className="mt-1.5 text-[12.5px] text-muted">
          Team workload is available only on projects where you are the owner or a manager.
        </p>
        <Link
          to="/projects"
          className="mt-5 inline-flex h-9 items-center rounded-xl bg-accent px-4 text-[13px] font-medium text-white hover:bg-accent-hover dark:text-canvas"
        >
          Back to Projects
        </Link>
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
            Workload
          </h1>
          <p className="mt-2 max-w-md text-[13px] leading-relaxed text-ink-soft">
            {formatShortDate(weekStart)} – {formatShortDate(weekEnd)} · open estimates due this week
            plus overdue tasks against weekly capacity.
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

          <FilterSelect
            label="Project"
            value={projectFilter}
            onChange={setProjectFilter}
            options={[
              { value: 'all', label: 'All managed projects' },
              ...managedProjects.map((project) => ({ value: project.id, label: project.name })),
            ]}
          />
        </div>
      </header>

      {workload.totalUnestimatedCount > 0 || workload.unassignedCount > 0 ? (
        <div className="mt-4 flex flex-wrap gap-2 text-[11.5px] text-muted">
          {workload.totalUnestimatedCount > 0 ? (
            <span className="rounded-lg border border-line bg-surface px-2.5 py-1">
              {workload.totalUnestimatedCount} unestimated{' '}
              {workload.totalUnestimatedCount === 1 ? 'task' : 'tasks'} in scope
            </span>
          ) : null}
          {workload.unassignedCount > 0 ? (
            <span className="rounded-lg border border-line bg-surface px-2.5 py-1">
              {workload.unassignedCount} unassigned{' '}
              {workload.unassignedCount === 1 ? 'task' : 'tasks'} due this week/overdue
            </span>
          ) : null}
        </div>
      ) : null}

      {workload.members.length === 0 ? (
        <Card className="mt-6">
          <EmptyState
            icon={Gauge}
            title="No team members in scope"
            description="Add team members or assign due dates and estimates to open tasks."
          />
        </Card>
      ) : (
        <div className="mt-6 space-y-4">
          {workload.members.map((member) => {
            const barWidth = Math.min(100, Math.max(0, member.percent))
            const barColor =
              member.status === 'over'
                ? 'bg-danger'
                : member.status === 'near'
                  ? 'bg-warning'
                  : 'bg-accent'

            return (
              <Card key={member.email}>
                <CardHeader
                  title={
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent-soft text-[10px] font-semibold text-accent-ink">
                        {getMemberInitials(member.email, [{ email: member.email, name: member.displayName, role: 'member', capacityHoursPerWeek: member.capacityHours }])}
                      </span>
                      <span>{member.displayName}</span>
                      <Badge
                        tone={
                          member.status === 'over'
                            ? 'danger'
                            : member.status === 'near'
                              ? 'warning'
                              : 'success'
                        }
                      >
                        {member.status === 'over'
                          ? 'Over capacity'
                          : member.status === 'near'
                            ? 'Near limit'
                            : 'Under'}
                      </Badge>
                    </div>
                  }
                  description={`${member.email} · ${member.tasks.length} ${member.tasks.length === 1 ? 'task' : 'tasks'}${member.unestimatedCount > 0 ? ` · ${member.unestimatedCount} unestimated` : ''}`}
                  action={
                    <div className="text-right">
                      <p className="text-[14px] font-semibold tabular-nums text-ink">
                        {member.estimatedMinutes > 0 ? formatDuration(member.estimatedMinutes) : '0m'}{' '}
                        <span className="font-normal text-muted">
                          / {formatHours(member.capacityMinutes)}
                        </span>
                      </p>
                      <p className="text-[10.5px] tabular-nums text-muted">{member.percent}%</p>
                    </div>
                  }
                />

                <div className="px-5 pb-4 pt-2">
                  <div
                    role="progressbar"
                    aria-label={`${member.displayName} weekly capacity`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={barWidth}
                    className="h-2 w-full overflow-hidden rounded-full bg-soft"
                  >
                    <div
                      className={cn('h-full rounded-full transition-[width] duration-500', barColor)}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>

                  {member.tasks.length === 0 ? (
                    <p className="mt-3 text-[11.5px] text-muted">
                      No open tasks due this week or overdue.
                    </p>
                  ) : (
                    <ul className="mt-3 divide-y divide-line/50">
                      {member.tasks.map((task) => {
                        const project = projectById.get(task.projectId)
                        const color = project ? getProjectColor(project.color) : null
                        return (
                          <li key={task.id} className="py-1.5">
                            <button
                              type="button"
                              onClick={() => openComposer({ taskId: task.id })}
                              className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-1 text-left transition-colors hover:bg-soft/50"
                            >
                              <div className="flex min-w-0 flex-1 items-center gap-2">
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
                                <span className="min-w-0 truncate text-[12px] font-medium text-ink">
                                  {task.title}
                                </span>
                              </div>

                              <div className="flex shrink-0 items-center gap-2 text-[11px]">
                                <span
                                  className={cn(
                                    isOverdue(task.dueDate, today) ? 'font-medium text-danger' : 'text-muted',
                                  )}
                                >
                                  {formatDueDate(task.dueDate)}
                                </span>
                                <span className="w-14 text-right tabular-nums text-muted">
                                  {task.estimateMinutes ? formatDuration(task.estimateMinutes) : 'No est.'}
                                </span>
                                <Badge tone={taskStatusMeta[task.status].tone}>
                                  {taskStatusMeta[task.status].label}
                                </Badge>
                              </div>
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
