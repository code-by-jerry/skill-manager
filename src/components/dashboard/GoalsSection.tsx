import { PencilLine, Plus, Target, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { GoalSummary, Skill, StudyGoalDraft } from '../../data/types'
import { formatTargetDate } from '../../lib/format'
import { useComposer } from '../../store/composer-context'
import { useStudy } from '../../store/study-context'
import { GoalDialog } from '../skills/GoalDialog'
import { ActionMenu } from '../ui/action-menu'
import { Badge } from '../ui/badge'
import { Card } from '../ui/card'
import { ConfirmDialog } from '../ui/confirm-dialog'
import { EmptyState } from '../ui/empty-state'
import { ProgressBar } from '../ui/progress'

export function GoalsSection({ goals, skills }: { goals: GoalSummary[]; skills: Skill[] }) {
  const { saveGoal, deleteGoal } = useStudy()
  const { notify } = useComposer()
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<GoalSummary | null>(null)
  const [deleting, setDeleting] = useState<GoalSummary | null>(null)

  const handleSave = (draft: StudyGoalDraft) => {
    const goalId = editing?.id
    saveGoal(draft, goalId)
    notify(goalId ? 'Goal updated.' : `${draft.title.trim()} added as a goal.`)
    setCreating(false)
    setEditing(null)
  }

  const handleDelete = () => {
    if (!deleting) return
    deleteGoal(deleting.id)
    notify('Goal removed. Your skills are untouched.')
    setDeleting(null)
  }

  return (
    <>
      <Card className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold tracking-[-0.015em]">Goals</h2>
            <p className="mt-1 text-[12.5px] text-muted">
              The roles you&apos;re building toward — each one groups the skills that get you there.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl border border-line px-2.5 text-[11.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
          >
            <Plus className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
            New goal
          </button>
        </div>

        {goals.length === 0 ? (
          <EmptyState
            icon={Target}
            title="No goals yet"
            description="Name the role you want — a goal shows how your skills add up to it."
            action={
              <button
                type="button"
                onClick={() => setCreating(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-[12.5px] font-medium text-white transition-colors hover:bg-accent-hover dark:text-[#15132e]"
              >
                <Plus className="size-3.5" strokeWidth={2.3} aria-hidden="true" />
                Add your first goal
              </button>
            }
            className="py-6"
          />
        ) : (
          <ul className="mt-4 grid gap-3 md:grid-cols-2">
            {goals.map((goal) => {
              const milestonePct =
                goal.milestonesTotal > 0
                  ? (goal.milestonesDone / goal.milestonesTotal) * 100
                  : 0

              return (
                <li
                  key={goal.id}
                  className="rounded-xl border border-line bg-canvas/40 p-4 transition-colors duration-200 hover:border-line-strong"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-[13.5px] font-semibold tracking-[-0.01em] text-ink">
                        {goal.title}
                      </h3>
                      <p className="mt-0.5 text-[10.5px] text-muted">
                        Target {formatTargetDate(goal.targetDate)}
                        <span aria-hidden="true"> · </span>
                        {goal.skills.length} {goal.skills.length === 1 ? 'skill' : 'skills'}
                      </p>
                    </div>
                    <ActionMenu
                      label={`Actions for ${goal.title}`}
                      align="right"
                      actions={[
                        {
                          label: 'Edit goal',
                          icon: PencilLine,
                          onSelect: () => setEditing(goal),
                        },
                        {
                          label: 'Delete goal',
                          icon: Trash2,
                          tone: 'danger',
                          onSelect: () => setDeleting(goal),
                        },
                      ]}
                    />
                  </div>

                  {goal.description ? (
                    <p className="mt-2 line-clamp-2 text-[12px] leading-relaxed text-ink-soft">
                      {goal.description}
                    </p>
                  ) : null}

                  <div className="mt-3 flex items-baseline justify-between gap-2">
                    <span className="text-[11px] text-muted">Overall progress</span>
                    <span className="text-[12px] font-semibold tabular-nums text-ink">
                      {goal.progress}%
                    </span>
                  </div>
                  <ProgressBar
                    value={goal.progress}
                    size="sm"
                    className="mt-1.5"
                    label={`${goal.title} progress`}
                  />

                  <div className="mt-3 flex items-baseline justify-between gap-2">
                    <span className="text-[10.5px] text-muted">Milestones</span>
                    <span className="text-[10.5px] tabular-nums text-muted">
                      {goal.milestonesDone} of {goal.milestonesTotal}
                    </span>
                  </div>
                  <ProgressBar
                    value={milestonePct}
                    size="sm"
                    tone="success"
                    className="mt-1.5"
                    label={`${goal.title} milestones`}
                  />

                  <div className="mt-3 flex flex-wrap gap-1">
                    {goal.skills.map((skill) => (
                      <Badge key={skill.id} tone="neutral">
                        {skill.name}
                      </Badge>
                    ))}
                    {goal.skills.length === 0 ? (
                      <span className="text-[11px] text-muted">
                        No skills linked yet — edit the goal to add some.
                      </span>
                    ) : null}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      {creating || editing ? (
        <GoalDialog
          goal={editing ?? undefined}
          skills={skills}
          onClose={() => {
            setCreating(false)
            setEditing(null)
          }}
          onSave={handleSave}
        />
      ) : null}

      {deleting ? (
        <ConfirmDialog
          title="Delete this goal?"
          description={`"${deleting.title}" will be removed. Its skills and milestones stay exactly where they are.`}
          onConfirm={handleDelete}
          onCancel={() => setDeleting(null)}
        />
      ) : null}
    </>
  )
}
