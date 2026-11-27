import { ArrowUpRight, BookOpen } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { LearningItem, Skill } from '../../data/types'
import { formatDuration } from '../../lib/format'
import { itemTypeMeta } from '../../lib/item-meta'
import { Card } from '../ui/card'
import { EmptyState } from '../ui/empty-state'
import { ProgressBar } from '../ui/progress'

export function ContinueLearning({
  items,
  skills,
}: {
  items: LearningItem[]
  skills: Skill[]
}) {
  const skillNames = new Map(skills.map((skill) => [skill.id, skill.name]))

  return (
    <Card className="flex h-full flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold tracking-[-0.015em]">Continue learning</h2>
          <p className="mt-1 text-[12.5px] text-muted">Pick up exactly where you stopped.</p>
        </div>
        <Link
          to="/learning"
          className="inline-flex shrink-0 items-center gap-1 rounded-lg px-1.5 py-1 text-[11.5px] font-medium text-muted transition-colors hover:text-accent-ink"
        >
          View all
          <ArrowUpRight className="size-3" aria-hidden="true" />
        </Link>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="Nothing in progress"
          description="Start something small from your Up Next list."
          className="flex-1"
        />
      ) : (
        <div className="mt-4 grid auto-cols-[82%] grid-flow-col gap-3 overflow-x-auto pb-1 no-scrollbar snap-x snap-mandatory sm:auto-cols-[46%] xl:auto-cols-[31.5%]">
          {items.map((item) => {
            const meta = itemTypeMeta[item.type]
            const Icon = meta.icon
            const remaining = Math.max(item.estimatedMinutes - item.timeSpentMinutes, 0)

            return (
              <Link
                key={item.id}
                to="/learning"
                className="group flex snap-start flex-col rounded-xl border border-line bg-canvas/60 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:bg-surface hover:shadow-card"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted">
                    <Icon className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
                    {meta.label}
                  </span>
                  <ArrowUpRight
                    className="size-3.5 text-muted opacity-0 transition-opacity duration-200 group-hover:opacity-100"
                    aria-hidden="true"
                  />
                </div>

                <p className="mt-2.5 line-clamp-2 min-h-[34px] text-[13.5px] font-medium leading-snug text-ink">
                  {item.title}
                </p>

                <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-muted">
                  <span className="truncate">{skillNames.get(item.skillId) ?? 'General'}</span>
                  <span className="tabular-nums text-ink-soft">{item.progress}%</span>
                </div>
                <ProgressBar
                  value={item.progress}
                  size="sm"
                  className="mt-1.5"
                  label={`${item.title} progress`}
                />
                <p className="mt-2.5 text-[10.5px] text-muted">
                  {remaining > 0 ? `${formatDuration(remaining)} left` : 'Ready to wrap up'}
                </p>
              </Link>
            )
          })}
        </div>
      )}
    </Card>
  )
}
