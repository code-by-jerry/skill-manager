import { CircleCheck, Clock, Flame, Layers } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '../../lib/cn'
import type { DashboardStats, UserSettings } from '../../data/types'
import { Card } from '../ui/card'

type Tone = 'accent' | 'success' | 'warning' | 'info'

const toneStyles: Record<Tone, string> = {
  accent: 'bg-accent-soft text-accent',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  info: 'bg-info-soft text-info',
}

interface Stat {
  label: string
  value: string
  unit: string
  note: string
  icon: LucideIcon
  tone: Tone
}

function StatCard({ stat }: { stat: Stat }) {
  const Icon = stat.icon

  return (
    <Card className="group p-4 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lift sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[12px] font-medium leading-snug text-muted">{stat.label}</span>
        <span
          className={cn(
            'grid size-7 shrink-0 place-items-center rounded-lg transition-transform duration-300 group-hover:scale-105',
            toneStyles[stat.tone],
          )}
        >
          <Icon className="size-[15px]" strokeWidth={1.9} aria-hidden="true" />
        </span>
      </div>
      <div className="mt-3.5 flex items-baseline gap-1.5">
        <span className="text-[26px] font-semibold leading-none tracking-[-0.035em] tabular-nums sm:text-[28px]">
          {stat.value}
        </span>
        <span className="text-[12px] font-medium text-muted">{stat.unit}</span>
      </div>
      <p className="mt-2 text-[11px] leading-snug text-muted">{stat.note}</p>
    </Card>
  )
}

export function StatCards({
  stats,
  settings,
}: {
  stats: DashboardStats
  settings: UserSettings
}) {
  const goalPct = Math.round((stats.hoursThisWeek / settings.weeklyGoalHours) * 100)
  const delta = stats.completedDelta

  const items: Stat[] = [
    {
      label: 'Completed this week',
      value: String(stats.completedThisWeek),
      unit: stats.completedThisWeek === 1 ? 'item' : 'items',
      note:
        delta === 0
          ? 'On par with last week'
          : `${delta > 0 ? '+' : ''}${delta} vs last week`,
      icon: CircleCheck,
      tone: 'success',
    },
    {
      label: 'Current streak',
      value: String(stats.streakDays),
      unit: 'days',
      note: `Best run: ${stats.bestStreakDays} days`,
      icon: Flame,
      tone: 'warning',
    },
    {
      label: 'Studied this week',
      value: stats.hoursThisWeek.toFixed(1),
      unit: 'hours',
      note: `${goalPct}% of your ${settings.weeklyGoalHours}h goal`,
      icon: Clock,
      tone: 'accent',
    },
    {
      label: 'In progress',
      value: String(stats.inProgress),
      unit: 'items',
      note: 'Finish one before starting three',
      icon: Layers,
      tone: 'info',
    },
  ]

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {items.map((stat) => (
        <StatCard key={stat.label} stat={stat} />
      ))}
    </div>
  )
}
