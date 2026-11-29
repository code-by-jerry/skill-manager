import {
  Archive,
  ArchiveRestore,
  ArrowUpRight,
  FolderKanban,
  GraduationCap,
  PencilLine,
  Plus,
  Trash2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AddProjectDialog } from '../../components/projects/AddProjectDialog'
import { ActionMenu } from '../../components/ui/action-menu'
import { Badge } from '../../components/ui/badge'
import { Card, CardHeader } from '../../components/ui/card'
import { ConfirmDialog } from '../../components/ui/confirm-dialog'
import { EmptyState } from '../../components/ui/empty-state'
import { ProgressBar } from '../../components/ui/progress'
import { Skeleton } from '../../components/ui/skeleton'
import type { Project, ProjectDraft } from '../../data/projects/types'
import { formatDueDate, formatTargetDate } from '../../lib/format'
import { totalsFor } from '../../lib/money/aggregate'
import { formatMoney } from '../../lib/money/format'
import { cn } from '../../lib/cn'
import {
  isOverdue,
  projectColorStyles,
  projectProgress,
  projectStatusMeta,
} from '../../lib/projects/meta'
import { isOwnedProject } from '../../lib/projects/shared'
import { useAuth } from '../../store/auth-context'
import { useClock } from '../../store/clock-context'
import { useComposer } from '../../store/composer-context'
import { useProjects } from '../../store/projects-context'
import { useStudy } from '../../store/study-context'

