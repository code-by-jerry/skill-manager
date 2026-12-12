import {
  ArrowUpRight,
  Bell,
  CalendarDays,
  CheckSquare,
  Flame,
  FolderKanban,
  ListChecks,
  ReceiptIndianRupee,
  Target,
  Timer,
} from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { MoneyStat } from '../components/money/MoneyStat'
import { Badge } from '../components/ui/badge'
import { Card, CardHeader } from '../components/ui/card'
import { EmptyState } from '../components/ui/empty-state'
import { ProgressBar } from '../components/ui/progress'
import { Skeleton } from '../components/ui/skeleton'
import type { ProjectTask } from '../data/projects/types'
import { cn } from '../lib/cn'
import { addMonths, parseISODate, startOfMonth } from '../lib/date'
import {
  formatDueDate,
  formatLongDate,
  formatShortDate,
  formatTargetDate,
  greetingFor,
} from '../lib/format'
import { modules } from '../lib/modules'
import { inRange, totalsFor, upcomingEmis } from '../lib/money/aggregate'
import { formatMoney } from '../lib/money/format'
import { isRecurringDue } from '../lib/money/loans'
import {
  getProjectColor,
  projectProgress,
  projectStatusMeta,
} from '../lib/projects/meta'
import { normalizeEmail } from '../lib/projects/shared'
import { useAuth } from '../store/auth-context'
import { useHome } from '../store/home-context'
import { useProjects } from '../store/projects-context'
import { useStudy } from '../store/study-context'

function dueText(daysAway: number) {
  if (daysAway < 0) {
    return daysAway === -1 ? '1 day overdue' : `${Math.abs(daysAway)} days overdue`
  }
  if (daysAway === 0) return 'due today'
  if (daysAway === 1) return 'due tomorrow'
  return `in ${daysAway} days`
}

