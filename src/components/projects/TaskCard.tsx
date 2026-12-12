import { ArrowRight, CalendarClock, CircleCheck, Clock, GraduationCap, PencilLine, Play, Square, Trash2 } from 'lucide-react'
import type { DragEvent } from 'react'
import type { Project, ProjectTask } from '../../data/projects/types'
import { cn } from '../../lib/cn'
import { formatDueDate, formatDuration } from '../../lib/format'
import {
  getProjectColor,
  isOverdue,
  subtaskProgress,
  taskColumns,
  taskPriorityMeta,
  taskStatusMeta,
} from '../../lib/projects/meta'
import { getMemberDisplayName, getMemberInitials } from '../../lib/projects/task-utils'
import { useClock } from '../../store/clock-context'
import { ActionMenu, type MenuAction } from '../ui/action-menu'
import { Badge } from '../ui/badge'

export function TaskCard({
  task,
  project,
  showLearningBadge = false,
  canDelete = true,
  isTimerRunning = false,
  onToggleTimer,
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
  isTimerRunning?: boolean
  onToggleTimer?: (task: ProjectTask) => void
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
  const color = project ? getProjectColor(project.color) : null
  const assigneeInitials = getMemberInitials(task.assigneeEmail, project?.team)
  const assigneeLabel = task.assigneeEmail
    ? getMemberDisplayName(task.assigneeEmail, project?.team)
    : null
  const visibleTags = (task.tags ?? []).slice(0, 2)
  const extraTagCount = Math.max(0, (task.tags ?? []).length - visibleTags.length)

  const actions: MenuAction[] = [
    { label: 'Edit task', icon: PencilLine, onSelect: () => onEdit(task) },
    ...(onToggleTimer
      ? [
          {
            label: isTimerRunning ? 'Stop timer' : 'Start timer',
            icon: isTimerRunning ? Square : Play,
            onSelect: () => onToggleTimer(task),
          },
        ]
      : []),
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
        'group min-w-0 w-full rounded-xl border border-line bg-surface p-3.5 shadow-card transition-all duration-200',
        onDragStart && 'cursor-grab active:cursor-grabbing',
        'hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lift',
        isTimerRunning && 'border-accent/50 ring-1 ring-accent/25',
        dragging && 'opacity-40',
        task.status === 'done' && 'opacity-80',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="inline-flex min-w-0 items-center gap-1.5 text-[10.5px] font-medium text-muted">
          {color ? (
            <span
              className={cn('size-1.5 shrink-0 rounded-full', color.dot)}
              style={color.dotStyle}
              aria-hidden="true"
            />
          ) : null}
          {task.code ? <span className="shrink-0 font-mono text-ink-soft">{task.code}</span> : null}
          {project ? (
            <span className="truncate">{project.name}</span>
          ) : !task.code ? (
            <span>No project</span>
          ) : null}
        </span>

        <div className="flex shrink-0 items-center gap-0.5">
          {assigneeInitials && assigneeLabel ? (
            <span
              title={`Assigned to ${assigneeLabel}`}
              aria-label={`Assigned to ${assigneeLabel}`}
              className="mr-0.5 grid size-6 place-items-center rounded-full bg-accent-soft text-[9.5px] font-semibold text-accent-ink"
            >
              {assigneeInitials}
            </span>
          ) : null}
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
        {isTimerRunning ? <Badge tone="accent">Timing</Badge> : null}
        {task.estimateMinutes ? (
          <span className="inline-flex items-center gap-0.5 tabular-nums">
            <Clock className="size-3" strokeWidth={2} aria-hidden="true" />
            {formatDuration(task.estimateMinutes)}
          </span>
        ) : null}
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

      {visibleTags.length > 0 ? (
        <div className="mt-2 flex flex-wrap items-center gap-1">
          {visibleTags.map((tag) => (
            <span
              key={tag}
              className="rounded bg-soft px-1.5 py-px text-[10px] font-medium text-ink-soft"
            >
              #{tag}
            </span>
          ))}
          {extraTagCount > 0 ? (
            <span className="text-[10px] text-muted">+{extraTagCount}</span>
          ) : null}
        </div>
      ) : null}
    </article>
  )
}
