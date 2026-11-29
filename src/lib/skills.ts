import type { ActivityEvent, LearningItem, Milestone, Skill } from '../data/types'
import { addDays, parseISODate, startOfWeek, toISODate } from './date'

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
): SkillWeek[] {
  const linked = new Set(
    items.filter((item) => item.skillId === skillId).map((item) => item.id),
  )
  const thisWeek = startOfWeek(new Date())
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
