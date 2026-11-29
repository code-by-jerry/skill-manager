import { addDays, isSameDay, parseISODate, startOfDay, startOfWeek, toISODate } from '../lib/date'
import {
  activityEvents,
  dailyActivity,
  focusTasks,
  learningItems,
  milestones,
  profile,
  settings,
  skills,
} from './mock'
import type {
  ActivityEvent,
  DashboardData,
  DayStat,
  HeatCell,
  HeatLevel,
  Heatmap,
  LearningItem,
  Milestone,
  Skill,
  UserSettings,
} from './types'

/**
 * Small data-access layer. Everything the UI reads or writes goes through
 * `studyApi`, so the mock source can be swapped for a real database later.
 */
const NETWORK_DELAY = 420

const clone = <T,>(value: T): T => structuredClone(value)

async function respond<T>(value: T): Promise<T> {
  await new Promise((resolve) => setTimeout(resolve, NETWORK_DELAY))
  return clone(value)
}

const minutesByDate = new Map(dailyActivity.map((day) => [day.date, day.minutes]))
const weekLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function minutesOn(date: Date) {
  return minutesByDate.get(toISODate(date)) ?? 0
}

function heatLevel(minutes: number): HeatLevel {
  if (minutes <= 0) return 0
  if (minutes < 30) return 1
  if (minutes < 60) return 2
  if (minutes < 100) return 3
  return 4
}

function buildWeek(): DayStat[] {
  const weekStart = startOfWeek(new Date())
  const today = startOfDay(new Date())

  return weekLabels.map((label, index) => {
    const date = addDays(weekStart, index)
    return {
      date: toISODate(date),
      label,
      minutes: minutesOn(date),
      isToday: isSameDay(date, today),
      isFuture: date > today,
    }
  })
}

function buildHeatmap(weekCount: number): Heatmap {
  const firstWeekStart = addDays(startOfWeek(new Date()), -(weekCount - 1) * 7)
  const today = startOfDay(new Date())
  const weeks: HeatCell[][] = []
  const monthLabels: Array<{ index: number; label: string }> = []
  let totalMinutes = 0

  for (let weekIndex = 0; weekIndex < weekCount; weekIndex += 1) {
    const week: HeatCell[] = []

    for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
      const date = addDays(firstWeekStart, weekIndex * 7 + dayIndex)
      const minutes = minutesOn(date)
      totalMinutes += minutes
      week.push({
        date: toISODate(date),
        minutes,
        level: heatLevel(minutes),
        isToday: isSameDay(date, today),
      })
    }

    weeks.push(week)

    const monthLabel = addDays(firstWeekStart, weekIndex * 7).toLocaleDateString('en-US', {
      month: 'short',
    })
    if (monthLabels[monthLabels.length - 1]?.label !== monthLabel) {
      monthLabels.push({ index: weekIndex, label: monthLabel })
    }
  }

  return { weeks, totalMinutes, monthLabels }
}

function countCompletedBetween(items: LearningItem[], start: Date, end: Date) {
  return items.filter((entry) => {
    if (!entry.completedAt) return false
    const completed = parseISODate(entry.completedAt)
    return completed >= start && completed < end
  }).length
}

function currentStreak() {
  const today = startOfDay(new Date())
  let cursor = minutesOn(today) > 0 ? today : addDays(today, -1)
  let streak = 0

  while (minutesOn(cursor) > 0) {
    streak += 1
    cursor = addDays(cursor, -1)
  }

  return streak
}

function bestStreak() {
  const ordered = [...dailyActivity].sort((a, b) => a.date.localeCompare(b.date))
  let best = 0
  let run = 0

  ordered.forEach((day, index) => {
    if (day.minutes > 0) {
      run += 1
      best = Math.max(best, run)
    } else {
      // A single zero day breaks the run, unless it is a future day.
      run = index === ordered.length - 1 ? run : 0
    }
  })

  return best
}

