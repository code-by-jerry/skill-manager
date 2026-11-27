import { CalendarClock, ListChecks, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { cn } from '../../lib/cn'
import type { FocusTask, Skill } from '../../data/types'
import { formatDuration } from '../../lib/format'
import { useStudy } from '../../store/study-context'
import { Card, CardHeader } from '../ui/card'
import { Checkbox } from '../ui/checkbox'
import { EmptyState } from '../ui/empty-state'
import { ProgressBar } from '../ui/progress'

export function TodaysFocus({ tasks, skills }: { tasks: FocusTask[]; skills: Skill[] }) {
  const { toggleFocusTask } = useStudy()
  const skillNames = new Map(skills.map((skill) => [skill.id, skill.name]))

  const done = tasks.filter((task) => task.done).length
  const remainingMinutes = tasks
    .filter((task) => !task.done)
    .reduce((total, task) => total + task.estimatedMinutes, 0)
  const allDone = tasks.length > 0 && done === tasks.length
  const progress = tasks.length ? (done / tasks.length) * 100 : 0

  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <CardHeader
        title="Today's focus"
        description={
          allDone ? 'That is the whole list. Nicely done.' : 'Small steps, chosen for momentum.'
        }
        action={
          <span className="rounded-full bg-soft px-2.5 py-1 text-[11px] font-medium tabular-nums text-ink-soft">
            {done}/{tasks.length}
          </span>
        }
      />

      <div className="px-5 pt-3.5">
        <ProgressBar value={progress} label="Today's focus progress" size="sm" />
      </div>

      {tasks.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title="Nothing planned yet"
          description="Add three small tasks and today takes care of itself."
          className="flex-1"
        />
      ) : (
        <ul className="mt-2 divide-y divide-line/60">
          {tasks.map((task) => (
            <li key={task.id}>
              <div className="group flex items-start gap-3 px-5 py-3 transition-colors duration-200 hover:bg-soft/50">
                <Checkbox
                  checked={task.done}
                  onChange={() => toggleFocusTask(task.id)}
                  label={`${task.done ? 'Unmark' : 'Mark'} "${task.title}" as ${task.done ? 'not done' : 'done'}`}
                  className="mt-[1px]"
                />
                <div className="min-w-0 flex-1">
                  <p
                    className={cn(
                      'text-[13.5px] leading-snug transition-colors duration-200',
                      task.done
                        ? 'text-muted line-through decoration-line-strong'
                        : 'text-ink group-hover:text-ink',
                    )}
                  >
                    {task.title}
                  </p>
                  <div className="mt-1 flex items-center gap-1.5 text-[11px] text-muted">
                    <span>{skillNames.get(task.skillId) ?? 'General'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatDuration(task.estimatedMinutes)}</span>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-auto flex items-center justify-between gap-3 border-t border-line/70 px-5 py-3.5">
        {allDone ? (
          <p className="flex items-center gap-1.5 text-[12px] font-medium text-success">
            <Sparkles className="size-3.5" aria-hidden="true" />
            All done — enjoy the quiet win.
          </p>
        ) : (
          <p className="text-[12px] text-muted">
            {formatDuration(remainingMinutes)} left
            <span className="mx-1.5 text-line-strong" aria-hidden="true">
              ·
            </span>
            <span className="inline-flex items-center gap-1">
              <CalendarClock className="size-3" aria-hidden="true" />
              {tasks.length - done} to go
            </span>
          </p>
        )}
        <Link
          to="/learning"
          className="text-[11.5px] font-medium text-muted transition-colors hover:text-accent-ink"
        >
          Open board
        </Link>
      </div>
    </Card>
  )
}
