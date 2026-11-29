import { ArrowUpRight, FolderKanban, GraduationCap, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AddProjectDialog } from '../../components/projects/AddProjectDialog'
import { Badge } from '../../components/ui/badge'
import { Card, CardHeader } from '../../components/ui/card'
import { EmptyState } from '../../components/ui/empty-state'
import { ProgressBar } from '../../components/ui/progress'
import { Skeleton } from '../../components/ui/skeleton'
import type { ProjectDraft } from '../../data/projects/types'
import { formatDueDate, formatTargetDate } from '../../lib/format'
import { formatMoney } from '../../lib/money/format'
import { totalsFor } from '../../lib/money/aggregate'
import { cn } from '../../lib/cn'
import {
  isOverdue,
  projectColorStyles,
  projectProgress,
  projectStatusMeta,
} from '../../lib/projects/meta'
import { useComposer } from '../../store/composer-context'
import { useProjects } from '../../store/projects-context'

export function ProjectsPage() {
  const { status, projects, tasks, entries, reload, addProject, moveTask, openComposer } =
    useProjects()
  const { notify } = useComposer()
  const [adding, setAdding] = useState(false)

  const projectById = useMemo(
    () => new Map(projects.map((project) => [project.id, project])),
    [projects],
  )

  const openTasks = tasks.filter((task) => task.status !== 'done')
  const overdue = openTasks.filter((task) => isOverdue(task.dueDate))

  const nextUp = useMemo(
    () =>
      [...openTasks]
        .sort((a, b) => {
          const aDue = a.dueDate ?? '9999-12-31'
          const bDue = b.dueDate ?? '9999-12-31'
          return aDue.localeCompare(bDue)
        })
        .slice(0, 6),
    [openTasks],
  )

  if (status === 'loading' && projects.length === 0) {
    return (
      <div className="animate-fade">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="mt-3 h-8 w-40" />
        <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-48 rounded-card" />
          ))}
        </div>
      </div>
    )
  }

  if (status === 'error' && projects.length === 0) {
    return (
      <Card className="mx-auto mt-8 max-w-md p-8 text-center sm:mt-16">
        <span className="mx-auto grid size-11 place-items-center rounded-2xl bg-danger-soft text-danger">
          <FolderKanban className="size-5" strokeWidth={1.9} aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-[16px] font-semibold">Your projects didn&apos;t load</h2>
        <p className="mt-1.5 text-[12.5px] text-muted">They are still in the browser — try once more.</p>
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

  const handleSave = (draft: ProjectDraft) => {
    addProject(draft)
    setAdding(false)
    notify(`${draft.name.trim()} created. Add its first task whenever you're ready.`)
  }

  return (
    <div className="animate-rise">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
            Projects
          </p>
          <h1 className="mt-2 text-[28px] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[32px]">
            Projects
          </h1>
          <p className="mt-2 max-w-md text-[13px] leading-relaxed text-ink-soft">
            {projects.length === 0
              ? 'One project, a few tasks, and the whole thing stops living in your head.'
              : `${projects.filter((project) => project.status === 'active').length} active projects · ${openTasks.length} open tasks · ${overdue.length} overdue.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/projects/board"
            className="inline-flex h-[38px] items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
          >
            Open board
            <ArrowUpRight className="size-3.5" strokeWidth={2} aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="inline-flex h-[38px] items-center gap-2 rounded-xl bg-accent px-3.5 text-[12.5px] font-semibold text-white shadow-card transition-colors duration-200 hover:bg-accent-hover dark:text-[#15132e]"
          >
            <Plus className="size-4" strokeWidth={2.3} aria-hidden="true" />
            New project
          </button>
        </div>
      </header>

      {projects.length === 0 ? (
        <Card className="mt-7">
          <EmptyState
            icon={FolderKanban}
            title="No projects yet"
            description="Start with the thing that has been on your mind the longest. A name is enough."
            action={
              <button
                type="button"
                onClick={() => setAdding(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-[12.5px] font-medium text-white hover:bg-accent-hover dark:text-[#15132e]"
              >
                <Plus className="size-3.5" strokeWidth={2.3} aria-hidden="true" />
                Create your first project
              </button>
            }
          />
        </Card>
      ) : (
        <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => {
            const projectTasks = tasks.filter((task) => task.projectId === project.id)
            const progress = projectProgress(projectTasks)
            const color = projectColorStyles[project.color]
            const open = projectTasks.filter((task) => task.status !== 'done').length
            const spend = totalsFor(entries.filter((entry) => entry.projectId === project.id)).expense

            return (
              <Link
                key={project.id}
                to={`/projects/board?project=${project.id}`}
                className="group flex flex-col rounded-card border border-line bg-surface p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lift"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className={cn('grid size-8 place-items-center rounded-lg', color.soft, color.text)}>
                    <FolderKanban className="size-4" strokeWidth={1.9} aria-hidden="true" />
                  </span>
                  <Badge tone={projectStatusMeta[project.status].tone}>
                    {projectStatusMeta[project.status].label}
                  </Badge>
                </div>

                <h2 className="mt-3 text-[15px] font-semibold tracking-[-0.015em] text-ink">
                  {project.name}
                </h2>
                <p className="mt-1.5 line-clamp-2 min-h-[34px] text-[12.5px] leading-relaxed text-ink-soft">
                  {project.description}
                </p>

                <div className="mt-4">
                  <ProgressBar
                    value={progress.percent}
                    size="sm"
                    tone={project.status === 'done' ? 'success' : 'accent'}
                    label={`${project.name} progress`}
                  />
                  <div className="mt-1.5 flex items-center justify-between text-[10.5px] text-muted">
                    <span>
                      {progress.done}/{progress.total} tasks done
                      {spend > 0 ? ` · ${formatMoney(spend)} spent` : ''}
                    </span>
                    <span>{open} open</span>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-line/70 pt-3 text-[11px] text-muted">
                  <span>Target {project.dueDate ? formatTargetDate(project.dueDate) : '—'}</span>
                  <span className="inline-flex items-center gap-1 text-ink-soft opacity-0 transition-opacity group-hover:opacity-100">
                    Open board
                    <ArrowUpRight className="size-3" strokeWidth={2} aria-hidden="true" />
                  </span>
                </div>
              </Link>
            )
          })}
        </div>
      )}

      <Card className="mt-4">
        <CardHeader
          title="Next up"
          description="Open tasks by due date — the shortest sensible list."
          action={
            <Link
              to="/projects/board"
              className="inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-[11.5px] font-medium text-muted transition-colors hover:text-accent-ink"
            >
              Full board
              <ArrowUpRight className="size-3" aria-hidden="true" />
            </Link>
          }
        />
        <div className="px-3 pb-3 pt-2">
          {nextUp.length === 0 ? (
            <p className="px-2 py-6 text-center text-[12px] text-muted">
              Nothing open. Either you are done, or nothing is written down yet.
            </p>
          ) : (
            <ul>
              {nextUp.map((task) => {
                const project = projectById.get(task.projectId)
                const color = project ? projectColorStyles[project.color] : null

                return (
                  <li key={task.id}>
                    <div className="flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-soft/60">
                      <button
                        type="button"
                        onClick={() => moveTask(task.id, 'done')}
                        aria-label={`Mark ${task.title} done`}
                        className="grid size-4 shrink-0 place-items-center rounded-[5px] border border-line-strong text-transparent transition-colors hover:border-success hover:text-success"
                      >
                        <span className="size-2 rounded-[2px] bg-current" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => openComposer({ taskId: task.id })}
                        className="min-w-0 flex-1 text-left"
                      >
                        <span className="block truncate text-[12.5px] font-medium text-ink">
                          {task.title}
                        </span>
                        <span className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-muted">
                          {color ? (
                            <span className={cn('size-1.5 rounded-full', color.dot)} aria-hidden="true" />
                          ) : null}
                          <span className="truncate">{project?.name ?? 'No project'}</span>
                        </span>
                      </button>

                      <span
                        className={cn(
                          'shrink-0 text-[10.5px] text-muted',
                          isOverdue(task.dueDate) && 'font-medium text-danger',
                        )}
                      >
                        {formatDueDate(task.dueDate) ?? 'No date'}
                      </span>

                      {task.milestoneId ? (
                        <Badge tone="info" className="shrink-0">
                          <GraduationCap className="size-2.5" strokeWidth={2.2} aria-hidden="true" />
                          Learning
                        </Badge>
                      ) : null}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </Card>

      {adding ? <AddProjectDialog onClose={() => setAdding(false)} onSave={handleSave} /> : null}
    </div>
  )
}
