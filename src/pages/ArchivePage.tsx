import { Archive, ArchiveRestore, PencilLine, SearchX, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ActionMenu, type MenuAction } from '../components/ui/action-menu'
import { Badge } from '../components/ui/badge'
import { Card } from '../components/ui/card'
import { ConfirmDialog } from '../components/ui/confirm-dialog'
import { EmptyState } from '../components/ui/empty-state'
import { Skeleton } from '../components/ui/skeleton'
import type { LearningItem, Skill } from '../data/types'
import { formatDuration, formatRelativeDay } from '../lib/format'
import { itemTypeMeta } from '../lib/item-meta'
import { useComposer } from '../store/composer-context'
import { useStudy } from '../store/study-context'

const NO_SKILLS: Skill[] = []

export function ArchivePage() {
  const { status, items, dashboard, reload, restoreItem, deleteItem } = useStudy()
  const { openComposer, notify } = useComposer()
  const [query, setQuery] = useState('')
  const [pendingDelete, setPendingDelete] = useState<LearningItem | null>(null)

  const skills = dashboard?.skills ?? NO_SKILLS
  const skillNames = useMemo(
    () => new Map(skills.map((skill) => [skill.id, skill.name])),
    [skills],
  )

  const archived = useMemo(
    () =>
      items
        .filter((item) => item.status === 'archived')
        .sort((a, b) => (b.archivedAt ?? '').localeCompare(a.archivedAt ?? '')),
    [items],
  )

  const needle = query.trim().toLowerCase()
  const filtered = needle
    ? archived.filter((item) =>
        `${item.title} ${item.notes ?? ''} ${skillNames.get(item.skillId) ?? ''}`
          .toLowerCase()
          .includes(needle),
      )
    : archived

  if (status === 'loading' && items.length === 0) {
    return (
      <div className="animate-fade">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="mt-3 h-8 w-40" />
        <Skeleton className="mt-3 h-3 w-72 max-w-full" />
        <Card className="mt-7 p-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="mt-2 h-14 first:mt-0" />
          ))}
        </Card>
      </div>
    )
  }

  if (status === 'error' && items.length === 0) {
    return (
      <Card className="mx-auto mt-8 max-w-md p-8 text-center sm:mt-16">
        <h2 className="text-[16px] font-semibold tracking-[-0.01em]">Archive didn&apos;t load</h2>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
          The stored shelf stayed quiet. Nothing is lost — try once more.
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

  const actionsFor = (item: LearningItem): MenuAction[] => [
    { label: 'Edit item', icon: PencilLine, onSelect: () => openComposer({ itemId: item.id }) },
    {
      label: 'Restore to Up next',
      icon: ArchiveRestore,
      onSelect: () => {
        restoreItem(item.id)
        notify('Restored to Up next.')
      },
    },
    {
      label: 'Delete permanently',
      icon: Trash2,
      tone: 'danger',
      onSelect: () => setPendingDelete(item),
    },
  ]

  return (
    <div className="animate-rise">
      <header>
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
          Study
        </p>
        <h1 className="mt-2 text-[28px] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[32px]">
          Archive
        </h1>
        <p className="mt-2 max-w-md text-[13px] leading-relaxed text-ink-soft">
          {archived.length === 0
            ? 'A quiet shelf for everything you paused — with an easy way back.'
            : `${archived.length} paused ${
                archived.length === 1 ? 'item' : 'items'
              }. Restore one when it becomes interesting again.`}
        </p>
      </header>

      {archived.length > 0 ? (
        <Card className="mt-6 p-3">
          <div className="flex items-center gap-2">
            <input
              type="text"
              role="searchbox"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search the shelf…"
              aria-label="Search archived items"
              className="h-9 min-w-0 flex-1 rounded-xl border border-line bg-canvas/60 px-3 text-[12.5px] text-ink transition-colors placeholder:text-muted/70 focus:border-accent focus:bg-surface"
            />
            <p className="shrink-0 text-[11.5px] tabular-nums text-muted" aria-live="polite">
              {filtered.length === archived.length
                ? `${archived.length} shelved`
                : `${filtered.length} of ${archived.length}`}
            </p>
          </div>
        </Card>
      ) : null}

      <div className="mt-4">
        {archived.length === 0 ? (
          <Card>
            <EmptyState
              icon={Archive}
              title="Nothing shelved"
              description="Items you archive from My Learning wait here until you want them again."
              action={
                <Link
                  to="/learning"
                  className="inline-flex h-9 items-center rounded-xl border border-line px-3.5 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
                >
                  Back to My Learning
                </Link>
              }
            />
          </Card>
        ) : filtered.length === 0 ? (
          <Card>
            <EmptyState
              icon={SearchX}
              title="Nothing on the shelf matches that"
              description="Try a shorter search — archived items keep their notes."
              action={
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="inline-flex h-9 items-center rounded-xl border border-line px-3.5 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
                >
                  Clear search
                </button>
              }
            />
          </Card>
        ) : (
          <Card>
            <ul className="divide-y divide-line/60">
              {filtered.map((item) => {
                const meta = itemTypeMeta[item.type]
                const Icon = meta.icon
                const shelved = formatRelativeDay(item.archivedAt)

                return (
                  <li
                    key={item.id}
                    className="group flex items-center gap-3 px-3 py-3 transition-colors duration-200 hover:bg-soft/40"
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-soft text-muted">
                      <Icon className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => openComposer({ itemId: item.id })}
                        className="block max-w-full truncate text-left text-[13px] font-medium text-ink transition-colors hover:text-accent-ink"
                      >
                        {item.title}
                      </button>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-muted">
                        <span>{skillNames.get(item.skillId) ?? 'General'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{meta.label}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatDuration(item.timeSpentMinutes)} logged</span>
                        {shelved ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>shelved {shelved.toLowerCase()}</span>
                          </>
                        ) : null}
                      </p>
                    </div>

                    <Badge tone="neutral" className="hidden sm:inline-flex">
                      Archived
                    </Badge>

                    <ActionMenu label={`Actions for ${item.title}`} actions={actionsFor(item)} />
                  </li>
                )
              })}
            </ul>
          </Card>
        )}
      </div>

      {pendingDelete ? (
        <ConfirmDialog
          title="Delete this item for good?"
          description={`"${pendingDelete.title}" and its notes will be removed. This can't be undone.`}
          onConfirm={() => {
            deleteItem(pendingDelete.id)
            notify('Item deleted for good.')
            setPendingDelete(null)
          }}
          onCancel={() => setPendingDelete(null)}
        />
      ) : null}
    </div>
  )
}
