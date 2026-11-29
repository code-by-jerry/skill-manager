import { describe, expect, it } from 'vitest'
import { buildDashboard, type StudyState } from '../data/repository'
import type { ActivityEvent, LearningItem, Milestone, SkillRecord, StudyGoal } from '../data/types'
import { parseISODate } from './date'
import { deriveSkill, skillWeeks, summarizeGoal } from './skills'

function makeItem(overrides: Partial<LearningItem> = {}): LearningItem {
  return {
    id: overrides.id ?? 'item-1',
    title: overrides.title ?? 'Item',
    type: overrides.type ?? 'course',
    skillId: overrides.skillId ?? 'skill-1',
    status: overrides.status ?? 'up-next',
    progress: overrides.progress ?? 0,
    priority: overrides.priority ?? 'medium',
    dueDate: overrides.dueDate ?? null,
    estimatedMinutes: overrides.estimatedMinutes ?? 60,
    timeSpentMinutes: overrides.timeSpentMinutes ?? 0,
    createdAt: overrides.createdAt ?? '2026-11-01',
    completedAt: overrides.completedAt ?? null,
    archivedAt: overrides.archivedAt ?? null,
    bookmarked: overrides.bookmarked ?? false,
    bookmarkedAt: overrides.bookmarkedAt ?? null,
    freeResource: overrides.freeResource ?? false,
  }
}

describe('study progress & dashboard derivation', () => {
  const skill: SkillRecord = {
    id: 'skill-1',
    name: 'TypeScript',
    level: 'Intermediate',
    goal: 'Strict app architecture',
    targetDate: '2026-12-31',
  }

  it('derives skill progress using 60/40 milestones/items and single-source fallbacks', () => {
    const items: LearningItem[] = [
      makeItem({ id: 'i1', status: 'completed', timeSpentMinutes: 90 }),
      makeItem({ id: 'i2', status: 'in-progress', timeSpentMinutes: 30 }),
      makeItem({ id: 'i3', status: 'archived', timeSpentMinutes: 999 }),
    ]
    const milestones: Milestone[] = [
      { id: 'm1', skillId: 'skill-1', title: 'Generics', done: true, dueDate: null },
      { id: 'm2', skillId: 'skill-1', title: 'Testing', done: false, dueDate: null },
    ]

    // Both exist: (1/2 * 60) + (1/2 * 40) = 50%
    const derivedBoth = deriveSkill(skill, items, milestones)
    expect(derivedBoth.progress).toBe(50)
    expect(derivedBoth.hoursInvested).toBe(2)
    expect(derivedBoth.itemsCompleted).toBe(1)

    // Only milestones exist -> 100% milestone weight
    expect(deriveSkill(skill, [], milestones).progress).toBe(50)

    // Only items exist -> 100% item weight
    expect(deriveSkill(skill, items, []).progress).toBe(50)

    // Nothing exists -> 0%
    expect(deriveSkill(skill, [], []).progress).toBe(0)
  })

  it('summarizes goals and buckets weekly minutes against a fixed reference date', () => {
    const derivedSkill = deriveSkill(
      skill,
      [makeItem({ id: 'i1', status: 'completed', timeSpentMinutes: 150 })],
      [{ id: 'm1', skillId: 'skill-1', title: 'Done', done: true, dueDate: null }],
    )
    const goal: StudyGoal = {
      id: 'g1',
      title: 'Frontend Lead',
      description: 'Master React & TS',
      targetDate: '2026-12-31',
      skillIds: ['skill-1'],
    }
    const summary = summarizeGoal(goal, [derivedSkill], [
      { id: 'm1', skillId: 'skill-1', title: 'Done', done: true, dueDate: null },
    ])
    expect(summary.progress).toBe(100)
    expect(summary.hoursInvested).toBe(2.5)
    expect(summary.milestonesDone).toBe(1)

    const activity: ActivityEvent[] = [
      { id: 'a1', date: '2026-11-24', at: '09:00', type: 'studied', itemId: 'i1', minutes: 45 },
      { id: 'a2', date: '2026-11-18', at: '10:00', type: 'studied', itemId: 'i1', minutes: 30 },
    ]
    const weeks = skillWeeks('skill-1', [makeItem({ id: 'i1' })], activity, 3, parseISODate('2026-11-29'))
    expect(weeks.map((w) => w.minutes)).toEqual([0, 30, 45])
  })

  it('returns 0 streaks and zeroed charts for an empty account', () => {
    const emptyState: StudyState = {
      items: [],
      skills: [],
      milestones: [],
      goals: [],
      focus: [],
      activityEvents: [],
      profile: { name: 'Asha', firstName: 'Asha', role: '', initials: 'AS', email: 'a@example.com' },
      settings: { dailyGoalHours: 2, weeklyGoalHours: 10 },
    }

    const dashboard = buildDashboard(emptyState, parseISODate('2026-11-29'))
    expect(dashboard.stats.streakDays).toBe(0)
    expect(dashboard.stats.bestStreakDays).toBe(0)
    expect(dashboard.stats.hoursThisWeek).toBe(0)
    expect(dashboard.stats.todayMinutes).toBe(0)
    expect(dashboard.week).toHaveLength(7)
    expect(dashboard.week.every((d) => d.minutes === 0)).toBe(true)
    expect(dashboard.heatmap.totalMinutes).toBe(0)
    expect(dashboard.heatmap.weeks).toHaveLength(12)
  })

  it('derives current streak, best streak, week chart, and heatmap from activityEvents', () => {
    const ref = parseISODate('2026-11-29') // Sunday
    const state: StudyState = {
      items: [makeItem({ id: 'i1', status: 'completed', completedAt: '2026-11-27' })],
      skills: [skill],
      milestones: [],
      goals: [],
      focus: [],
      activityEvents: [
        // Past 4-day best run
        { id: 'e1', date: '2026-11-10', at: '08:00', type: 'studied', itemId: 'i1', minutes: 20 },
        { id: 'e2', date: '2026-11-11', at: '08:00', type: 'studied', itemId: 'i1', minutes: 40 },
        { id: 'e3', date: '2026-11-12', at: '08:00', type: 'studied', itemId: 'i1', minutes: 60 },
        { id: 'e4', date: '2026-11-13', at: '08:00', type: 'studied', itemId: 'i1', minutes: 30 },
        // Current 2-day run (Fri & Sat, still alive on Sun before studying)
        { id: 'e5', date: '2026-11-27', at: '09:00', type: 'studied', itemId: 'i1', minutes: 50 },
        { id: 'e6', date: '2026-11-28', at: '09:00', type: 'studied', itemId: 'i1', minutes: 70 },
      ],
      profile: { name: 'Asha', firstName: 'Asha', role: '', initials: 'AS', email: 'a@example.com' },
      settings: { dailyGoalHours: 2, weeklyGoalHours: 10 },
    }

    const dashboard = buildDashboard(state, ref)
    expect(dashboard.stats.streakDays).toBe(2)
    expect(dashboard.stats.bestStreakDays).toBe(4)
    expect(dashboard.stats.completedThisWeek).toBe(1)
    expect(dashboard.stats.hoursThisWeek).toBe(2) // (50 + 70) / 60 = 2.0h
    expect(dashboard.heatmap.totalMinutes).toBe(270)
    expect(dashboard.week.find((d) => d.date === '2026-11-28')?.minutes).toBe(70)
  })
})
