import { ArrowUpRight, CalendarClock } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Skill } from '../../data/types'
import { formatTargetDate } from '../../lib/format'
import { skillLevelTone, type SkillSummary } from '../../lib/skills'
import { Badge } from '../ui/badge'
import { ProgressRing } from '../ui/progress-ring'

export function SkillCard({ skill, summary }: { skill: Skill; summary: SkillSummary }) {
  return (
    <Link
      to={`/skills/${skill.id}`}
      aria-label={`Open ${skill.name}`}
      className="group flex flex-col rounded-card border border-line bg-surface p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lift"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-[15px] font-semibold tracking-[-0.015em] text-ink">
            {skill.name}
          </h3>
          <Badge tone={skillLevelTone[skill.level]} className="mt-2">
            {skill.level}
          </Badge>
        </div>
        <ProgressRing value={skill.progress} label={`${skill.name} progress`} />
      </div>

      <p className="mt-3 line-clamp-2 min-h-[34px] text-[12.5px] leading-relaxed text-ink-soft">
        {skill.goal}
      </p>

      <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-line/70 pt-3">
        <div>
          <dt className="text-[10.5px] text-muted">Hours</dt>
          <dd className="mt-0.5 text-[13px] font-semibold tabular-nums">{skill.hoursInvested}h</dd>
        </div>
        <div>
          <dt className="text-[10.5px] text-muted">Finished</dt>
          <dd className="mt-0.5 text-[13px] font-semibold tabular-nums">{summary.completed}</dd>
        </div>
        <div>
          <dt className="text-[10.5px] text-muted">Milestones</dt>
          <dd className="mt-0.5 text-[13px] font-semibold tabular-nums">
            {summary.milestonesDone}/{summary.milestonesTotal}
          </dd>
        </div>
      </dl>

      <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <CalendarClock className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
          {formatTargetDate(skill.targetDate)}
        </span>
        <span className="inline-flex items-center gap-1 text-ink-soft opacity-0 transition-opacity duration-200 group-hover:opacity-100">
          Open
          <ArrowUpRight className="size-3" strokeWidth={2} aria-hidden="true" />
        </span>
      </div>
    </Link>
  )
}