export function ProjectsPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { milestones } = useStudy()
  const ownedMilestoneIds = useMemo(() => new Set(milestones.map((m) => m.id)), [milestones])
  const { today } = useClock()
  const {
    status,
    projects,
    tasks,
    entries,
    reload,
    addProject,
    updateProject,
    archiveProject,
    restoreProject,
    deleteProject,
    moveTask,
    openComposer,
  } = useProjects()
  const { notify } = useComposer()
  const [dialogState, setDialogState] = useState<{ open: boolean; project: Project | null }>({
    open: false,
    project: null,
  })
  const [confirmDelete, setConfirmDelete] = useState<Project | null>(null)
  const [showArchived, setShowArchived] = useState(false)

  const projectById = useMemo(
    () => new Map(projects.map((project) => [project.id, project])),
    [projects],
  )

  const activeProjects = useMemo(
    () => projects.filter((project) => !project.archived),
    [projects],
  )
  const archivedProjects = useMemo(
    () => projects.filter((project) => Boolean(project.archived)),
    [projects],
  )

  const openTasks = useMemo(
    () =>
      tasks.filter((task) => {
        const project = projectById.get(task.projectId)
        return task.status !== 'done' && !project?.archived
      }),
    [tasks, projectById],
  )
  const overdue = useMemo(
    () => openTasks.filter((task) => isOverdue(task.dueDate, today)),
    [openTasks, today],
  )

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

  const handleSave = (draft: ProjectDraft) => {
    if (dialogState.project) {
      updateProject(dialogState.project.id, draft)
      notify('Project updated.')
    } else {
      addProject(draft)
      notify(`${draft.name.trim()} created. Add its first task whenever you're ready.`)
    }
    setDialogState({ open: false, project: null })
  }

  const deleteTaskCount = confirmDelete
    ? tasks.filter((task) => task.projectId === confirmDelete.id).length
    : 0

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
            {activeProjects.length === 0
              ? 'One project, a few tasks, and the whole thing stops living in your head.'
              : `${activeProjects.filter((project) => project.status === 'active').length} active projects · ${openTasks.length} open tasks · ${overdue.length} overdue.`}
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
            onClick={() => setDialogState({ open: true, project: null })}
            className="inline-flex h-[38px] items-center gap-2 rounded-xl bg-accent px-3.5 text-[12.5px] font-semibold text-white shadow-card transition-colors duration-200 hover:bg-accent-hover dark:text-canvas"
          >
            <Plus className="size-4" strokeWidth={2.3} aria-hidden="true" />
            New project
          </button>
        </div>
      </header>

      {activeProjects.length === 0 ? (
        <Card className="mt-7">
          <EmptyState
            icon={FolderKanban}
            title={archivedProjects.length > 0 ? 'No active projects' : 'No projects yet'}
            description={
              archivedProjects.length > 0
                ? 'All your projects are archived below, or you can start a fresh one.'
                : 'Start with the thing that has been on your mind the longest. A name is enough.'
            }
            action={
              <button
                type="button"
                onClick={() => setDialogState({ open: true, project: null })}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-[12.5px] font-medium text-white hover:bg-accent-hover dark:text-canvas"
              >
                <Plus className="size-3.5" strokeWidth={2.3} aria-hidden="true" />
                {archivedProjects.length > 0 ? 'New project' : 'Create your first project'}
              </button>
            }
          />
        </Card>
      ) : (
        <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {activeProjects.map((project) => {
            const projectTasks = tasks.filter((task) => task.projectId === project.id)
            const progress = projectProgress(projectTasks)
            const color = projectColorStyles[project.color]
            const open = projectTasks.filter((task) => task.status !== 'done').length
            const spend = isOwnedProject(project, user?.uid)
              ? totalsFor(entries.filter((entry) => entry.projectId === project.id)).expense
              : 0

            return (
              <article
                key={project.id}
                className="group flex flex-col rounded-card border border-line bg-surface p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lift"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className={cn('grid size-8 place-items-center rounded-lg', color.soft, color.text)}>
                    <FolderKanban className="size-4" strokeWidth={1.9} aria-hidden="true" />
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Badge tone={projectStatusMeta[project.status].tone}>
                      {projectStatusMeta[project.status].label}
                    </Badge>
                    <ActionMenu
                      label={`Actions for ${project.name}`}
                      triggerClassName="size-8"
                      actions={[
                        {
                          label: 'Open board',
                          icon: ArrowUpRight,
                          onSelect: () => navigate(`/projects/board?project=${project.id}`),
                        },
                        {
                          label: 'Edit project',
                          icon: PencilLine,
                          onSelect: () => setDialogState({ open: true, project }),
                        },
                        {
                          label: 'Archive project',
                          icon: Archive,
                          onSelect: () => {
                            archiveProject(project.id)
                            notify(`${project.name} moved to Archived.`)
                          },
                        },
                        {
                          label: 'Delete project',
                          icon: Trash2,
                          tone: 'danger',
                          onSelect: () => setConfirmDelete(project),
                        },
                      ]}
                    />
                  </div>
                </div>

                <Link to={`/projects/board?project=${project.id}`} className="mt-3 flex flex-1 flex-col">
                  <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-ink">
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
                    <span className="inline-flex items-center gap-1 text-ink-soft transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                      Open board
                      <ArrowUpRight className="size-3" strokeWidth={2} aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              </article>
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
                          isOverdue(task.dueDate, today) && 'font-medium text-danger',
                        )}
                      >
                        {formatDueDate(task.dueDate) ?? 'No date'}
                      </span>

                      {task.milestoneId &&
                      isOwnedProject(project, user?.uid) &&
                      ownedMilestoneIds.has(task.milestoneId) ? (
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

      {archivedProjects.length > 0 ? (
        <section className="mt-6">
          <button
            type="button"
            onClick={() => setShowArchived((current) => !current)}
            aria-expanded={showArchived}
            className="inline-flex items-center gap-2 rounded-lg px-1 py-1 text-[12px] font-semibold uppercase tracking-[0.1em] text-muted transition-colors hover:text-ink"
          >
            <Archive className="size-3.5" strokeWidth={2} aria-hidden="true" />
            Archived ({archivedProjects.length})
          </button>

          {showArchived ? (
            <Card className="mt-2 divide-y divide-line/70">
              {archivedProjects.map((project) => {
                const count = tasks.filter((task) => task.projectId === project.id).length
                const color = projectColorStyles[project.color]

                return (
                  <div
                    key={project.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <span className={cn('size-2 shrink-0 rounded-full', color.dot)} aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-ink">{project.name}</p>
                        <p className="text-[11px] text-muted">
                          {count} {count === 1 ? 'task' : 'tasks'} · {projectStatusMeta[project.status].label}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          restoreProject(project.id)
                          notify(`${project.name} restored.`)
                        }}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-2.5 text-[11.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
                      >
                        <ArchiveRestore className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
                        Restore
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(project)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-2.5 text-[11.5px] font-medium text-muted transition-colors hover:border-danger/40 hover:bg-danger-soft hover:text-danger"
                      >
                        <Trash2 className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
                        Delete
                      </button>
                    </div>
                  </div>
                )
              })}
            </Card>
          ) : null}
        </section>
      ) : null}

      {dialogState.open ? (
        <AddProjectDialog
          key={dialogState.project?.id ?? 'new'}
          project={dialogState.project}
          onClose={() => setDialogState({ open: false, project: null })}
          onSave={handleSave}
        />
      ) : null}

      {confirmDelete ? (
        <ConfirmDialog
          title={`Delete "${confirmDelete.name}"?`}
          description={
            deleteTaskCount > 0
              ? `This permanently deletes "${confirmDelete.name}" and ${deleteTaskCount} ${deleteTaskCount === 1 ? 'task' : 'tasks'}. Any Money entries linked to it will stay intact.`
              : `This permanently deletes "${confirmDelete.name}". Any Money entries linked to it will stay intact.`
          }
          confirmLabel="Delete project"
          confirmTone="danger"
          onConfirm={() => {
            deleteProject(confirmDelete.id)
            notify(`${confirmDelete.name} deleted.`)
            setConfirmDelete(null)
          }}
          onCancel={() => setConfirmDelete(null)}
        />
      ) : null}
    </div>
  )
}
