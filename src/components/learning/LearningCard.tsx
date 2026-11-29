import { Archive, ArrowRight, Bookmark, CircleCheck, PencilLine } from 'lucide-react'
import type { DragEvent } from 'react'
import type { LearningItem } from '../../data/types'
import { differenceInDays, parseISODate } from '../../lib/date'
import { formatDuration, formatDueDate, formatRelativeDay } from '../../lib/format'
import { cn } from '../../lib/cn'
import { itemTypeMeta, priorityMeta } from '../../lib/item-meta'
import { boardColumns } from '../../lib/learning'
import { useClock } from '../../store/clock-context'
import { useComposer } from '../../store/composer-context'
import { useStudy } from '../../store/study-context'
import { ActionMenu, type MenuAction } from '../ui/action-menu'
import { Badge } from '../ui/badge'
import { ProgressBar } from '../ui/progress'

export function LearningCard({
  item,
  skillName,
  onEdit,
  onDragStart,
  onDragEnd,
  dragging,
}: {
  item: LearningItem
  skillName: string
  onEdit: (item: LearningItem) => void
  onDragStart?: () => void
  onDragEnd?: () => void
  dragging?: boolean
}) {
  const { moveItem, toggleBookmark, archiveItem } = useStudy()
  const { notify } = useComposer()
  const { todayDate } = useClock()
  const meta = itemTypeMeta[item.type]
  const Icon = meta.icon
  const priority = priorityMeta[item.priority]

  const overdue =
    item.status !== 'completed' &&
    item.dueDate !== null &&
    differenceInDays(parseISODate(item.dueDate), todayDate) < 0

  const dueLabel =
    item.status === 'completed'
      ? `Done ${formatRelativeDay(item.completedAt)?.toLowerCase() ?? ''}`
      : formatDueDate(item.dueDate)

  const actions: MenuAction[] = [
    { label: 'Edit item', icon: PencilLine, onSelect: () => onEdit(item) },
    {
      label: item.bookmarked ? 'Remove bookmark' : 'Save to bookmarks',
      icon: Bookmark,
      onSelect: () => toggleBookmark(item.id),
    },
    ...boardColumns
      .filter((column) => column.status !== item.status)
      .map((column) => ({
        label: `Move to ${column.label}`,
        icon: ArrowRight,
        onSelect: () => moveItem(item.id, column.status),
      })),
    {
      label: 'Archive item',
      icon: Archive,
      tone: 'danger',
      onSelect: () => {
        archiveItem(item.id)
        notify('Archived. You can restore it any time.')
      },
    },
  ]

  const handleDragStart = (event: DragEvent<HTMLElement>) => {
    if (!onDragStart) return
    event.dataTransfer.setData('text/plain', item.id)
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
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="inline-flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-muted">
          <Icon className="size-3.5 shrink-0" strokeWidth={1.9} aria-hidden="true" />
          <span className="truncate">{meta.label}</span>
        </span>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => toggleBookmark(item.id)}
            aria-pressed={item.bookmarked}
            aria-label={
              item.bookmarked
                ? `Remove bookmark from ${item.title}`
                : `Bookmark ${item.title}`
            }
            className={cn(
              'grid size-9 place-items-center rounded-lg transition-all duration-200 hover:bg-soft sm:size-7',
              item.bookmarked
                ? 'text-accent'
                : 'text-muted opacity-100 hover:text-ink-soft sm:opacity-0 sm:focus-visible:opacity-100 sm:group-hover:opacity-100',
            )}
          >
            <Bookmark
              className="size-3.5"
              fill={item.bookmarked ? 'currentColor' : 'none'}
              strokeWidth={1.9}
              aria-hidden="true"
            />
          </button>
          <ActionMenu
            label={`Actions for ${item.title}`}
            triggerClassName="size-9 sm:size-7"
            actions={actions}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={() => onEdit(item)}
        title="Edit item"
        className="mt-1.5 block w-full text-left"
      >
        <span className="line-clamp-2 min-h-[34px] text-[13.5px] font-medium leading-snug text-ink">
          {item.title}
        </span>
      </button>

      <div className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[10.5px] text-muted">
        <Badge tone={priority.tone}>{priority.label}</Badge>
        <span className="max-w-[15ch] truncate">{skillName}</span>
        {dueLabel ? (
          <>
            <span aria-hidden="true">·</span>
            <span className={cn('truncate', overdue && 'font-medium text-danger')}>{dueLabel}</span>
          </>
        ) : null}
      </div>

      {item.status === 'completed' ? (
        <p className="mt-3 flex items-center gap-1.5 text-[11px] font-medium text-success">
          <CircleCheck className="size-3.5" strokeWidth={2.1} aria-hidden="true" />
          Completed
          <span className="font-normal text-muted">· {formatDuration(item.timeSpentMinutes)}</span>
        </p>
      ) : (
        <div className="mt-3">
          <ProgressBar
            value={item.progress}
            size="sm"
            tone={item.status === 'in-progress' ? 'accent' : 'info'}
            label={`${item.title} progress`}
          />
          <div className="mt-1.5 flex items-center justify-between text-[10.5px] text-muted">
            <span>
              {item.status === 'in-progress' ? `${item.progress}% complete` : 'Not started'}
            </span>
            <span className="tabular-nums">{formatDuration(item.estimatedMinutes)} planned</span>
          </div>
        </div>
      )}
    </article>
  )
}
