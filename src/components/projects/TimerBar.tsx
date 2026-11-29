import { Square, Timer, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { formatStopwatch } from '../../lib/projects/time-utils'
import { useProjects } from '../../store/projects-context'

export function TimerBar() {
  const { runningTimer, timerBusy, stopActiveTimer, discardActiveTimer, openComposer } =
    useProjects()
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    if (!runningTimer) return
    const tick = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => window.clearInterval(tick)
  }, [runningTimer])

  if (!runningTimer) return null

  const startMs = new Date(runningTimer.startedAt).getTime()
  const elapsedMs = Number.isFinite(startMs) ? Math.max(0, nowMs - startMs) : 0

  return (
    <div
      role="region"
      aria-label="Running task timer"
      className="sticky top-[57px] z-20 border-b border-accent/25 bg-accent-soft/80 px-4 py-2 backdrop-blur-md sm:px-7 lg:top-0 lg:px-10"
    >
      <div className="mx-auto flex max-w-[1100px] flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => openComposer({ taskId: runningTimer.taskId })}
          className="flex min-w-0 flex-1 items-center gap-2 text-left transition-opacity hover:opacity-80"
        >
          <span className="relative flex size-2.5 shrink-0 items-center justify-center">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-accent" />
          </span>
          <Timer className="size-3.5 shrink-0 text-accent-ink" strokeWidth={2} aria-hidden="true" />
          {runningTimer.taskCode ? (
            <span className="shrink-0 font-mono text-[11px] font-semibold text-accent-ink">
              {runningTimer.taskCode}
            </span>
          ) : null}
          <span className="truncate text-[12.5px] font-medium text-ink">
            {runningTimer.taskTitle}
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-2">
          <span className="font-mono text-[12.5px] font-semibold tabular-nums text-accent-ink">
            {formatStopwatch(elapsedMs)}
          </span>
          <button
            type="button"
            disabled={timerBusy}
            onClick={() => void stopActiveTimer()}
            className="inline-flex h-7 items-center gap-1 rounded-lg bg-accent px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-50 dark:text-canvas"
          >
            <Square className="size-2.5 fill-current" aria-hidden="true" />
            Stop
          </button>
          <button
            type="button"
            disabled={timerBusy}
            onClick={() => void discardActiveTimer()}
            aria-label="Discard running timer"
            title="Discard running timer"
            className="grid size-7 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-danger-soft hover:text-danger disabled:opacity-40"
          >
            <Trash2 className="size-3.5" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  )
}
