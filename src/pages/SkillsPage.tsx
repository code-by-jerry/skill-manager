import { Info, Plus, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import { AddSkillDialog } from '../components/skills/AddSkillDialog'
import { SkillCard } from '../components/skills/SkillCard'
import { SkillsSkeleton } from '../components/skills/SkillsSkeleton'
import { Card } from '../components/ui/card'
import { EmptyState } from '../components/ui/empty-state'
import type { Skill, SkillDraft } from '../data/types'
import { summarizeSkill } from '../lib/skills'
import { useComposer } from '../store/composer-context'
import { useStudy } from '../store/study-context'

const NO_SKILLS: Skill[] = []

export function SkillsPage() {
  const { status, dashboard, items, milestones, reload, addSkill } = useStudy()
  const { notify } = useComposer()
  const [adding, setAdding] = useState(false)

  const skills = dashboard?.skills ?? NO_SKILLS
  const summaries = useMemo(
    () =>
      new Map(
        skills.map((skill) => [skill.id, summarizeSkill(skill.id, items, milestones)]),
      ),
    [skills, items, milestones],
  )

  if (status === 'loading' && skills.length === 0) return <SkillsSkeleton />

  if (status === 'error' && skills.length === 0) {
    return (
      <Card className="mx-auto mt-8 max-w-md p-8 text-center sm:mt-16">
        <span className="mx-auto grid size-11 place-items-center rounded-2xl bg-danger-soft text-danger">
          <Info className="size-5" strokeWidth={1.9} aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-[16px] font-semibold tracking-[-0.01em]">
          Your skills didn&apos;t load
        </h2>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
          The mock data source stayed quiet. Nothing is lost — try once more.
        </p>
        <button
          type="button"
          onClick={reload}
          className="mt-5 inline-flex h-9 items-center justify-center rounded-xl bg-accent px-4 text-[13px] font-medium text-white transition-colors duration-200 hover:bg-accent-hover dark:text-[#15132e]"
        >
          Try again
        </button>
      </Card>
    )
  }

  const hours = Math.round(skills.reduce((total, skill) => total + skill.hoursInvested, 0))
  const milestonesDone = skills.reduce(
    (total, skill) => total + (summaries.get(skill.id)?.milestonesDone ?? 0),
    0,
  )
  const milestonesTotal = skills.reduce(
    (total, skill) => total + (summaries.get(skill.id)?.milestonesTotal ?? 0),
    0,
  )

  const summary =
    skills.length === 0
      ? 'A skill is just a direction — add one and link what you study to it.'
      : `${skills.length} skills · ${hours}h invested · ${milestonesDone} of ${milestonesTotal} milestones complete.`

  const handleSave = (draft: SkillDraft) => {
    addSkill(draft)
    setAdding(false)
    notify(`${draft.name.trim()} added. Link an item to it whenever you're ready.`)
  }

  return (
    <div className="animate-rise">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
            Workspace
          </p>
          <h1 className="mt-2 text-[28px] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[32px]">
            Skills
          </h1>
          <p className="mt-2 max-w-md text-[13px] leading-relaxed text-ink-soft">{summary}</p>
        </div>

        <button
          type="button"
          onClick={() => setAdding(true)}
          className="inline-flex h-[38px] items-center gap-2 rounded-xl bg-accent px-3.5 text-[12.5px] font-semibold text-white shadow-card transition-colors duration-200 hover:bg-accent-hover dark:text-[#15132e]"
        >
          <Plus className="size-4" strokeWidth={2.3} aria-hidden="true" />
          Add skill
        </button>
      </header>

      <div className="mt-7">
        {skills.length === 0 ? (
          <Card>
            <EmptyState
              icon={Sparkles}
              title="No skills yet — start with one"
              description="Add the skill you're working on now. Everything you learn can be linked to it later."
              action={
                <button
                  type="button"
                  onClick={() => setAdding(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-[12.5px] font-medium text-white transition-colors hover:bg-accent-hover dark:text-[#15132e]"
                >
                  <Plus className="size-3.5" strokeWidth={2.3} aria-hidden="true" />
                  Add your first skill
                </button>
              }
            />
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {skills.map((skill) => (
              <SkillCard
                key={skill.id}
                skill={skill}
                summary={
                  summaries.get(skill.id) ?? {
                    items: [],
                    completed: 0,
                    active: 0,
                    milestonesDone: 0,
                    milestonesTotal: 0,
                  }
                }
              />
            ))}
          </div>
        )}
      </div>

      {adding ? <AddSkillDialog onClose={() => setAdding(false)} onSave={handleSave} /> : null}
    </div>
  )
}
