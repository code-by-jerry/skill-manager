import { ArrowLeft, Check, Info, ListPlus, PencilLine, Plus, Sparkles, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { MilestoneDialog } from '../components/skills/MilestoneDialog'
import { SkillDialog } from '../components/skills/SkillDialog'
import { ActionMenu } from '../components/ui/action-menu'
import { Badge } from '../components/ui/badge'
import { Card, CardHeader } from '../components/ui/card'
import { ConfirmDialog } from '../components/ui/confirm-dialog'
import { EmptyState } from '../components/ui/empty-state'
import { ProgressBar } from '../components/ui/progress'
import { ProgressRing } from '../components/ui/progress-ring'
import { Skeleton } from '../components/ui/skeleton'
import type { Milestone, MilestoneDraft, SkillDraft } from '../data/types'
import { cn } from '../lib/cn'
import { formatDueDate, formatDuration, formatTargetDate } from '../lib/format'
import { itemTypeMeta, statusMeta } from '../lib/item-meta'
import { skillLevelTone, skillWeeks, summarizeSkill } from '../lib/skills'
import { useClock } from '../store/clock-context'
import { useComposer } from '../store/composer-context'
import { useStudy } from '../store/study-context'

export function SkillDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { todayDate } = useClock()
  const {
    status,
    dashboard,
    items,
    milestones,
    activity,
    reload,
    toggleMilestone,
    saveSkill,
    deleteSkill,
    saveMilestone,
    deleteMilestone,
  } = useStudy()
  const { openComposer, notify } = useComposer()
  const [editingSkill, setEditingSkill] = useState(false)
  const [confirmingSkill, setConfirmingSkill] = useState(false)
  const [milestoneDialog, setMilestoneDialog] = useState<{
    open: boolean
    milestone: Milestone | null
  }>({ open: false, milestone: null })
  const [milestoneToDelete, setMilestoneToDelete] = useState<Milestone | null>(null)

  const skill = dashboard?.skills.find((entry) => entry.id === id) ?? null
  const summary = useMemo(
    () => (skill ? summarizeSkill(skill.id, items, milestones) : null),
    [skill, items, milestones],
  )
  const weeks = useMemo(
    () => (skill ? skillWeeks(skill.id, items, activity, 8, todayDate) : []),
    [skill, items, activity, todayDate],
  )

  if (status === 'loading' && !dashboard) {
    return (
      <div className="animate-fade">
        <Skeleton className="h-3 w-20" />
        <div className="mt-5 flex items-start justify-between gap-4">
          <div className="flex-1">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="mt-3 h-3 w-72" />
            <Skeleton className="mt-2 h-3 w-40" />
          </div>
          <Skeleton className="size-20 rounded-full" />
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-24 rounded-card" />
          ))}
        </div>
        <Skeleton className="mt-6 h-64 rounded-card" />
      </div>
    )
  }

  if (!skill || !summary) {
    return (
      <Card className="mx-auto mt-8 max-w-md sm:mt-16">
        <EmptyState
          icon={Info}
          title={status === 'error' ? "This skill didn't load" : 'That skill moved on'}
          description={
            status === 'error'
              ? 'The mock data source stayed quiet. Nothing is lost — try once more.'
              : 'It may have been renamed or removed. Your other skills are still here.'
          }
          action={
            status === 'error' ? (
              <button
                type="button"
                onClick={reload}
                className="inline-flex h-9 items-center rounded-xl bg-accent px-3.5 text-[12.5px] font-medium text-white transition-colors hover:bg-accent-hover dark:text-[#15132e]"
              >
                Try again
              </button>
            ) : (
              <Link
                to="/skills"
                className="inline-flex h-9 items-center rounded-xl border border-line px-3.5 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
              >
                Back to skills
              </Link>
            )
          }
        />
      </Card>
    )
  }

  const skillMilestones = milestones.filter((milestone) => milestone.skillId === skill.id)
  const maxMinutes = Math.max(60, ...weeks.map((week) => week.minutes))
  const weekTotal = weeks.reduce((total, week) => total + week.minutes, 0)

  const handleSkillSave = (draft: SkillDraft) => {
    saveSkill(draft, skill.id)
    notify('Skill updated.')
    setEditingSkill(false)
  }

  const handleSkillDelete = () => {
    deleteSkill(skill.id)
    notify('Skill deleted. Its items stay in My Learning as General.')
    navigate('/skills')
  }

  const createTaskFromMilestone = (milestone: Milestone) => {
    navigate(`/projects/board?newTask=${milestone.id}`)
  }

  const handleMilestoneSave = (draft: MilestoneDraft) => {
    const milestoneId = milestoneDialog.milestone?.id
    saveMilestone(skill.id, draft, milestoneId)
    notify(milestoneId ? 'Milestone updated.' : 'Milestone added.')
    setMilestoneDialog({ open: false, milestone: null })
  }

  const linked = [...summary.items].sort((a, b) => {
    const order = { 'in-progress': 0, 'up-next': 1, completed: 2, archived: 3 }
    return order[a.status] - order[b.status]
  })

  return (
    <div className="animate-rise">
      <Link
        to="/skills"
        className="inline-flex items-center gap-1.5 rounded-lg text-[12px] font-medium text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-3.5" strokeWidth={2} aria-hidden="true" />
        All skills
      </Link>

      <header className="mt-4 flex flex-wrap items-start justify-between gap-5">
        <div className="min-w-0 max-w-xl">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[28px] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[32px]">
              {skill.name}
            </h1>
            <Badge tone={skillLevelTone[skill.level]}>{skill.level}</Badge>
          </div>
          <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">{skill.goal}</p>
          <p className="mt-3 text-[11.5px] text-muted">
            Target {formatTargetDate(skill.targetDate)}
            <span aria-hidden="true"> · </span>
            {summary.items.length} linked {summary.items.length === 1 ? 'item' : 'items'}
            <span aria-hidden="true"> · </span>
            {skill.hoursInvested}h invested
          </p>
        </div>

        <div className="flex items-start gap-1.5">
          <ProgressRing
            value={skill.progress}
            label={`${skill.name} progress`}
            size={84}
            strokeWidth={5}
            className="[&>span]:text-[13px]"
          />
          <ActionMenu
            label={`Actions for ${skill.name}`}
            actions={[
              { label: 'Edit skill', icon: PencilLine, onSelect: () => setEditingSkill(true) },
              {
                label: 'Delete skill',
                icon: Trash2,
                tone: 'danger',
                onSelect: () => setConfirmingSkill(true),
              },
            ]}
          />
        </div>
      </header>

      <div className="mt-7 grid gap-4 sm:grid-cols-3">
        {[
          { label: 'Hours invested', value: `${skill.hoursInvested}h`, note: 'all time' },
          {
            label: 'Items finished',
            value: summary.completed,
            note: `${summary.active} still open`,
          },
          {
            label: 'Milestones',
            value: `${summary.milestonesDone}/${summary.milestonesTotal}`,
            note: 'complete',
          },
        ].map((stat) => (
          <Card key={stat.label} className="p-4">
            <p className="text-[11px] font-medium text-muted">{stat.label}</p>
            <p className="mt-1.5 text-[22px] font-semibold leading-none tracking-[-0.03em] tabular-nums">
              {stat.value}
            </p>
            <p className="mt-1 text-[10.5px] text-muted">{stat.note}</p>
          </Card>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.25fr_1fr]">
        <Card>
          <CardHeader
            title="Milestones"
            description={
              skillMilestones.length === 0
                ? 'The small proofs that you are getting somewhere.'
                : `${summary.milestonesDone} of ${skillMilestones.length} done — tick one when it's true.`
            }
            action={
              <button
                type="button"
                onClick={() => setMilestoneDialog({ open: true, milestone: null })}
                className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-line px-2.5 text-[11.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
              >
                <Plus className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
                Add milestone
              </button>
            }
          />
          {skillMilestones.length === 0 ? (
            <EmptyState
              icon={Sparkles}
              title="No milestones yet"
              description="Milestones will appear here once this skill has a few."
              className="py-8"
            />
          ) : (
            <ul className="px-3 pb-3 pt-2">
              {skillMilestones.map((milestone) => (
                <li
                  key={milestone.id}
                  className="flex items-start gap-1 rounded-xl px-1 transition-colors duration-200 hover:bg-soft/60"
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={milestone.done}
                    onClick={() => toggleMilestone(milestone.id)}
                    className="flex min-w-0 flex-1 items-start gap-2.5 rounded-xl px-1 py-2.5 text-left"
                  >
                    <span
                      className={cn(
                        'mt-0.5 grid size-[18px] shrink-0 place-items-center rounded-[6px] border transition-colors duration-200',
                        milestone.done
                          ? 'border-accent bg-accent text-white dark:text-[#15132e]'
                          : 'border-line-strong bg-surface text-transparent',
                      )}
                    >
                      <Check className="size-3" strokeWidth={3} aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          'block text-[12.5px] font-medium leading-snug',
                          milestone.done ? 'text-muted line-through' : 'text-ink',
                        )}
                      >
                        {milestone.title}
                      </span>
                      {milestone.dueDate ? (
                        <span className="mt-0.5 block text-[10.5px] text-muted">
                          {formatDueDate(milestone.dueDate)}
                        </span>
                      ) : null}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => createTaskFromMilestone(milestone)}
                    aria-label={`Create a project task from ${milestone.title}`}
                    title="Create a project task"
                    className="mt-1.5 grid size-7 place-items-center rounded-lg text-muted transition-colors hover:bg-soft hover:text-accent-ink"
                  >
                    <ListPlus className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
                  </button>
                  <ActionMenu
                    label={`Actions for ${milestone.title}`}
                    triggerClassName="mt-1.5"
                    actions={[
                      {
                        label: 'Create task from milestone',
                        icon: ListPlus,
                        onSelect: () => createTaskFromMilestone(milestone),
                      },
                      {
                        label: 'Edit milestone',
                        icon: PencilLine,
                        onSelect: () => setMilestoneDialog({ open: true, milestone }),
                      },
                      {
                        label: 'Delete milestone',
                        icon: Trash2,
                        tone: 'danger',
                        onSelect: () => setMilestoneToDelete(milestone),
                      },
                    ]}
                  />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="flex flex-col">
          <CardHeader
            title="Weekly rhythm"
            description="Minutes logged against this skill, last 8 weeks."
            action={
              <div className="text-right">
                <p className="text-[18px] font-semibold leading-none tracking-[-0.03em] tabular-nums">
                  {Math.round((weekTotal / 60) * 10) / 10}
                  <span className="ml-0.5 text-[11px] font-medium text-muted">h</span>
                </p>
                <p className="mt-1 text-[10.5px] text-muted">8-week total</p>
              </div>
            }
          />
          <div className="flex flex-1 flex-col justify-end px-5 pb-4 pt-6">
            <div className="flex min-h-[112px] flex-1 items-end gap-1.5">
              {weeks.map((week) => (
                <div
                  key={week.date}
                  title={`${week.label}: ${week.minutes ? formatDuration(week.minutes) : 'no study logged'}`}
                  className={cn(
                    'w-full flex-1 rounded-t-[5px] transition-colors duration-200',
                    week.minutes === 0 ? 'bg-soft' : 'bg-accent/35 hover:bg-accent/60',
                  )}
                  style={{ height: `${Math.max((week.minutes / maxMinutes) * 100, 2)}%` }}
                />
              ))}
            </div>
            <div className="mt-2 flex gap-1.5">
              {weeks.map((week) => (
                <span key={week.date} className="flex-1 text-center text-[9px] text-muted">
                  {week.label.split(' ')[1]}
                </span>
              ))}
            </div>
          </div>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader
          title="Linked items"
          description="Everything you're studying for this skill. Open one to change its progress."
          action={
            <button
              type="button"
              onClick={() => openComposer()}
              className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-line px-2.5 text-[11.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
            >
              <Plus className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
              Add item
            </button>
          }
        />

        {linked.length === 0 ? (
          <EmptyState
            icon={Sparkles}
            title="Nothing linked yet"
            description="Add a course, video or book and file it under this skill."
            className="py-8"
          />
        ) : (
          <ul className="px-3 pb-3 pt-2">
            {linked.map((item) => {
              const meta = itemTypeMeta[item.type]
              const Icon = meta.icon
              const status = statusMeta[item.status]

              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => openComposer({ itemId: item.id })}
                    className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors duration-200 hover:bg-soft/60"
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-soft text-muted">
                      <Icon className="size-4" strokeWidth={1.9} aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-medium text-ink">
                        {item.title}
                      </span>
                      <span className="mt-0.5 block text-[10.5px] text-muted">
                        {meta.label}
                        <span aria-hidden="true"> · </span>
                        {formatDuration(item.timeSpentMinutes)} logged
                      </span>
                    </span>
                    <ProgressBar
                      value={item.progress}
                      size="sm"
                      label={`${item.title} progress`}
                      className="hidden w-20 shrink-0 sm:block"
                    />
                    <Badge tone={status.tone}>{status.label}</Badge>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      {editingSkill ? (
        <SkillDialog
          skill={skill}
          onClose={() => setEditingSkill(false)}
          onSave={handleSkillSave}
        />
      ) : null}

      {confirmingSkill ? (
        <ConfirmDialog
          title="Delete this skill?"
          description={`"${skill.name}" and its ${skillMilestones.length} ${
            skillMilestones.length === 1 ? 'milestone' : 'milestones'
          } will be removed. Its ${summary.items.length} linked ${
            summary.items.length === 1 ? 'item stays' : 'items stay'
          } in My Learning and show as General.`}
          onConfirm={handleSkillDelete}
          onCancel={() => setConfirmingSkill(false)}
        />
      ) : null}

      {milestoneDialog.open ? (
        <MilestoneDialog
          milestone={milestoneDialog.milestone ?? undefined}
          onClose={() => setMilestoneDialog({ open: false, milestone: null })}
          onSave={handleMilestoneSave}
        />
      ) : null}

      {milestoneToDelete ? (
        <ConfirmDialog
          title="Delete this milestone?"
          description={`"${milestoneToDelete.title}" will be removed from ${skill.name}.`}
          onConfirm={() => {
            deleteMilestone(milestoneToDelete.id)
            notify('Milestone deleted.')
            setMilestoneToDelete(null)
          }}
          onCancel={() => setMilestoneToDelete(null)}
        />
      ) : null}
    </div>
  )
}
