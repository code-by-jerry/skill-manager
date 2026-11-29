import type {
  ActivityEvent,
  GoalSummary,
  LearningItem,
  Milestone,
  Skill,
  SkillRecord,
  StudyGoal,
} from '../data/types'
import { addDays, parseISODate, startOfWeek, toISODate } from './date'

const clampPercent = (value: number) => Math.min(100, Math.max(0, Math.round(value)))

/**
 * Rebuilds a skill's numbers from what actually exists: its learning items and
 * its milestones. Editing an item or ticking a milestone moves these everywhere.
 *
 * Progress weighs milestones 60% and finished items 40% when both exist; with
 * only one source it falls back to that source alone.
 */
export function deriveSkill(
  skill: SkillRecord,
  items: LearningItem[],
  milestones: Milestone[],
): Skill {
  const linked = items.filter((item) => item.skillId === skill.id && item.status !== 'archived')
  const completed = linked.filter((item) => item.status === 'completed').length
  const skillMilestones = milestones.filter((milestone) => milestone.skillId === skill.id)
  const milestonesDone = skillMilestones.filter((milestone) => milestone.done).length
  const minutes = linked.reduce((total, item) => total + item.timeSpentMinutes, 0)

  const itemRatio = linked.length > 0 ? completed / linked.length : 0
  const milestoneRatio = skillMilestones.length > 0 ? milestonesDone / skillMilestones.length : 0
  const progress =
    skillMilestones.length > 0 && linked.length > 0
      ? milestoneRatio * 60 + itemRatio * 40
      : skillMilestones.length > 0
        ? milestoneRatio * 100
        : itemRatio * 100

  return {
    ...skill,
    progress: clampPercent(progress),
    hoursInvested: Math.round((minutes / 60) * 10) / 10,
    itemsCompleted: completed,
  }
}

/** A goal joined with the derived numbers of the skills it groups. */
export function summarizeGoal(
  goal: StudyGoal,
  skills: Skill[],
  milestones: Milestone[],
): GoalSummary {
  const memberSkills = goal.skillIds
    .map((id) => skills.find((skill) => skill.id === id))
    .filter((skill): skill is Skill => Boolean(skill))
  const memberIds = new Set(memberSkills.map((skill) => skill.id))
  const goalMilestones = milestones.filter((milestone) => memberIds.has(milestone.skillId))
  const progress =
    memberSkills.length > 0
      ? memberSkills.reduce((total, skill) => total + skill.progress, 0) / memberSkills.length
      : 0

  return {
    id: goal.id,
    title: goal.title,
    description: goal.description,
    targetDate: goal.targetDate,
    skills: memberSkills,
    progress: clampPercent(progress),
    milestonesDone: goalMilestones.filter((milestone) => milestone.done).length,
    milestonesTotal: goalMilestones.length,
    hoursInvested: Math.round(memberSkills.reduce((total, skill) => total + skill.hoursInvested, 0) * 10) / 10,
    itemsCompleted: memberSkills.reduce((total, skill) => total + skill.itemsCompleted, 0),
  }
}

export interface SkillSummary {
  /** Active (non-archived) items linked to the skill. */
  items: LearningItem[]
  completed: number
  active: number
  milestonesDone: number
  milestonesTotal: number
}

export function summarizeSkill(
  skillId: string,
  items: LearningItem[],
  milestones: Milestone[],
): SkillSummary {
  const linked = items.filter((item) => item.skillId === skillId && item.status !== 'archived')
  const skillMilestones = milestones.filter((milestone) => milestone.skillId === skillId)

  return {
    items: linked,
    completed: linked.filter((item) => item.status === 'completed').length,
    active: linked.filter((item) => item.status !== 'completed').length,
    milestonesDone: skillMilestones.filter((milestone) => milestone.done).length,
    milestonesTotal: skillMilestones.length,
  }
}

export interface SkillWeek {
  date: string
  label: string
  minutes: number
}

/** Minutes logged against one skill per week, oldest first. */
export function skillWeeks(
  skillId: string,
  items: LearningItem[],
  activity: ActivityEvent[],
  weekCount = 8,
  referenceDate = new Date(),
): SkillWeek[] {
  const linked = new Set(
    items.filter((item) => item.skillId === skillId).map((item) => item.id),
  )
  const thisWeek = startOfWeek(referenceDate)
  const buckets = new Map<string, number>()

  for (let index = weekCount - 1; index >= 0; index -= 1) {
    buckets.set(toISODate(addDays(thisWeek, -index * 7)), 0)
  }

  activity.forEach((event) => {
    if (event.minutes <= 0 || !linked.has(event.itemId)) return
    const weekKey = toISODate(startOfWeek(parseISODate(event.date)))
    const current = buckets.get(weekKey)
    if (current === undefined) return
    buckets.set(weekKey, current + event.minutes)
  })

  return [...buckets.entries()].map(([date, minutes]) => ({
    date,
    label: parseISODate(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    minutes,
  }))
}

export const skillLevelTone: Record<Skill['level'], 'info' | 'warning' | 'success'> = {
  Beginner: 'info',
  Intermediate: 'warning',
  Advanced: 'success',
}
