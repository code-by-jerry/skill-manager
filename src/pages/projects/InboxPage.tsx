import { Bell, CheckCheck, Inbox, MessageSquare, UserPlus, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '../../components/ui/badge'
import { Card } from '../../components/ui/card'
import { EmptyState } from '../../components/ui/empty-state'
import { Skeleton } from '../../components/ui/skeleton'
import { cn } from '../../lib/cn'
import type { InboxItemKind } from '../../lib/projects/reports-utils'
import { formatRelativeActivityTime } from '../../lib/projects/task-utils'
import { useProjects } from '../../store/projects-context'

const kindMeta: Record<InboxItemKind, { label: string; tone: 'danger' | 'warning' | 'info' | 'accent' | 'neutral' }> = {
  overdue: { label: 'Overdue', tone: 'danger' },
  due: { label: 'Due soon', tone: 'warning' },
  mention: { label: 'Mention', tone: 'accent' },
  comment: { label: 'Comment', tone: 'info' },
  assigned: { label: 'Assigned', tone: 'accent' },
  status: { label: 'Status', tone: 'neutral' },
  team: { label: 'Team', tone: 'info' },
}

export function InboxPage() {
  const {
    status,
    inboxItems,
    inboxUnreadCount,
    dismissInboxItem,
    markAllInboxRead,
    openComposer,
    reload,
  } = useProjects()
  const [nowRef, setNowRef] = useState(() => new Date())

  useEffect(() => {
    const timer = window.setInterval(() => setNowRef(new Date()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  if (status === 'loading' && inboxItems.length === 0) {
    return (
      <div className="animate-fade">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="mt-3 h-8 w-40" />
        <Skeleton className="mt-6 h-56 rounded-card" />
      </div>
    )
  }

  if (status === 'error' && inboxItems.length === 0) {
    return (
      <Card className="mx-auto mt-8 max-w-md p-8 text-center sm:mt-16">
        <h2 className="text-[16px] font-semibold">Inbox didn&apos;t load</h2>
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

  return (
    <div className="animate-rise">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
            Projects
          </p>
          <h1 className="mt-2 text-[28px] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[32px]">
            Inbox
          </h1>
          <p className="mt-2 max-w-md text-[13px] leading-relaxed text-ink-soft">
            {inboxUnreadCount === 0
              ? 'All caught up across your projects.'
              : `${inboxUnreadCount} unread ${inboxUnreadCount === 1 ? 'reminder' : 'reminders'} across due dates, mentions, and assignments.`}
          </p>
        </div>

        <button
          type="button"
          disabled={inboxUnreadCount === 0}
          onClick={markAllInboxRead}
          className="inline-flex h-[38px] items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink disabled:cursor-not-allowed disabled:opacity-45"
        >
          <CheckCheck className="size-4" strokeWidth={2} aria-hidden="true" />
          Mark all read
        </button>
      </header>

      <Card className="mt-6">
        {inboxItems.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title="Inbox is clear"
            description="Assignments, due reminders, comments, and @mentions on your tasks appear here automatically."
          />
        ) : (
          <ul className="divide-y divide-line/60 px-3 py-2">
            {inboxItems.map((item) => {
              const meta = kindMeta[item.kind]
              const Icon =
                item.kind === 'comment' || item.kind === 'mention'
                  ? MessageSquare
                  : item.kind === 'team'
                    ? UserPlus
                    : Bell

              return (
                <li
                  key={item.id}
                  className={cn(
                    'flex items-start justify-between gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-soft/50',
                    item.unread && 'bg-accent-soft/25',
                  )}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span
                      className={cn(
                        'mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg',
                        item.unread ? 'bg-accent-soft text-accent-ink' : 'bg-soft text-muted',
                      )}
                    >
                      <Icon className="size-4" strokeWidth={1.9} aria-hidden="true" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {item.unread ? (
                          <span className="size-2 shrink-0 rounded-full bg-accent" aria-label="Unread" />
                        ) : null}
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                        {item.taskId ? (
                          <button
                            type="button"
                            onClick={() => openComposer({ taskId: item.taskId ?? undefined })}
                            className="min-w-0 truncate text-left text-[13px] font-semibold text-ink hover:text-accent-ink"
                          >
                            {item.title}
                          </button>
                        ) : (
                          <Link
                            to={`/projects/board?project=${item.projectId}`}
                            className="min-w-0 truncate text-[13px] font-semibold text-ink hover:text-accent-ink"
                          >
                            {item.title}
                          </Link>
                        )}
                      </div>
                      <p className="mt-1 break-words text-[12px] leading-relaxed text-ink-soft">
                        {item.detail}
                      </p>
                      <p className="mt-1 text-[10.5px] text-muted">
                        {formatRelativeActivityTime(item.timestamp, nowRef) || 'Today'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => dismissInboxItem(item.id)}
                    aria-label={`Dismiss ${item.title}`}
                    title="Dismiss"
                    className="grid size-7 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-soft hover:text-ink"
                  >
                    <X className="size-3.5" strokeWidth={2} aria-hidden="true" />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </Card>
    </div>
  )
}