export function HomePage() {
  const { user } = useAuth()
  const { status, today, entries, loans, recurring, projects, tasks, reload } = useHome()
  const { inboxUnreadCount, runningTimer } = useProjects()
  const { dashboard, counts: studyCounts } = useStudy()
  const myEmail = user?.email ? normalizeEmail(user.email) : ''

  const monthTotals = useMemo(() => {
    if (!today) return null
    const start = startOfMonth(parseISODate(today))
    return totalsFor(inRange(entries, start, addMonths(start, 1)))
  }, [entries, today])

  const emis = useMemo(
    () => upcomingEmis(loans, 7, parseISODate(today)),
    [loans, today],
  )

  const dueRecurringCount = useMemo(() => {
    const reference = parseISODate(today)
    return recurring.filter((item) => isRecurringDue(item, reference)).length
  }, [recurring, today])

  const projectById = useMemo(
    () => new Map(projects.map((project) => [project.id, project])),
    [projects],
  )

  const activeProjects = useMemo(
    () => projects.filter((project) => !project.archived),
    [projects],
  )

  const tasksByProject = useMemo(() => {
    const map = new Map<string, ProjectTask[]>()
    for (const task of tasks) {
      const list = map.get(task.projectId) ?? []
      list.push(task)
      map.set(task.projectId, list)
    }
    return map
  }, [tasks])

  const openTaskCount = useMemo(
    () => tasks.filter((task) => task.status !== 'done').length,
    [tasks],
  )

  const dueToday = useMemo(
    () =>
      tasks.filter(
        (task) => task.status !== 'done' && task.dueDate !== null && task.dueDate === today,
      ),
    [tasks, today],
  )

  const overdue = useMemo(
    () =>
      tasks.filter(
        (task) => task.status !== 'done' && task.dueDate !== null && task.dueDate < today,
      ),
    [tasks, today],
  )

  const attentionTasks: ProjectTask[] = useMemo(
    () => [...overdue, ...dueToday].sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? '')).slice(0, 6),
    [overdue, dueToday],
  )

  const myTasksTodayCount = useMemo(() => {
    if (!myEmail) return 0
    return tasks.filter(
      (task) =>
        task.status !== 'done' &&
        task.assigneeEmail &&
        normalizeEmail(task.assigneeEmail) === myEmail &&
        task.dueDate !== null &&
        task.dueDate <= today,
    ).length
  }, [tasks, myEmail, today])

  if (!dashboard || (status === 'loading' && entries.length === 0)) {
    return (
      <div className="animate-fade">
        <Skeleton className="h-3 w-36" />
        <Skeleton className="mt-3 h-9 w-64 max-w-full" />
        <Skeleton className="mt-3 h-3 w-80 max-w-full" />
        <div className="mt-7 grid gap-3 sm:grid-cols-3 sm:gap-4">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-24 rounded-card" />
          ))}
        </div>
        <div className="mt-4 grid gap-4 sm:mt-5 lg:grid-cols-2">
          <Skeleton className="h-56 rounded-card" />
          <Skeleton className="h-56 rounded-card" />
        </div>
      </div>
    )
  }

  if (status === 'error' && entries.length === 0) {
    return (
      <Card className="mx-auto mt-8 max-w-md p-8 text-center sm:mt-16">
        <h2 className="text-[16px] font-semibold tracking-[-0.01em]">Home didn&apos;t load</h2>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
          Money and projects live in this browser. Nothing is lost — try once more.
        </p>
        <button
          type="button"
          onClick={reload}
          className="mt-5 inline-flex h-9 items-center justify-center rounded-xl bg-accent px-4 text-[13px] font-medium text-white transition-colors duration-200 hover:bg-accent-hover dark:text-[#15132e]"
        >
          Try again
        </button>
      </Card>
    )
  }

  const profile = dashboard.profile
  const goals = dashboard.goals
  const attention = overdue.length + dueToday.length

  return (
    <div className="animate-rise">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[12px] font-medium text-muted">
            <CalendarDays className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
            <span>{formatLongDate()}</span>
          </div>
          <h1 className="mt-2.5 text-[28px] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[34px]">
            {greetingFor()}, {profile.firstName}.
          </h1>
          <p className="mt-2 max-w-lg text-[13.5px] leading-relaxed text-ink-soft">
            {attention === 0
              ? 'Nothing is on fire today — projects, money and goals are all where you left them.'
              : `${attention} ${attention === 1 ? 'task needs' : 'tasks need'} attention today, and money is moving as usual.`}
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 shadow-card">
          <Flame className="size-3.5 text-warning" strokeWidth={2} aria-hidden="true" />
          <span className="text-[12px] font-medium text-ink-soft">
            {dashboard.stats.streakDays}-day streak
          </span>
        </div>
      </header>

      <div className="mt-7 space-y-6 sm:mt-9 sm:space-y-7">
        <section aria-labelledby="workspaces-heading">
          <div className="flex flex-wrap items-baseline justify-between gap-3 pb-2.5">
            <h2
              id="workspaces-heading"
              className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted"
            >
              Workspaces
            </h2>
            <span className="text-[11.5px] text-muted">Choose where to work</span>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
            {modules.map((module) => {
              const Icon = module.icon
              const iconTone =
                module.id === 'projects'
                  ? 'bg-accent-soft text-accent-ink'
                  : module.id === 'money'
                    ? 'bg-success-soft text-success'
                    : 'bg-info-soft text-info'

              const summary =
                module.id === 'projects'
                  ? `${activeProjects.length} active · ${openTaskCount} open`
                  : module.id === 'money'
                    ? `Net ${formatMoney(monthTotals?.net ?? 0)} this month`
                    : `${goals.length} ${goals.length === 1 ? 'goal' : 'goals'} · ${studyCounts.learning} learning`

              const alertBadge =
                module.id === 'projects' && overdue.length > 0 ? (
                  <Badge tone="danger">{overdue.length} overdue</Badge>
                ) : module.id === 'money' && dueRecurringCount > 0 ? (
                  <Badge tone="warning">{dueRecurringCount} due</Badge>
                ) : module.id === 'money' && emis.length > 0 ? (
                  <Badge tone="warning">{emis.length} EMI soon</Badge>
                ) : null

              return (
                <Link
                  key={module.id}
                  to={module.base}
                  className="group flex flex-col justify-between rounded-card border border-line bg-surface p-4 shadow-card transition-all duration-200 hover:border-line-strong"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={cn(
                          'grid size-10 shrink-0 place-items-center rounded-xl',
                          iconTone,
                        )}
                      >
                        <Icon className="size-[19px]" strokeWidth={1.9} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[15px] font-semibold tracking-[-0.015em] text-ink">
                          {module.label}
                        </p>
                        <p className="truncate text-[11.5px] text-muted">{module.tagline}</p>
                      </div>
                    </div>

                    <ArrowUpRight
                      className="size-4 shrink-0 text-muted transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent-ink"
                      aria-hidden="true"
                    />
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-3">
                    <span className="text-[12px] font-medium tabular-nums text-ink-soft">
                      {summary}
                    </span>
                    {alertBadge}
                  </div>
                </Link>
              )
            })}
          </div>
        </section>

        <section aria-labelledby="all-projects-heading">
          <div className="flex flex-wrap items-baseline justify-between gap-3 pb-2.5">
            <h2
              id="all-projects-heading"
              className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted"
            >
              All projects
            </h2>
            <Link
              to="/projects"
              className="inline-flex items-center gap-1 text-[11.5px] font-medium text-muted transition-colors hover:text-accent-ink"
            >
              Open Projects
              <ArrowUpRight className="size-3" aria-hidden="true" />
            </Link>
          </div>

          <div className="space-y-4">
            {activeProjects.length === 0 ? (
              <Card>
                <EmptyState
                  icon={FolderKanban}
                  title="No active projects yet"
                  description="Create your first project to track tasks, boards, and timelines from here."
                  action={
                    <Link
                      to="/projects"
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-4 text-[12.5px] font-medium text-white transition-colors hover:bg-accent-hover dark:text-[#15132e]"
                    >
                      Go to Projects
                    </Link>
                  }
                  className="py-8"
                />
              </Card>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 sm:gap-4">
                {activeProjects.map((project) => {
                  const projectTasks = tasksByProject.get(project.id) ?? []
                  const progress = projectProgress(projectTasks)
                  const color = getProjectColor(project.color)
                  const statusMeta = projectStatusMeta[project.status]
                  const projectOverdue = projectTasks.filter(
                    (task) => task.status !== 'done' && task.dueDate !== null && task.dueDate < today,
                  ).length

                  return (
                    <Link
                      key={project.id}
                      to={`/projects/board?project=${project.id}`}
                      className="group flex flex-col rounded-card border border-line bg-surface p-4 shadow-card transition-colors duration-200 hover:border-line-strong"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className={cn('size-2.5 shrink-0 rounded-full', color.dot)}
                            style={color.dotStyle}
                            aria-hidden="true"
                          />
                          <h3 className="truncate text-[14px] font-semibold tracking-[-0.015em] text-ink group-hover:text-accent-ink">
                            {project.name}
                          </h3>
                        </div>
                        <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                      </div>

                      {project.description ? (
                        <p className="mt-1.5 line-clamp-1 text-[12px] text-muted">
                          {project.description}
                        </p>
                      ) : null}

                      <div className="mt-auto pt-3.5">
                        <ProgressBar
                          value={progress.percent}
                          size="sm"
                          label={`${project.name} completion`}
                        />
                        <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-muted">
                          <span className="tabular-nums">
                            {progress.done}/{progress.total}{' '}
                            {progress.total === 1 ? 'task' : 'tasks'}
                          </span>
                          {projectOverdue > 0 ? (
                            <span className="font-medium text-danger tabular-nums">
                              {projectOverdue} overdue
                            </span>
                          ) : project.dueDate ? (
                            <span>Target {formatTargetDate(project.dueDate)}</span>
                          ) : null}
                        </div>
                      </div>
                    </Link>
                  )
                })}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
              <Link
                to="/projects/inbox"
                className="flex items-center justify-between gap-3 rounded-card border border-line bg-surface p-4 shadow-card transition-colors hover:border-line-strong"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                    Inbox
                  </p>
                  <p className="mt-1.5 text-[18px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-ink">
                    {inboxUnreadCount === 0 ? 'All read' : `${inboxUnreadCount} unread`}
                  </p>
                </div>
                <span
                  className={cn(
                    'grid size-9 shrink-0 place-items-center rounded-xl',
                    inboxUnreadCount > 0 ? 'bg-accent-soft text-accent-ink' : 'bg-soft text-muted',
                  )}
                >
                  <Bell className="size-4" strokeWidth={1.9} aria-hidden="true" />
                </span>
              </Link>

              <Link
                to="/projects/tasks"
                className="flex items-center justify-between gap-3 rounded-card border border-line bg-surface p-4 shadow-card transition-colors hover:border-line-strong"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                    My Tasks today
                  </p>
                  <p className="mt-1.5 text-[18px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-ink">
                    {myTasksTodayCount === 0 ? 'Clear' : `${myTasksTodayCount} due`}
                  </p>
                </div>
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-soft text-muted">
                  <CheckSquare className="size-4" strokeWidth={1.9} aria-hidden="true" />
                </span>
              </Link>

              <Link
                to="/projects/time"
                className="flex items-center justify-between gap-3 rounded-card border border-line bg-surface p-4 shadow-card transition-colors hover:border-line-strong"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                    Timer
                  </p>
                  <p className="mt-1.5 truncate text-[16px] font-semibold leading-none tracking-[-0.02em] text-ink">
                    {runningTimer ? runningTimer.taskCode || runningTimer.taskTitle : 'Idle'}
                  </p>
                </div>
                <span
                  className={cn(
                    'grid size-9 shrink-0 place-items-center rounded-xl',
                    runningTimer ? 'bg-accent-soft text-accent-ink' : 'bg-soft text-muted',
                  )}
                >
                  <Timer className="size-4" strokeWidth={1.9} aria-hidden="true" />
                </span>
              </Link>
            </div>

            <Card className="flex flex-col">
              <CardHeader
                title="Due today & overdue"
                description={
                  attention === 0
                    ? 'Clear. Nothing has a date that matters today.'
                    : `${overdue.length} overdue · ${dueToday.length} due today.`
                }
                action={
                  <Link
                    to="/projects/board"
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg px-1.5 py-1 text-[11.5px] font-medium text-muted transition-colors hover:text-accent-ink"
                  >
                    Board
                    <ArrowUpRight className="size-3" aria-hidden="true" />
                  </Link>
                }
              />

              {attentionTasks.length === 0 ? (
                <EmptyState
                  icon={ListChecks}
                  title="Nothing due today"
                  description="Tasks with a date show up here — everything else waits on the board."
                  className="flex-1 py-8"
                />
              ) : (
                <ul className="px-3 pb-3 pt-2">
                  {attentionTasks.map((task) => {
                    const project = projectById.get(task.projectId)
                    const color = project ? getProjectColor(project.color) : null
                    const late = task.dueDate !== null && task.dueDate < today

                    return (
                      <li key={task.id}>
                        <Link
                          to={`/projects/board?project=${task.projectId}`}
                          className="flex items-start gap-2.5 rounded-xl px-2 py-2 transition-colors hover:bg-soft/60"
                        >
                          <span
                            className={cn(
                              'mt-1.5 size-1.5 shrink-0 rounded-full',
                              color?.dot ?? 'bg-muted',
                            )}
                            style={color?.dotStyle}
                            aria-hidden="true"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[12.5px] font-medium text-ink">
                              {task.title}
                            </span>
                            <span className="mt-0.5 block truncate text-[10.5px] text-muted">
                              {project?.name ?? 'No project'}
                            </span>
                          </span>
                          <span
                            className={cn(
                              'shrink-0 text-[10.5px]',
                              late ? 'font-medium text-danger' : 'text-muted',
                            )}
                          >
                            {task.dueDate === today ? 'Today' : formatDueDate(task.dueDate)}
                          </span>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>
          </div>
        </section>

        <section>
          <div className="flex flex-wrap items-baseline justify-between gap-3 pb-2">
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">
              Money this month
            </h2>
            <div className="flex items-center gap-2.5">
              {dueRecurringCount > 0 ? (
                <Link
                  to="/money"
                  className="inline-flex items-center rounded-full bg-warning-soft px-2.5 py-0.5 text-[11px] font-medium text-warning transition-colors hover:opacity-90"
                >
                  {dueRecurringCount} recurring due
                </Link>
              ) : null}
              <Link
                to="/money"
                className="inline-flex items-center gap-1 text-[11.5px] font-medium text-muted transition-colors hover:text-accent-ink"
              >
                Open Money
                <ArrowUpRight className="size-3" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
              <MoneyStat
                label="Money in"
                value={formatMoney(monthTotals?.in ?? 0)}
                note="this month"
                tone="success"
              />
              <MoneyStat
                label="Money out"
                value={formatMoney(monthTotals?.out ?? 0)}
                note="this month"
                tone="danger"
              />
              <div className="col-span-2 sm:col-span-1">
                <MoneyStat
                  label="Net"
                  value={formatMoney(monthTotals?.net ?? 0)}
                  note={`${Math.round((monthTotals?.savingsRate ?? 0) * 100)}% of income kept`}
                  tone={(monthTotals?.net ?? 0) >= 0 ? 'success' : 'danger'}
                />
              </div>
            </div>

            <Card className="flex flex-col">
              <CardHeader
                title="Upcoming EMIs"
                description="Active loans due in the next 7 days."
                action={
                  <Link
                    to="/money/loans"
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg px-1.5 py-1 text-[11.5px] font-medium text-muted transition-colors hover:text-accent-ink"
                  >
                    Loans
                    <ArrowUpRight className="size-3" aria-hidden="true" />
                  </Link>
                }
              />

              {emis.length === 0 ? (
                <EmptyState
                  icon={ReceiptIndianRupee}
                  title="No EMIs coming up"
                  description="Add an active loan in Money and upcoming EMIs will appear here."
                  className="flex-1 py-8"
                />
              ) : (
                <ul className="px-3 pb-3 pt-2">
                  {emis.map((emi) => (
                    <li
                      key={emi.loanId}
                      className="flex items-center gap-3 rounded-xl px-2 py-2"
                    >
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-soft text-muted">
                        <ReceiptIndianRupee className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12.5px] font-medium text-ink">
                          {emi.label}
                        </span>
                        <span className="mt-0.5 block truncate text-[10.5px] text-muted">
                          {emi.lender ? `${emi.lender} · ` : ''}
                          {formatShortDate(emi.dueDate)} · {dueText(emi.daysAway)}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        {emi.daysAway <= 3 ? (
                          <Badge tone={emi.daysAway < 0 ? 'danger' : 'warning'}>
                            {emi.daysAway < 0 ? 'Overdue' : 'Soon'}
                          </Badge>
                        ) : null}
                        <span className="text-[12px] font-semibold tabular-nums text-ink">
                          {formatMoney(emi.amount)}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </section>

        <Card>
          <CardHeader
            title="Goal progress"
            description="What the study hours are actually for."
            action={
              <Link
                to="/study"
                className="inline-flex shrink-0 items-center gap-1 rounded-lg px-1.5 py-1 text-[11.5px] font-medium text-muted transition-colors hover:text-accent-ink"
              >
                Study
                <ArrowUpRight className="size-3" aria-hidden="true" />
              </Link>
            }
          />

          {goals.length === 0 ? (
            <EmptyState
              icon={Target}
              title="No goals yet"
              description="Name the role you're working toward on the Study dashboard."
              className="py-8"
            />
          ) : (
            <ul className="grid gap-4 px-5 pb-5 pt-3 md:grid-cols-2">
              {goals.map((goal) => (
                <li key={goal.id}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[12.5px] font-medium text-ink">
                      {goal.title}
                    </span>
                    <span className="shrink-0 text-[11px] tabular-nums text-muted">
                      {goal.progress}%
                    </span>
                  </div>
                  <ProgressBar
                    value={goal.progress}
                    size="sm"
                    className="mt-1.5"
                    label={`${goal.title} progress`}
                  />
                  <div className="mt-1.5 flex items-center justify-between gap-2 text-[10.5px] text-muted">
                    <span>
                      {goal.skills.length} {goal.skills.length === 1 ? 'skill' : 'skills'}
                    </span>
                    <span className="tabular-nums">
                      {goal.milestonesDone}/{goal.milestonesTotal} milestones
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}
