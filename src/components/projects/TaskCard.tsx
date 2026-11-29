import { ArrowRight, CalendarClock, CircleCheck, GraduationCap, PencilLine, Trash2 } from 'lucide-react'
import type { DragEvent } from 'react'
import type { Project, ProjectTask } from '../../data/projects/types'
import { cn } from '../../lib/cn'
import { formatDueDate } from '../../lib/format'
import {
  isOverdue,
  projectColorStyles,
  subtaskProgress,
  taskColumns,
  taskPriorityMeta,
  taskStatusMeta,
} from '../../lib/projects/meta'
import { useClock } from '../../store/clock-context'
import { ActionMenu, type MenuAction } from '../ui/action-menu'
import { Badge } from '../ui/badge'

export function TaskCard({
  task,
  project,
  showLearningBadge = false,
  canDelete = true,
  onEdit,
  onToggleDone,
  onMove,
  onDelete,
  onDragStart,
  onDragEnd,
  dragging,
}: {
  task: ProjectTask
  project?: Project
  showLearningBadge?: boolean
  canDelete?: boolean
  onEdit: (task: ProjectTask) => void
  onToggleDone: (task: ProjectTask) => void
  onMove: (taskId: string, status: ProjectTask['status']) => void
  onDelete: (task: ProjectTask) => void
  onDragStart?: () => void
  onDragEnd?: () => void
  dragging?: boolean
}) {
  const { today } = useClock()
  const priority = taskPriorityMeta[task.priority]
  const due = task.status === 'done' ? null : formatDueDate(task.dueDate)
  const overdue = task.status !== 'done' && isOverdue(task.dueDate, today)
  const subtasks = subtaskProgress(task)
  const color = project ? projectColorStyles[project.color] : null

  const actions: MenuAction[] = [
    { label: 'Edit task', icon: PencilLine, onSelect: () => onEdit(task) },
    ...taskColumns
      .filter((status) => status !== task.status)
      .map((status) => ({
        label: `Move to ${taskStatusMeta[status].label}`,
        icon: ArrowRight,
        onSelect: () => onMove(task.id, status),
      })),
    ...(canDelete
      ? [
          {
            label: 'Delete task',
            icon: Trash2,
            tone: 'danger' as const,
            onSelect: () => onDelete(task),
          },
        ]
      : []),
  ]

  const handleDragStart = (event: DragEvent<HTMLElement>) => {
    if (!onDragStart) return
    event.dataTransfer.setData('text/plain', task.id)
    event.dataTransfer.effectAllowed = 'move'
    onDragStart()
  }

  return (
    <article
      draggable={Boolean(onDragStart)}
      onDragStart={handleDragStart}
      onDragEnd={onDragEnd}
      className={cn(
        'group rounded-xl border border-line bg-surface p-3.5 shadow-card transition-all duration-200',
        onDragStart && 'cursor-grab active:cursor-grabbing',
        'hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lift',
        dragging && 'opacity-40',
        task.status === 'done' && 'opacity-80',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        {project ? (
          <span className="inline-flex min-w-0 items-center gap-1.5 text-[10.5px] font-medium text-muted">
            <span className={cn('size-1.5 shrink-0 rounded-full', color?.dot)} aria-hidden="true" />
            <span className="truncate">{project.name}</span>
          </span>
        ) : (
          <span className="text-[10.5px] text-muted">No project</span>
        )}

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => onToggleDone(task)}
            aria-label={task.status === 'done' ? `Reopen ${task.title}` : `Mark ${task.title} done`}
            className={cn(
              'grid size-8 place-items-center rounded-lg transition-all duration-200 hover:bg-soft sm:size-7',
              task.status === 'done'
                ? 'text-success'
                : 'text-muted opacity-100 hover:text-success sm:opacity-0 sm:focus-visible:opacity-100 sm:group-hover:opacity-100',
            )}
          >
            <CircleCheck
              className="size-3.5"
              strokeWidth={1.9}
              fill={task.status === 'done' ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
          </button>
          <ActionMenu
            label={`Actions for ${task.title}`}
            triggerClassName="size-8 sm:size-7"
            actions={actions}
          />
        </div>
      </div>

      <button type="button" onClick={() => onEdit(task)} className="mt-1.5 block w-full text-left">
        <span
          className={cn(
            'line-clamp-2 min-h-[34px] text-[13.5px] font-medium leading-snug',
            task.status === 'done' ? 'text-muted line-through' : 'text-ink',
          )}
        >
          {task.title}
        </span>
      </button>

      <div className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[10.5px] text-muted">
        <Badge tone={priority.tone}>{priority.label}</Badge>
        {due ? (
          <span className={cn('inline-flex items-center gap-1', overdue && 'font-medium text-danger')}>
            <CalendarClock className="size-3" strokeWidth={2} aria-hidden="true" />
            {due}
          </span>
        ) : null}
        {subtasks ? (
          <span className="tabular-nums">
            {subtasks.done}/{subtasks.total} steps
          </span>
        ) : null}
        {showLearningBadge && task.milestoneId ? (
          <Badge tone="info">
            <GraduationCap className="size-2.5" strokeWidth={2.2} aria-hidden="true" />
            Learning
          </Badge>
        ) : null}
      </div>
    </article>
  )
}