function buildDashboard(): DashboardData {
  const week = buildWeek()
  const weekMinutes = week.reduce((total, day) => total + day.minutes, 0)
  const weekStart = startOfWeek(new Date())
  const nextWeekStart = addDays(weekStart, 7)
  const lastWeekStart = addDays(weekStart, -7)
  const today = startOfDay(new Date())

  const activeItems = learningItems.filter((entry) => entry.status !== 'archived')
  const inProgress = activeItems.filter((entry) => entry.status === 'in-progress')
  const bookmarked = learningItems
    .filter((entry) => entry.bookmarked && entry.bookmarkedAt)
    .sort((a, b) => (b.bookmarkedAt ?? '').localeCompare(a.bookmarkedAt ?? ''))

  return {
    profile,
    settings: { ...settings },
    focus: focusTasks,
    stats: {
      completedThisWeek: countCompletedBetween(learningItems, weekStart, nextWeekStart),
      completedDelta:
        countCompletedBetween(learningItems, weekStart, nextWeekStart) -
        countCompletedBetween(learningItems, lastWeekStart, weekStart),
      streakDays: currentStreak(),
      bestStreakDays: bestStreak(),
      hoursThisWeek: Math.round((weekMinutes / 60) * 10) / 10,
      inProgress: inProgress.length,
      todayMinutes: minutesOn(today),
    },
    week,
    heatmap: buildHeatmap(12),
    continueLearning: [...inProgress].sort((a, b) => b.progress - a.progress).slice(0, 4),
    skills,
    topSkills: [...skills].sort((a, b) => b.hoursInvested - a.hoursInvested).slice(0, 4),
    bookmarks: bookmarked.slice(0, 4),
    counts: {
      learning: activeItems.length,
      bookmarks: bookmarked.length,
      archived: learningItems.filter((entry) => entry.status === 'archived').length,
    },
  }
}

/**
 * Re-derives the dashboard's item-based numbers from the current item list, so
 * local edits (moving, completing, bookmarking) stay consistent everywhere.
 */
export function withItems(dashboard: DashboardData, items: LearningItem[]): DashboardData {
  const active = items.filter((entry) => entry.status !== 'archived')
  const weekStart = startOfWeek(new Date())
  const nextWeekStart = addDays(weekStart, 7)
  const lastWeekStart = addDays(weekStart, -7)
  const completedThisWeek = countCompletedBetween(items, weekStart, nextWeekStart)
  const bookmarked = items
    .filter((entry) => entry.bookmarked && entry.bookmarkedAt)
    .sort((a, b) => (b.bookmarkedAt ?? '').localeCompare(a.bookmarkedAt ?? ''))

  return {
    ...dashboard,
    stats: {
      ...dashboard.stats,
      completedThisWeek,
      completedDelta: completedThisWeek - countCompletedBetween(items, lastWeekStart, weekStart),
      inProgress: active.filter((entry) => entry.status === 'in-progress').length,
    },
    continueLearning: active
      .filter((entry) => entry.status === 'in-progress')
      .sort((a, b) => b.progress - a.progress)
      .slice(0, 4),
    bookmarks: bookmarked.slice(0, 4),
    counts: {
      learning: active.length,
      bookmarks: bookmarked.length,
      archived: items.filter((entry) => entry.status === 'archived').length,
    },
  }
}

export const studyApi = {
  getDashboard: (): Promise<DashboardData> => respond(buildDashboard()),

  getItems: (): Promise<LearningItem[]> => respond(learningItems),

  getSkills: (): Promise<Skill[]> => respond(skills),

  getActivity: (): Promise<ActivityEvent[]> => respond(activityEvents),

  getMilestones: (skillId?: string): Promise<Milestone[]> =>
    respond(skillId ? milestones.filter((entry) => entry.skillId === skillId) : milestones),

  getSettings: (): Promise<UserSettings> => respond(settings),
}
