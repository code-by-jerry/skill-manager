import { Info, MessageSquare, Send, Trash2 } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { isPermissionDeniedError, projectsApi } from '../../data/projects/repository'
import type { Project, ProjectTask, TaskActivity } from '../../data/projects/types'
import { cn } from '../../lib/cn'
import { canDeleteActivityComment } from '../../lib/projects/shared'
import {
  extractMentions,
  formatRelativeActivityTime,
  getMemberDisplayName,
  getMemberInitials,
} from '../../lib/projects/task-utils'
import { useAuth } from '../../store/auth-context'
import { useToast } from '../../store/toast-context'
import { Badge } from '../ui/badge'

export function TaskActivityTab({
  task,
  project,
}: {
  task: ProjectTask
  project?: Project
}) {
  const { user } = useAuth()
  const { notify } = useToast()

  const [items, setItems] = useState<TaskActivity[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [commentText, setCommentText] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [nowRef, setNowRef] = useState(() => new Date())

  useEffect(() => {
    const timer = window.setInterval(() => setNowRef(new Date()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    const unsubscribe = projectsApi.activity.subscribeForTask(
      task.projectId,
      task.id,
      (loaded) => {
        setItems(loaded)
        setError(null)
        setNowRef(new Date())
        setLoading(false)
      },
      (err) => {
        setError(
          isPermissionDeniedError(err)
            ? 'You no longer have access to this project.'
            : 'Could not load activity for this task.',
        )
        setLoading(false)
      },
    )

    return () => {
      unsubscribe()
    }
  }, [task.projectId, task.id])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (submitting) return
    const trimmed = commentText.trim()
    if (!trimmed) return

    setSubmitting(true)
    try {
      const mentions = extractMentions(trimmed)
      await projectsApi.activity.addComment(task.projectId, task.id, trimmed, mentions)
      setCommentText('')
    } catch (err) {
      notify(
        isPermissionDeniedError(err)
          ? 'You no longer have permission to comment on this project.'
          : 'Could not post comment. Check your connection and try again.',
        'error',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (entry: TaskActivity) => {
    try {
      await projectsApi.activity.deleteComment(task.projectId, entry.id)
      notify('Comment deleted.')
    } catch (err) {
      notify(
        isPermissionDeniedError(err)
          ? 'Only managers or the comment author can delete comments.'
          : 'Could not delete comment.',
        'error',
      )
    }
  }

  const teamEmails = project?.team.map((m) => m.email) ?? []

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="flex-1 overflow-y-auto px-5 py-4">
        <form onSubmit={(event) => void handleSubmit(event)} className="rounded-xl border border-line bg-canvas/50 p-3">
          <label htmlFor="task-comment-box" className="block text-[11.5px] font-medium text-ink-soft">
            Add a comment
          </label>
          <textarea
            id="task-comment-box"
            rows={2}
            maxLength={500}
            value={commentText}
            onChange={(event) => setCommentText(event.target.value)}
            placeholder={
              teamEmails.length > 0
                ? `Write an update… (@${teamEmails[0]} to mention)`
                : 'Write a quick note or follow-up…'
            }
            className="mt-1.5 w-full resize-none rounded-xl border border-line bg-surface px-3 py-2 text-[12.5px] leading-relaxed text-ink transition-colors placeholder:text-muted/70 focus:border-accent"
          />
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-[10.5px] text-muted">
              Optional <code className="rounded bg-soft px-1">@email</code> mentions
            </span>
            <button
              type="submit"
              disabled={!commentText.trim() || submitting}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent px-3 text-[11.5px] font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40 dark:text-canvas"
            >
              <Send className="size-3" strokeWidth={2.2} aria-hidden="true" />
              {submitting ? 'Posting…' : 'Comment'}
            </button>
          </div>
        </form>

        <p className="mt-3 flex items-start gap-1.5 text-[10.5px] leading-relaxed text-muted">
          <Info className="mt-0.5 size-3 shrink-0" strokeWidth={2} aria-hidden="true" />
          The activity log is a follow-up record, not a tamper-proof audit trail.
        </p>

        {loading ? (
          <div className="mt-4 space-y-2.5" aria-busy="true">
            <div className="h-12 animate-pulse rounded-xl bg-soft" />
            <div className="h-12 animate-pulse rounded-xl bg-soft" />
          </div>
        ) : error ? (
          <p role="alert" className="mt-4 rounded-xl border border-danger/30 bg-danger-soft px-3 py-2.5 text-[12px] text-danger">
            {error}
          </p>
        ) : items.length === 0 ? (
          <div className="mt-6 text-center">
            <MessageSquare className="mx-auto size-5 text-muted/70" strokeWidth={1.8} aria-hidden="true" />
            <p className="mt-2 text-[12px] text-muted">
              No updates recorded for {task.code || 'this task'} yet.
            </p>
          </div>
        ) : (
          <ul className="mt-4 space-y-2.5">
            {items.map((entry) => {
              const isComment = entry.type === 'comment'
              const actorLabel =
                getMemberDisplayName(entry.actorEmail, project?.team) || entry.actorName
              const initials = getMemberInitials(entry.actorEmail, project?.team)
              const canDelete = canDeleteActivityComment(project, entry, user?.email, user?.uid)

              return (
                <li
                  key={entry.id}
                  className={cn(
                    'rounded-xl border px-3 py-2.5 text-[12px]',
                    isComment ? 'border-line bg-surface shadow-card' : 'border-line/60 bg-canvas/40',
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent-soft text-[10px] font-semibold text-accent-ink">
                        {initials || '?'}
                      </span>
                      <span className="truncate font-medium text-ink">{actorLabel}</span>
                      {isComment ? <Badge tone="info">Comment</Badge> : null}
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className="text-[10.5px] text-muted" title={entry.createdAt}>
                        {formatRelativeActivityTime(entry.createdAt, nowRef)}
                      </span>
                      {canDelete ? (
                        <button
                          type="button"
                          onClick={() => void handleDelete(entry)}
                          aria-label="Delete comment"
                          title="Delete comment"
                          className="grid size-6 place-items-center rounded-md text-muted transition-colors hover:bg-danger-soft hover:text-danger"
                        >
                          <Trash2 className="size-3" strokeWidth={2} aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap break-words leading-relaxed text-ink-soft">
                    {entry.summary}
                  </p>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
