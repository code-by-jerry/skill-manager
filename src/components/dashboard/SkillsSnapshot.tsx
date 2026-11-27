import { ArrowUpRight, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Skill } from '../../data/types'
import { Card } from '../ui/card'
import { EmptyState } from '../ui/empty-state'
import { ProgressBar } from '../ui/progress'

export function SkillsSnapshot({ skills }: { skills: Skill[] }) {
  return (
    <Card className="flex h-full flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold tracking-[-0.015em]">Skills snapshot</h2>
          <p className="mt-1 text-[12.5px] text-muted">Where your hours are going.</p>
        </div>
        <Link
          to="/skills"
          className="inline-flex shrink-0 items-center gap-1 rounded-lg px-1.5 py-1 text-[11.5px] font-medium text-muted transition-colors hover:text-accent-ink"
        >
          All skills
          <ArrowUpRight className="size-3" aria-hidden="true" />
        </Link>
      </div>

      {skills.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No skills yet"
          description="Add a skill and link the things you study to it."
          className="flex-1"
        />
      ) : (
        <ul className="mt-5 flex flex-1 flex-col justify-between gap-4">
          {skills.map((skill) => (
            <li key={skill.id}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate text-[13px] font-medium text-ink">{skill.name}</span>
                <span className="shrink-0 text-[11px] tabular-nums text-muted">
                  {skill.progress}%
                </span>
              </div>
              <ProgressBar
                value={skill.progress}
                size="sm"
                className="mt-1.5"
                label={`${skill.name} progress`}
              />
              <div className="mt-1.5 flex items-center justify-between gap-2 text-[10.5px] text-muted">
                <span>{skill.level}</span>
                <span className="tabular-nums">{skill.hoursInvested}h invested</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
