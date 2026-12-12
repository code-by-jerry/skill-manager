import { BarChart3, Download, ExternalLink } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Badge } from '../../components/ui/badge'
import { Card, CardHeader } from '../../components/ui/card'
import { EmptyState } from '../../components/ui/empty-state'
import { FilterSelect } from '../../components/ui/filter-select'
import { Skeleton } from '../../components/ui/skeleton'
import { isPermissionDeniedError, projectsApi } from '../../data/projects/repository'
import type { ProjectTimeEntry } from '../../data/projects/types'
import { cn } from '../../lib/cn'
import { addMonths, parseISODate, startOfMonth, toISODate, addDays } from '../../lib/date'
import { formatDuration, formatShortDate } from '../../lib/format'
import {
  closingStatusMeta,
  departmentMeta,
  getProjectColor,
  taskTypeMeta,
} from '../../lib/projects/meta'
import { buildProjectTimeReport, toProjectReportCsv } from '../../lib/projects/reports-utils'
import { isProjectManager, normalizeEmail } from '../../lib/projects/shared'
import { getWeekDatesMonToSun, shiftWeekAnchor } from '../../lib/projects/time-utils'
import { useAuth } from '../../store/auth-context'
import { useClock } from '../../store/clock-context'
import { useProjects } from '../../store/projects-context'
import { useToast } from '../../store/toast-context'

type RangePreset = 'this-week' | 'last-week' | 'this-month' | 'custom'

