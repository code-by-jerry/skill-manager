import {
  Archive,
  ArrowRight,
  Bookmark,
  BookmarkMinus,
  ExternalLink,
  PencilLine,
  SearchX,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ActionMenu, type MenuAction } from '../components/ui/action-menu'
import { Badge } from '../components/ui/badge'
import { Card } from '../components/ui/card'
import { EmptyState } from '../components/ui/empty-state'
import { Skeleton } from '../components/ui/skeleton'
import type { LearningItem, Skill } from '../data/types'
import { formatRelativeDay } from '../lib/format'
import { domainFromUrl, itemTypeMeta } from '../lib/item-meta'
import { useComposer } from '../store/composer-context'
import { useStudy } from '../store/study-context'

const NO_SKILLS: Skill[] = []

export function BookmarksPage() {
  const { status, items, dashboard, reload, toggleBookmark, archiveItem, moveItem } = useStudy()
  const { openComposer, notify } = useComposer()
  const [query, setQuery] = useState('')

  const skills = dashboard?.skills ?? NO_SKILLS
  const skillNames = useMemo(
    () => new Map(skills.map((skill) => [skill.id, skill.name])),
    [skills],
  )

  const bookmarked = useMemo(
    () =>
      items
        .filter((item) => item.bookmarked && item.bookmarkedAt)
        .sort((a, b) => (b.bookmarkedAt ?? '').localeCompare(a.bookmarkedAt ?? '')),
    [items],
  )

  const needle = query.trim().toLowerCase()
  const filtered = needle
    ? bookmarked.filter((item) =>
        `${item.title} ${item.notes ?? ''} ${item.bookmarkNote ?? ''} ${
          skillNames.get(item.skillId) ?? ''
        }`
          .toLowerCase()
          .includes(needle),
      )
    : bookmarked

  if (status === 'loading' && items.length === 0) {
    return (
      <div className="animate-fade">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="mt-3 h-8 w-48" />
        <Skeleton className="mt-3 h-3 w-72 max-w-full" />
        <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-[172px] rounded-card" />
          ))}
        </div>
      </div>
    )
  }

  if (status === 'error' && items.length === 0) {
    return (
      <Card className="mx-auto mt-8 max-w-md p-8 text-center sm:mt-16">
        <h2 className="text-[16px] font-semibold tracking-[-0.01em]">Bookmarks didn&apos;t load</h2>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
          Your saved resources are stored in this browser. Give it another go.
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
    ...(item.sourceUrl
      ? [
          {
            label: 'Open link',
            icon: ExternalLink,
            onSelect: () =>
              window.open(item.sourceUrl, '_blank', 'noopener,noreferrer'),
          },
        ]
      : []),
    {
      label: 'Move to Up next',
      icon: ArrowRight,
      onSelect: () => {
        moveItem(item.id, 'up-next')
        notify('Moved to Up next.')
      },
    },
    {
      label: 'Archive item',
      icon: Archive,
      tone: 'danger',
      onSelect: () => {
        archiveItem(item.id)
        notify('Archived. Restore it from Archive any time.')
      },
    },
    {
      label: 'Remove bookmark',
      icon: BookmarkMinus,
      onSelect: () => {
        toggleBookmark(item.id)
        notify('Removed from bookmarks.')
      },
    },
  ]

  return (
    <div className="animate-rise">
      <header>
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
          Study
        </p>
        <h1 className="mt-2 text-[28px] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[32px]">
          Bookmarks
        </h1>
        <p className="mt-2 max-w-md text-[13px] leading-relaxed text-ink-soft">
          {bookmarked.length === 0
            ? 'The good stuff you save, ready when you have fifteen spare minutes.'
            : `${bookmarked.length} saved ${
                bookmarked.length === 1 ? 'resource' : 'resources'
              } — with your own note beside each one.`}
        </p>
      </header>

      {bookmarked.length > 0 ? (
        <Card className="mt-6 p-3">
          <div className="flex items-center gap-2">
            <input
              type="text"
              role="searchbox"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search saved titles, notes and skills…"
              aria-label="Search bookmarks"
              className="h-9 min-w-0 flex-1 rounded-xl border border-line bg-canvas/60 px-3 text-[12.5px] text-ink transition-colors placeholder:text-muted/70 focus:border-accent focus:bg-surface"
            />
            <p className="shrink-0 text-[11.5px] tabular-nums text-muted" aria-live="polite">
              {filtered.length === bookmarked.length
                ? `${bookmarked.length} saved`
                : `${filtered.length} of ${bookmarked.length}`}
            </p>
          </div>
        </Card>
      ) : null}

      <div className="mt-4">
        {bookmarked.length === 0 ? (
          <Card>
            <EmptyState
              icon={Bookmark}
              title="Nothing saved yet"
              description="Tap the bookmark icon on any learning item and it lands here, with whatever note you add."
              action={
                <Link
                  to="/learning"
                  className="inline-flex h-9 items-center rounded-xl bg-accent px-3.5 text-[12.5px] font-medium text-white transition-colors hover:bg-accent-hover dark:text-[#15132e]"
                >
                  Browse My Learning
                </Link>
              }
            />
          </Card>
        ) : filtered.length === 0 ? (
          <Card>
            <EmptyState
              icon={SearchX}
              title="No saved resource matches that"
              description="Try a shorter search — the bookmark is probably still here."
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
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((item) => {
              const meta = itemTypeMeta[item.type]
              const Icon = meta.icon
              const domain = domainFromUrl(item.sourceUrl)
              const saved = formatRelativeDay(item.bookmarkedAt)
              const skillName = skillNames.get(item.skillId) ?? 'General'

              return (
                <li key={item.id} className="flex">
                  <Card className="group flex w-full flex-col p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lift">
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex min-w-0 flex-wrap items-center gap-1.5 text-[11px] font-medium text-muted">
                        <Icon className="size-3.5 shrink-0" strokeWidth={1.9} aria-hidden="true" />
                        <span className="truncate">{meta.label}</span>
                        {item.freeResource ? <Badge tone="success">Free</Badge> : null}
                      </span>
                      <ActionMenu
                        label={`Actions for ${item.title}`}
                        actions={actionsFor(item)}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => openComposer({ itemId: item.id })}
                      className="mt-2 block text-left"
                    >
                      <span className="line-clamp-2 text-[13.5px] font-medium leading-snug text-ink">
                        {item.title}
                      </span>
                    </button>

                    {item.sourceUrl ? (
                      <a
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="mt-1.5 inline-flex max-w-full items-center gap-1 text-[11px] text-muted transition-colors hover:text-accent-ink"
                      >
                        <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
                        <span className="truncate">{domain || item.sourceUrl}</span>
                      </a>
                    ) : null}

                    {item.bookmarkNote ? (
                      <p className="mt-2.5 line-clamp-3 rounded-lg bg-soft/60 px-2.5 py-2 text-[11.5px] leading-relaxed text-ink-soft">
                        {item.bookmarkNote}
                      </p>
                    ) : null}

                    <p className="mt-auto border-t border-line/60 pt-2.5 text-[10.5px] text-muted">
                      <span className="block truncate sm:mt-2">{skillName}</span>
                      {saved ? <span>saved {saved.toLowerCase()}</span> : null}
                    </p>
                  </Card>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
