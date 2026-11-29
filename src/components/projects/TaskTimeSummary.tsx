import { AlertTriangle, Clock, Play, Plus, Square } from 'lucide-react'
import { useEffect, useState } from 'react'
import { projectsApi } from '../../data/projects/repository'
import type { Project, ProjectTask, ProjectTimeEntry } from '../../data/projects/types'
import { cn } from '../../lib/cn'
import { formatDuration } from '../../lib/format'
import { isProjectManager } from '../../lib/projects/shared'
import { summarizeTaskTime } from '../../lib/projects/time-utils'
import { useAuth } from '../../store/auth-context'
import { useProjects } from '../../store/projects-context'
import { ProgressBar } from '../ui/progress'
import { TimeEntryDialog } from './TimeEntryDialog'

export function TaskTimeSummary({
  task,
  project,
}: {
  task: ProjectTask
  project?: Project
}) {
  const { user } = useAuth()
  const { projects, tasks, runningTimer, timerBusy, startTaskTimer } = useProjects()
  const [entries, setEntries] = useState<ProjectTimeEntry[]>([])
  const [logOpen, setLogOpen] = useState(false)

  const managerView = isProjectManager(project, user?.email, user?.uid)

  useEffect(() => {
    const unsubscribe = projectsApi.timeEntries.subscribeForTask(
      task.projectId,
      task.id,
      managerView,
      (loaded) => setEntries(loaded),
      () => {},
    )
    return () => {
      unsubscribe()
    }
  }, [task.projectId, task.id, managerView])

  const loggedMinutes = entries.reduce((sum, entry) => sum + entry.minutes, 0)
  const summary = summarizeTaskTime(loggedMinutes, task.estimateMinutes)
  const isRunning = runningTimer?.taskId === task.id

  return (
    <div className="mt-3.5 rounded-xl border border-line bg-canvas/50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-ink-soft">
          <Clock className="size-3.5 text-muted" strokeWidth={2} aria-hidden="true" />
          <span>Time logged</span>
          <span className="font-semibold tabular-nums text-ink">
            {summary.loggedMinutes > 0 ? formatDuration(summary.loggedMinutes) : '0m'}
          </span>
          {summary.estimateMinutes ? (
            <span className="text-muted">of {formatDuration(summary.estimateMinutes)}</span>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={timerBusy}
            onClick={() => void startTaskTimer(task)}
            className={cn(
              'inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[11px] font-medium transition-colors',
              isRunning
                ? 'border-accent/40 bg-accent-soft text-accent-ink'
                : 'border-line bg-surface text-ink-soft hover:bg-soft hover:text-ink',
            )}
          >
            {isRunning ? (
              <>
                <Square className="size-2.5 fill-current" aria-hidden="true" />
                Stop
              </>
            ) : (
              <>
                <Play className="size-2.5 fill-current" aria-hidden="true" />
                Start timer
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setLogOpen(true)}
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-line bg-surface px-2 text-[11px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
          >
            <Plus className="size-3" strokeWidth={2.2} aria-hidden="true" />
            Log
          </button>
        </div>
      </div>

      {summary.percentOfEstimate !== null ? (
        <div className="mt-2">
          <ProgressBar
            value={summary.percentOfEstimate}
            size="sm"
            tone={summary.isOverEstimate ? 'danger' : 'accent'}
            label="Time logged vs estimate"
          />
        </div>
      ) : null}

      {summary.isOverEstimate ? (
        <p className="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-warning">
          <AlertTriangle className="size-3 shrink-0" strokeWidth={2} aria-hidden="true" />
          Over estimate by {formatDuration(summary.overByMinutes)}
        </p>
      ) : null}

      {logOpen ? (
        <TimeEntryDialog
          projects={projects}
          tasks={tasks}
          defaultTaskId={task.id}
          onClose={() => setLogOpen(false)}
        />
      ) : null}
    </div>
  )
}
