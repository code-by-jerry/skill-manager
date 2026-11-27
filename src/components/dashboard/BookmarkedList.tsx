import { ArrowUpRight, Bookmark, ExternalLink } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { LearningItem } from '../../data/types'
import { formatRelativeDay } from '../../lib/format'
import { domainFromUrl, itemTypeMeta } from '../../lib/item-meta'
import { Card } from '../ui/card'
import { EmptyState } from '../ui/empty-state'

function BookmarkRow({ item }: { item: LearningItem }) {
  const domain = domainFromUrl(item.sourceUrl)
  const meta = itemTypeMeta[item.type]
  const saved = formatRelativeDay(item.bookmarkedAt)

  const content = (
    <>
      <span
        className="grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-soft text-[12px] font-semibold uppercase text-ink-soft"
        aria-hidden="true"
      >
        {domain ? domain.charAt(0) : item.title.charAt(0)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-medium text-ink transition-colors duration-200 group-hover:text-accent-ink">
          {item.title}
        </p>
        <p className="mt-1 truncate text-[11px] text-muted">
          {domain || meta.label}
          {saved ? <span> · saved {saved.toLowerCase()}</span> : null}
        </p>
      </div>
      <ExternalLink
        className="mt-1.5 size-3.5 shrink-0 text-muted opacity-0 transition-opacity duration-200 group-hover:opacity-100"
        aria-hidden="true"
      />
    </>
  )

  if (!item.sourceUrl) {
    return <div className="flex items-start gap-3 px-2 py-3">{content}</div>
  }

  return (
    <a
      href={item.sourceUrl}
      target="_blank"
      rel="noreferrer noopener"
      className="group -mx-1 flex items-start gap-3 rounded-lg px-2 py-3 transition-colors duration-200 hover:bg-soft/60"
    >
      {content}
    </a>
  )
}

export function BookmarkedList({ items }: { items: LearningItem[] }) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold tracking-[-0.015em]">Recently bookmarked</h2>
          <p className="mt-1 text-[12.5px] text-muted">Resources worth coming back to.</p>
        </div>
        <Link
          to="/bookmarks"
          className="inline-flex shrink-0 items-center gap-1 rounded-lg px-1.5 py-1 text-[11.5px] font-medium text-muted transition-colors hover:text-accent-ink"
        >
          All bookmarks
          <ArrowUpRight className="size-3" aria-hidden="true" />
        </Link>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title="No bookmarks yet"
          description="Tap the star on any learning item to keep it here."
        />
      ) : (
        <ul className="mt-3 grid divide-y divide-line/60 sm:grid-cols-2 sm:gap-x-6 sm:divide-y-0">
          {items.map((item) => (
            <li key={item.id}>

              <BookmarkRow item={item} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
