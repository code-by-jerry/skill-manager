import { AlertTriangle, Bell, CalendarClock, CheckCheck, FolderKanban, Inbox, Landmark, MessageSquare, Repeat, UserPlus, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '../../components/ui/badge'
import { Card } from '../../components/ui/card'
import { EmptyState } from '../../components/ui/empty-state'
import { Skeleton } from '../../components/ui/skeleton'
import { cn } from '../../lib/cn'
import { formatShortDate } from '../../lib/format'
import { upcomingEmis } from '../../lib/money/aggregate'
import { formatMoney } from '../../lib/money/format'
import { canMarkLoanEmiPaid, isRecurringDue } from '../../lib/money/loans'
import { entryLabel } from '../../lib/money/meta'
import type { InboxItemKind } from '../../lib/projects/reports-utils'
import { formatRelativeActivityTime } from '../../lib/projects/task-utils'
import { useAuth } from '../../store/auth-context'
import { useClock } from '../../store/clock-context'
import { useOptionalMoney } from '../../store/money-context'
import { useProjects } from '../../store/projects-context'

const kindMeta: Record<InboxItemKind, { label: string; tone: 'danger' | 'warning' | 'info' | 'accent' | 'neutral' }> = {
  overdue: { label: 'Overdue', tone: 'danger' },
  due: { label: 'Due soon', tone: 'warning' },
  upcoming: { label: 'This week', tone: 'info' },
  'project-due': { label: 'Project line-up', tone: 'accent' },
  blocked: { label: 'Blocked', tone: 'danger' },
  mention: { label: 'Mention', tone: 'accent' },
  comment: { label: 'Comment', tone: 'info' },
  assigned: { label: 'Assigned', tone: 'accent' },
  status: { label: 'Status', tone: 'neutral' },
  team: { label: 'Team', tone: 'info' },
}

export function InboxPage() {
  const { isFullUser } = useAuth()
  const { todayDate } = useClock()
  const money = useOptionalMoney()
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

  const moneyLoans = useMemo(() => (isFullUser && money ? money.loans : []), [isFullUser, money])
  const moneyEntries = useMemo(() => (isFullUser && money ? money.entries : []), [isFullUser, money])
  const moneyRecurring = useMemo(
    () => (isFullUser && money ? money.recurring : []),
    [isFullUser, money],
  )

  const dueEmis = useMemo(
    () =>
      upcomingEmis(moneyLoans, 7, todayDate).filter((item) => {
        const loan = moneyLoans.find((l) => l.id === item.loanId)
        return loan ? canMarkLoanEmiPaid(loan, moneyEntries, todayDate) : false
      }),
    [moneyLoans, moneyEntries, todayDate],
  )
  const dueRecurring = useMemo(
    () => moneyRecurring.filter((item) => isRecurringDue(item, todayDate)),
    [moneyRecurring, todayDate],
  )
  const hasMoneyDues = dueEmis.length > 0 || dueRecurring.length > 0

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

      {hasMoneyDues ? (
        <Card className="mt-6 border-accent/30 bg-accent-soft/20 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[13px] font-semibold text-ink">
                Money dues · {dueEmis.length + dueRecurring.length} needing confirmation
              </p>
              <p className="text-[11.5px] text-ink-soft">
                Upcoming EMIs (next 7 days) and recurring bills due this month.
              </p>
            </div>
            <Link
              to="/money"
              className="inline-flex h-8 items-center rounded-lg border border-line bg-surface px-2.5 text-[11.5px] font-medium text-ink-soft hover:text-ink"
            >
              Open Money
            </Link>
          </div>
          <ul className="mt-3 divide-y divide-line/60 rounded-xl border border-line/70 bg-surface/90">
            {dueEmis.map((emi) => (
              <li
                key={`emi-${emi.loanId}`}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent-ink">
                    <Landmark className="size-3.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-medium text-ink">{emi.label}</p>
                    <p className="text-[11px] text-muted">
                      {emi.daysAway < 0
                        ? `${Math.abs(emi.daysAway)}d overdue`
                        : emi.daysAway === 0
                          ? 'EMI due today'
                          : `EMI due ${formatShortDate(emi.dueDate)}`}
                      {' · '}
                      {formatMoney(emi.amount)}
                    </p>
                  </div>
                </div>
                <Link
                  to="/money/loans"
                  className="inline-flex h-7 items-center rounded-lg bg-accent px-2.5 text-[11.5px] font-semibold text-white hover:bg-accent-hover dark:text-canvas"
                >
                  Pay EMI
                </Link>
              </li>
            ))}
            {dueRecurring.map((rec) => (
              <li
                key={`rec-${rec.id}`}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-warning-soft text-warning">
                    <Repeat className="size-3.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-medium text-ink">
                      {rec.note || entryLabel(rec.kind, rec.category)}
                    </p>
                    <p className="text-[11px] text-muted">
                      Recurring · Day {rec.dayOfMonth} · {formatMoney(rec.amount)}
                    </p>
                  </div>
                </div>
                <Link
                  to="/money"
                  className="inline-flex h-7 items-center rounded-lg border border-line bg-surface px-2.5 text-[11.5px] font-medium text-ink-soft hover:text-ink"
                >
                  Review
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Card className="mt-6">
        {inboxItems.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title="Inbox is clear"
            description="Task dues (next 7 days), project deadlines, blocked tasks, comments, and @mentions appear here automatically."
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
                    : item.kind === 'project-due'
                      ? FolderKanban
                      : item.kind === 'blocked'
                        ? AlertTriangle
                        : item.kind === 'upcoming'
                          ? CalendarClock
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