export function ReportsPage() {
  const { user } = useAuth()
  const { today } = useClock()
  const { status: projectsStatus, projects, tasks, reload, openComposer } = useProjects()
  const { notify } = useToast()

  const myEmail = user?.email ? normalizeEmail(user.email) : ''
  const [preset, setPreset] = useState<RangePreset>('this-week')
  const [customFrom, setCustomFrom] = useState(() => getWeekDatesMonToSun(today)[0])
  const [customTo, setCustomTo] = useState(() => getWeekDatesMonToSun(today)[6])
  const [projectFilter, setProjectFilter] = useState('all')

  const [entriesByProject, setEntriesByProject] = useState<Record<string, ProjectTimeEntry[]>>({})
  const [loadedMap, setLoadedMap] = useState<Record<string, boolean>>({})
  const [errorFlag, setErrorFlag] = useState(false)

  const { from, to } = useMemo(() => {
    if (preset === 'this-week') {
      const week = getWeekDatesMonToSun(today)
      return { from: week[0], to: week[6] }
    }
    if (preset === 'last-week') {
      const prev = getWeekDatesMonToSun(shiftWeekAnchor(today, -1))
      return { from: prev[0], to: prev[6] }
    }
    if (preset === 'this-month') {
      const start = startOfMonth(parseISODate(today))
      const end = addDays(addMonths(start, 1), -1)
      return { from: toISODate(start), to: toISODate(end) }
    }
    return customFrom <= customTo
      ? { from: customFrom, to: customTo }
      : { from: customTo, to: customFrom }
  }, [preset, today, customFrom, customTo])

  const projectQueryPlan = useMemo(
    () =>
      projects.map((project) => ({
        id: project.id,
        isManager: isProjectManager(project, user?.email, user?.uid),
      })),
    [projects, user?.email, user?.uid],
  )

  useEffect(() => {
    if (projectsStatus !== 'ready' || projectQueryPlan.length === 0) return

    const unsubscribers = projectQueryPlan.map(({ id, isManager }) =>
      projectsApi.timeEntries.subscribeForProjectWeek(
        id,
        from,
        to,
        isManager,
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
  }, [projectsStatus, projectQueryPlan, from, to])

  const allEntriesLoaded =
    projectsStatus === 'ready' &&
    projects.every((project) => Boolean(loadedMap[project.id]))

  const scopedEntries = useMemo(() => {
    return projects
      .filter((project) => projectFilter === 'all' || project.id === projectFilter)
      .flatMap((project) => {
        const isManager = isProjectManager(project, user?.email, user?.uid)
        const list = entriesByProject[project.id] ?? []
        return isManager
          ? list
          : list.filter((entry) => normalizeEmail(entry.userEmail) === myEmail)
      })
      .filter((entry) => entry.date >= from && entry.date <= to)
  }, [projects, projectFilter, entriesByProject, user?.email, user?.uid, myEmail, from, to])

  const report = useMemo(
    () =>
      buildProjectTimeReport({
        projects,
        tasks,
        entries: scopedEntries,
        from,
        to,
        today,
        projectFilter,
      }),
    [projects, tasks, scopedEntries, from, to, today, projectFilter],
  )

  const completedDeliverables = useMemo(
    () =>
      tasks
        .filter((task) => {
          if (task.status !== 'done' || !task.completedAt) return false
          if (projectFilter !== 'all' && task.projectId !== projectFilter) return false
          const doneDate = task.completedAt.slice(0, 10)
          return doneDate >= from && doneDate <= to
        })
        .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? '')),
    [tasks, projectFilter, from, to],
  )

  const handleExportCsv = () => {
    const csv = toProjectReportCsv({ entries: scopedEntries, projects, tasks })
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `daily-jam-projects-${from}-to-${to}.csv`
    link.click()
    URL.revokeObjectURL(url)
    notify(`Exported ${scopedEntries.length} time entries.`)
  }

  if (projectsStatus === 'loading' || (projects.length > 0 && !allEntriesLoaded && scopedEntries.length === 0)) {
    return (
      <div className="animate-fade">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="mt-3 h-8 w-40" />
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-24 rounded-card" />
          ))}
        </div>
        <Skeleton className="mt-4 h-56 rounded-card" />
      </div>
    )
  }

  if ((projectsStatus === 'error' || errorFlag) && scopedEntries.length === 0 && projects.length === 0) {
    return (
      <Card className="mx-auto mt-8 max-w-md p-8 text-center sm:mt-16">
        <h2 className="text-[16px] font-semibold">Reports didn&apos;t load</h2>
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

  const maxProjectMinutes = Math.max(1, ...report.byProject.map((r) => r.minutes))
  const maxPersonMinutes = Math.max(1, ...report.byPerson.map((r) => r.minutes))

  return (
    <div className="animate-rise">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
            Projects
          </p>
          <h1 className="mt-2 text-[28px] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[32px]">
            Reports
          </h1>
          <p className="mt-2 text-[13px] text-ink-soft">
            {formatShortDate(from)} – {formatShortDate(to)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <FilterSelect
            label="Range"
            value={preset}
            onChange={(value) => setPreset(value as RangePreset)}
            options={[
              { value: 'this-week', label: 'This week' },
              { value: 'last-week', label: 'Last week' },
              { value: 'this-month', label: 'This month' },
              { value: 'custom', label: 'Custom range' },
            ]}
          />

          {preset === 'custom' ? (
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                aria-label="From date"
                value={customFrom}
                onChange={(event) => setCustomFrom(event.target.value)}
                className="h-9 rounded-xl border border-line bg-surface px-2.5 text-[12px] text-ink focus:border-accent"
              />
              <span className="text-[11px] text-muted">to</span>
              <input
                type="date"
                aria-label="To date"
                value={customTo}
                onChange={(event) => setCustomTo(event.target.value)}
                className="h-9 rounded-xl border border-line bg-surface px-2.5 text-[12px] text-ink focus:border-accent"
              />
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
            disabled={scopedEntries.length === 0}
            onClick={handleExportCsv}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Download className="size-3.5" strokeWidth={2} aria-hidden="true" />
            Export CSV
          </button>
        </div>
      </header>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {[
          {
            label: 'Total hours',
            value: report.totalMinutes > 0 ? formatDuration(report.totalMinutes) : '0m',
            note: `${scopedEntries.length} entries`,
          },
          {
            label: 'Completed',
            value: String(report.taskCounts.completedInRange),
            note: 'tasks in range',
          },
          {
            label: 'Created',
            value: String(report.taskCounts.createdInRange),
            note: 'tasks in range',
          },
          {
            label: 'Overdue now',
            value: String(report.taskCounts.overdueNow),
            note: 'open past due',
          },
        ].map((stat) => (
          <Card key={stat.label} className="p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
              {stat.label}
            </p>
            <p className="mt-2 text-[22px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-ink">
              {stat.value}
            </p>
            <p className="mt-1.5 text-[11px] text-muted">{stat.note}</p>
          </Card>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Hours by project" description="Logged time across selected projects." />
          {report.byProject.length === 0 ? (
            <p className="px-5 pb-5 pt-3 text-[12px] text-muted">No hours logged in this range.</p>
          ) : (
            <ul className="space-y-3 px-5 pb-5 pt-3">
              {report.byProject.map((row) => {
                const color = getProjectColor(row.color)
                const width = Math.round((row.minutes / maxProjectMinutes) * 100)
                return (
                  <li key={row.projectId}>
                    <div className="flex items-center justify-between gap-2 text-[12.5px]">
                      <span className="flex min-w-0 items-center gap-2 font-medium text-ink">
                        <span
                          className={cn('size-2 shrink-0 rounded-full', color.dot)}
                          style={color.dotStyle}
                          aria-hidden="true"
                        />
                        <span className="truncate">{row.projectName}</span>
                      </span>
                      <span className="shrink-0 font-semibold tabular-nums text-ink">
                        {formatDuration(row.minutes)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-soft">
                      <div className="h-full rounded-full bg-accent" style={{ width: `${width}%` }} />
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Hours by person" description="Managers see team totals; members see self." />
          {report.byPerson.length === 0 ? (
            <p className="px-5 pb-5 pt-3 text-[12px] text-muted">No hours logged in this range.</p>
          ) : (
            <ul className="space-y-3 px-5 pb-5 pt-3">
              {report.byPerson.map((row) => {
                const width = Math.round((row.minutes / maxPersonMinutes) * 100)
                return (
                  <li key={row.email}>
                    <div className="flex items-center justify-between gap-2 text-[12.5px]">
                      <span className="min-w-0 truncate font-medium text-ink">{row.displayName}</span>
                      <span className="shrink-0 font-semibold tabular-nums text-ink">
                        {formatDuration(row.minutes)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-soft">
                      <div className="h-full rounded-full bg-info" style={{ width: `${width}%` }} />
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader
          title="Hours by task & estimate vs actual"
          description="Tasks with logged hours in this range or an estimate set."
        />
        {report.byTask.length === 0 ? (
          <EmptyState
            icon={BarChart3}
            title="No task hours or estimates"
            description="Log time on a task or add an estimate to compare planned vs actual."
          />
        ) : (
          <div className="overflow-x-auto px-4 pb-4 pt-2">
            <table className="w-full min-w-[540px] border-collapse text-[12px]">
              <thead>
                <tr className="border-b border-line text-[10.5px] font-semibold uppercase tracking-[0.06em] text-muted">
                  <th className="py-2 pr-3 text-left">Task</th>
                  <th className="w-28 px-2 py-2 text-right">Estimate</th>
                  <th className="w-28 px-2 py-2 text-right">Logged</th>
                  <th className="w-28 pl-2 py-2 text-right">Variance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {report.byTask.map((row) => (
                  <tr key={row.taskId} className="hover:bg-soft/40">
                    <td className="py-2.5 pr-3">
                      <button
                        type="button"
                        onClick={() => openComposer({ taskId: row.taskId })}
                        className="flex min-w-0 items-center gap-2 text-left hover:text-accent-ink"
                      >
                        {row.taskCode ? (
                          <span className="shrink-0 font-mono text-[10.5px] text-muted">
                            {row.taskCode}
                          </span>
                        ) : null}
                        <span className="max-w-[300px] truncate font-medium text-ink">
                          {row.taskTitle}
                        </span>
                      </button>
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-muted">
                      {row.estimateMinutes ? formatDuration(row.estimateMinutes) : '—'}
                    </td>
                    <td className="px-2 py-2.5 text-right font-semibold tabular-nums text-ink">
                      {row.minutes > 0 ? formatDuration(row.minutes) : '0m'}
                    </td>
                    <td
                      className={cn(
                        'pl-2 py-2.5 text-right tabular-nums',
                        row.varianceMinutes === null
                          ? 'text-muted'
                          : row.varianceMinutes > 0
                            ? 'font-medium text-warning'
                            : 'text-success',
                      )}
                    >
                      {row.varianceMinutes === null
                        ? '—'
                        : row.varianceMinutes === 0
                          ? 'On target'
                          : row.varianceMinutes > 0
                            ? `+${formatDuration(row.varianceMinutes)}`
                            : `-${formatDuration(Math.abs(row.varianceMinutes))}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card className="mt-4">
        <CardHeader
          title="Completed work & deliverables"
          description="Tasks finished in this range with closing summaries and worked files/links."
        />
        {completedDeliverables.length === 0 ? (
          <p className="px-5 pb-5 pt-3 text-[12px] text-muted">
            No tasks completed in this date range.
          </p>
        ) : (
          <ul className="divide-y divide-line/60 px-5 pb-4 pt-1">
            {completedDeliverables.map((task) => {
              const csMeta = closingStatusMeta[task.closingStatus ?? 'completed']
              return (
                <li key={task.id} className="py-3 first:pt-2 last:pb-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openComposer({ taskId: task.id })}
                          className="text-left text-[13px] font-semibold text-ink hover:text-accent-ink"
                        >
                          {task.code ? `${task.code} · ` : ''}
                          {task.title}
                        </button>
                        <Badge tone={csMeta.tone}>{csMeta.label}</Badge>
                        {task.department ? (
                          <Badge tone="neutral">{departmentMeta[task.department].label}</Badge>
                        ) : null}
                        {task.taskType ? (
                          <Badge tone="info">{taskTypeMeta[task.taskType].label}</Badge>
                        ) : null}
                      </div>
                      {task.closingNote ? (
                        <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
                          {task.closingNote}
                        </p>
                      ) : null}
                      {task.deliverables && task.deliverables.length > 0 ? (
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {task.deliverables.map((deliv, idx) =>
                            /^https?:\/\//i.test(deliv.urlOrPath) ? (
                              <a
                                key={`${deliv.urlOrPath}-${idx}`}
                                href={deliv.urlOrPath}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 rounded-md border border-line bg-canvas/60 px-2 py-0.5 text-[11px] font-medium text-accent-ink hover:bg-soft"
                              >
                                {deliv.label}
                                <ExternalLink className="size-3" aria-hidden="true" />
                              </a>
                            ) : (
                              <span
                                key={`${deliv.urlOrPath}-${idx}`}
                                className="inline-flex items-center rounded-md border border-line bg-canvas/60 px-2 py-0.5 font-mono text-[10.5px] text-ink-soft"
                              >
                                {deliv.label}: {deliv.urlOrPath}
                              </span>
                            ),
                          )}
                        </div>
                      ) : null}
                    </div>
                    <div className="shrink-0 text-right text-[11px] text-muted">
                      {task.completedAt ? formatShortDate(task.completedAt.slice(0, 10)) : ''}
                      {task.assigneeEmail ? <p>{task.assigneeEmail}</p> : null}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Card>
    </div>
  )
}
