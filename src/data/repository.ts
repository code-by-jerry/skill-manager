import { addDays, isSameDay, parseISODate, startOfDay, startOfWeek, toISODate } from '../lib/date'
import { deriveSkill, summarizeGoal } from '../lib/skills'
import {
  activityEvents,
  dailyActivity,
  focusTasks,
  goals as seedGoals,
  learningItems,
  milestones as seedMilestones,
  profile,
  settings as seedSettings,
  skills as seedSkills,
} from './mock'
import type {
  ActivityEvent,
  DashboardData,
  DayStat,
  FocusTask,
  HeatCell,
  HeatLevel,
  Heatmap,
  LearningItem,
  Milestone,
  Skill,
  SkillRecord,
  StudyGoal,
  UserProfile,
  UserSettings,
} from './types'

const STORAGE_KEY = 'loop-study-v1'
const NETWORK_DELAY = 420

/** Everything the Study module keeps in the browser store. */
export interface StudyState {
  items: LearningItem[]
  skills: SkillRecord[]
  milestones: Milestone[]
  goals: StudyGoal[]
  focus: FocusTask[]
  profile: UserProfile
  settings: UserSettings
}

const clone = <T,>(value: T): T => structuredClone(value)

async function respond<T>(value: T): Promise<T> {
  await new Promise((resolve) => setTimeout(resolve, NETWORK_DELAY))
  return clone(value)
}

function seedState(): StudyState {
  const skills: SkillRecord[] = seedSkills.map(({ id, name, level, goal, targetDate }) => ({
    id,
    name,
    level,
    goal,
    targetDate,
  }))

  return clone({
    items: learningItems,
    skills,
    milestones: seedMilestones,
    goals: seedGoals,
    focus: focusTasks,
    profile,
    settings: seedSettings,
  })
}

function read(): StudyState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null

    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null

    const candidate = parsed as Partial<StudyState>
    if (
      !Array.isArray(candidate.items) ||
      !Array.isArray(candidate.skills) ||
      !Array.isArray(candidate.milestones)
    ) {
      return null
    }

    const seeded = seedState()
    return {
      items: candidate.items.map((item) => ({ ...item, freeResource: item.freeResource ?? false })),
      skills: candidate.skills,
      milestones: candidate.milestones,
      goals: Array.isArray(candidate.goals) ? candidate.goals : [],
      focus: Array.isArray(candidate.focus) ? candidate.focus : seeded.focus,
      profile: candidate.profile ?? seeded.profile,
      settings: candidate.settings ?? seeded.settings,
    }
  } catch {
    return null
  }
}

function write(state: StudyState) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Private mode or a full quota — the app keeps working in memory.
  }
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

/**
 * Everything the dashboard shows, computed from the current snapshot. Skills
 * and goals are derived here, so finishing an item or ticking a milestone is
 * reflected without touching any stored number.
 */
export function buildDashboard(state: StudyState): DashboardData {
  const week = buildWeek()
  const weekMinutes = week.reduce((total, day) => total + day.minutes, 0)
  const weekStart = startOfWeek(new Date())
  const nextWeekStart = addDays(weekStart, 7)
  const lastWeekStart = addDays(weekStart, -7)
  const today = startOfDay(new Date())

  const skills: Skill[] = state.skills.map((skill) =>
    deriveSkill(skill, state.items, state.milestones),
  )
  const goals = state.goals.map((goal) => summarizeGoal(goal, skills, state.milestones))

  const activeItems = state.items.filter((entry) => entry.status !== 'archived')
  const inProgress = activeItems.filter((entry) => entry.status === 'in-progress')
  const bookmarked = state.items
    .filter((entry) => entry.bookmarked && entry.bookmarkedAt)
    .sort((a, b) => (b.bookmarkedAt ?? '').localeCompare(a.bookmarkedAt ?? ''))
  const completedThisWeek = countCompletedBetween(state.items, weekStart, nextWeekStart)

  return {
    profile: state.profile,
    settings: { ...state.settings },
    focus: state.focus,
    stats: {
      completedThisWeek,
      completedDelta:
        completedThisWeek - countCompletedBetween(state.items, lastWeekStart, weekStart),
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
    goals,
    bookmarks: bookmarked.slice(0, 4),
    counts: {
      learning: activeItems.length,
      bookmarks: bookmarked.length,
      archived: state.items.filter((entry) => entry.status === 'archived').length,
    },
  }
}

/**
 * Small data-access layer for the Study module. The UI only ever talks to
 * `studyApi`, so the browser store can become a real database later.
 */
export const studyApi = {
  async getState(): Promise<StudyState> {
    const stored = read()
    if (stored) return respond(stored)

    const seeded = seedState()
    write(seeded)
    return respond(seeded)
  },

  async saveState(state: StudyState): Promise<void> {
    write(state)
  },

  getActivity: (): Promise<ActivityEvent[]> => respond(activityEvents),
}
