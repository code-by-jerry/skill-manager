import { Archive, ArrowRight, Bookmark, PencilLine } from 'lucide-react'
import type { LearningItem } from '../../data/types'
import { differenceInDays, parseISODate } from '../../lib/date'
import { formatDuration, formatDueDate } from '../../lib/format'
import { cn } from '../../lib/cn'
import { itemTypeMeta, priorityMeta, statusMeta } from '../../lib/item-meta'
import { boardColumns } from '../../lib/learning'
import { useClock } from '../../store/clock-context'
import { useComposer } from '../../store/composer-context'
import { useStudy } from '../../store/study-context'
import { ActionMenu, type MenuAction } from '../ui/action-menu'
import { Badge } from '../ui/badge'
import { Card } from '../ui/card'
import { ProgressBar } from '../ui/progress'

function LearningRow({
  item,
  skillName,
  onEdit,
}: {
  item: LearningItem
  skillName: string
  onEdit: (item: LearningItem) => void
}) {
  const { moveItem, toggleBookmark, archiveItem } = useStudy()
  const { notify } = useComposer()
  const { todayDate } = useClock()
  const meta = itemTypeMeta[item.type]
  const Icon = meta.icon
  const priority = priorityMeta[item.priority]
  const status = statusMeta[item.status]

  const overdue =
    item.status !== 'completed' &&
    item.dueDate !== null &&
    differenceInDays(parseISODate(item.dueDate), todayDate) < 0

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

  return (
    <li className="group grid items-center gap-3 px-4 py-3 transition-colors duration-200 hover:bg-soft/40 md:grid-cols-[minmax(0,1fr)_104px_96px_132px_32px]">
      <div className="flex min-w-0 items-start gap-3">
        <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-soft text-muted">
          <Icon className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
        </span>

        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => onEdit(item)}
            title="Edit item"
            className="block max-w-full truncate text-left text-[13px] font-medium leading-snug text-ink transition-colors hover:text-accent-ink"
          >
            {item.title}
          </button>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-muted">
            <span>{skillName}</span>
            <span aria-hidden="true">·</span>
            <span>{meta.label}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{formatDuration(item.estimatedMinutes)}</span>
            {item.dueDate ? (
              <>
                <span aria-hidden="true">·</span>
                <span className={cn(overdue && 'font-medium text-danger')}>
                  {formatDueDate(item.dueDate)}
                </span>
              </>
            ) : null}
          </p>

          <div className="mt-1.5 flex items-center gap-1.5 md:hidden">
            <Badge tone={status.tone}>{status.label}</Badge>
            <Badge tone={priority.tone}>{priority.label}</Badge>
            {item.bookmarked ? (
              <Bookmark className="size-3 text-accent" fill="currentColor" aria-hidden="true" />
            ) : null}
          </div>
        </div>
      </div>

      <div className="hidden md:block">
        <Badge tone={status.tone}>{status.label}</Badge>
      </div>

      <div className="hidden md:block">
        <Badge tone={priority.tone}>{priority.label}</Badge>
      </div>

      <div className="hidden items-center gap-2 md:flex">
        <ProgressBar
          value={item.progress}
          size="sm"
          tone={item.status === 'completed' ? 'success' : 'accent'}
          label={`${item.title} progress`}
        />
        <span className="w-8 shrink-0 text-right text-[10.5px] tabular-nums text-muted">
          {item.progress}%
        </span>
      </div>

      <div className="flex justify-end">
        <ActionMenu label={`Actions for ${item.title}`} actions={actions} />
      </div>
    </li>
  )
}

export function LearningList({
  items,
  skillNames,
  onEdit,
}: {
  items: LearningItem[]
  skillNames: Map<string, string>
  onEdit: (item: LearningItem) => void
}) {
  return (
    <Card>
      <div className="hidden grid-cols-[minmax(0,1fr)_104px_96px_132px_32px] gap-3 border-b border-line/70 px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted/80 md:grid">
        <span>Item</span>
        <span>Status</span>
        <span>Priority</span>
        <span>Progress</span>
        <span className="sr-only">Actions</span>
      </div>

      <ul className="divide-y divide-line/60">
        {items.map((item) => (
          <LearningRow
            key={item.id}
            item={item}
            skillName={skillNames.get(item.skillId) ?? 'General'}
            onEdit={onEdit}
          />
        ))}
      </ul>
    </Card>
  )
}
