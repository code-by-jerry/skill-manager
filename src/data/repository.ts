import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  where,
  writeBatch,
  type DocumentReference,
  type Unsubscribe,
  type WriteBatch,
} from 'firebase/firestore'
import {
  addDays,
  differenceInDays,
  isSameDay,
  parseISODate,
  startOfDay,
  startOfWeek,
  toISODate,
} from '../lib/date'
import { auth, db } from '../lib/firebase'
import { deriveSkill, summarizeGoal } from '../lib/skills'
import { stripUndefined } from './clean'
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

const COLLECTION_LIMIT = 500
const BATCH_LIMIT = 500

export const defaultStudySettings: UserSettings = {
  dailyGoalHours: 1.5,
  weeklyGoalHours: 10,
  role: '',
}

/** Everything the Study dashboard derives from. */
export interface StudyState {
  items: LearningItem[]
  skills: SkillRecord[]
  milestones: Milestone[]
  goals: StudyGoal[]
  focus: FocusTask[]
  activityEvents: ActivityEvent[]
  profile: UserProfile
  settings: UserSettings
}

function requireUserContext() {
  if (!db || !auth) {
    throw new Error('Firebase is not initialized.')
  }
  const uid = auth.currentUser?.uid
  if (!uid) {
    throw new Error('You must be signed in to access Study data.')
  }
  return { firestore: db, uid }
}

function userCollection(uid: string, name: string) {
  const { firestore } = requireUserContext()
  return collection(firestore, 'users', uid, name)
}

function userDoc(uid: string, name: string, id: string) {
  const { firestore } = requireUserContext()
  return doc(firestore, 'users', uid, name, id)
}

function settingsDoc(uid: string) {
  const { firestore } = requireUserContext()
  return doc(firestore, 'users', uid, 'meta', 'settings')
}

async function commitDeletes(refs: DocumentReference[]) {
  const { firestore } = requireUserContext()
  for (let index = 0; index < refs.length; index += BATCH_LIMIT) {
    const batch = writeBatch(firestore)
    refs.slice(index, index + BATCH_LIMIT).forEach((ref) => batch.delete(ref))
    await batch.commit()
  }
}

const weekLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function buildMinutesByDate(events: ActivityEvent[]): Map<string, number> {
  const map = new Map<string, number>()

  for (const event of events) {
    if (event.minutes > 0) {
      map.set(event.date, (map.get(event.date) ?? 0) + event.minutes)
    }
  }

  return map
}

function minutesOn(minutesByDate: Map<string, number>, date: Date) {
  return minutesByDate.get(toISODate(date)) ?? 0
}

function heatLevel(minutes: number): HeatLevel {
  if (minutes <= 0) return 0
  if (minutes < 30) return 1
  if (minutes < 60) return 2
  if (minutes < 100) return 3
  return 4
}

function buildWeek(minutesByDate: Map<string, number>, referenceDate = new Date()): DayStat[] {
  const weekStart = startOfWeek(referenceDate)
  const today = startOfDay(referenceDate)

  return weekLabels.map((label, index) => {
    const date = addDays(weekStart, index)
    return {
      date: toISODate(date),
      label,
      minutes: minutesOn(minutesByDate, date),
      isToday: isSameDay(date, today),
      isFuture: date > today,
    }
  })
}

function buildHeatmap(
  minutesByDate: Map<string, number>,
  weekCount: number,
  referenceDate = new Date(),
): Heatmap {
  const firstWeekStart = addDays(startOfWeek(referenceDate), -(weekCount - 1) * 7)
  const today = startOfDay(referenceDate)
  const weeks: HeatCell[][] = []
  const monthLabels: Array<{ index: number; label: string }> = []
  let totalMinutes = 0

  for (let weekIndex = 0; weekIndex < weekCount; weekIndex += 1) {
    const week: HeatCell[] = []

    for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
      const date = addDays(firstWeekStart, weekIndex * 7 + dayIndex)
      const minutes = minutesOn(minutesByDate, date)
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

function currentStreak(minutesByDate: Map<string, number>, referenceDate = new Date()) {
  const today = startOfDay(referenceDate)
  let cursor = minutesOn(minutesByDate, today) > 0 ? today : addDays(today, -1)
  let streak = 0

  while (minutesOn(minutesByDate, cursor) > 0) {
    streak += 1
    cursor = addDays(cursor, -1)
  }

  return streak
}

function bestStreak(minutesByDate: Map<string, number>) {
  const activeDates = [...minutesByDate.entries()]
    .filter(([, minutes]) => minutes > 0)
    .map(([date]) => date)
    .sort((a, b) => a.localeCompare(b))

  let best = 0
  let run = 0
  let previous: Date | null = null

  for (const date of activeDates) {
    const current = parseISODate(date)
    if (previous && differenceInDays(current, previous) === 1) {
      run += 1
    } else {
      run = 1
    }
    best = Math.max(best, run)
    previous = current
  }

  return best
}

/**
 * Everything the dashboard shows, computed from the current snapshot. Skills
 * and goals are derived here, so finishing an item or ticking a milestone is
 * reflected without touching any stored number.
 */
export function buildDashboard(state: StudyState, referenceDate = new Date()): DashboardData {
  const minutesByDate = buildMinutesByDate(state.activityEvents)
  const week = buildWeek(minutesByDate, referenceDate)
  const weekMinutes = week.reduce((total, day) => total + day.minutes, 0)
  const weekStart = startOfWeek(referenceDate)
  const nextWeekStart = addDays(weekStart, 7)
  const lastWeekStart = addDays(weekStart, -7)
  const today = startOfDay(referenceDate)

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
      streakDays: currentStreak(minutesByDate, referenceDate),
      bestStreakDays: bestStreak(minutesByDate),
      hoursThisWeek: Math.round((weekMinutes / 60) * 10) / 10,
      inProgress: inProgress.length,
      todayMinutes: minutesOn(minutesByDate, today),
    },
    week,
    heatmap: buildHeatmap(minutesByDate, 12, referenceDate),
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

export const studyApi = {
  items: {
    subscribe(
      onChange: (items: LearningItem[]) => void,
      onError: (error: Error) => void,
    ): Unsubscribe {
      const { uid } = requireUserContext()
      const q = query(
        userCollection(uid, 'learningItems'),
        orderBy('createdAt', 'desc'),
        limit(COLLECTION_LIMIT),
      )
      return onSnapshot(
        q,
        (snapshot) => {
          onChange(
            snapshot.docs.map((item) => ({
              ...(item.data() as Omit<LearningItem, 'id'>),
              id: item.id,
              freeResource: Boolean(item.data().freeResource),
            })),
          )
        },
        onError,
      )
    },

    async add(item: LearningItem): Promise<void> {
      const { uid } = requireUserContext()
      await setDoc(userDoc(uid, 'learningItems', item.id), stripUndefined(item))
    },

    async update(item: LearningItem): Promise<void> {
      const { uid } = requireUserContext()
      await setDoc(userDoc(uid, 'learningItems', item.id), stripUndefined(item))
    },

    async remove(itemId: string): Promise<void> {
      const { uid } = requireUserContext()
      const focusSnap = await getDocs(
        query(userCollection(uid, 'focusTasks'), where('itemId', '==', itemId)),
      )
      await commitDeletes([
        userDoc(uid, 'learningItems', itemId),
        ...focusSnap.docs.map((entry) => entry.ref),
      ])
    },
  },

  skills: {
    subscribe(
      onChange: (skills: SkillRecord[]) => void,
      onError: (error: Error) => void,
    ): Unsubscribe {
      const { uid } = requireUserContext()
      const q = query(userCollection(uid, 'skills'), limit(COLLECTION_LIMIT))
      return onSnapshot(
        q,
        (snapshot) => {
          onChange(
            snapshot.docs.map((item) => ({
              ...(item.data() as Omit<SkillRecord, 'id'>),
              id: item.id,
            })),
          )
        },
        onError,
      )
    },

    async add(skill: SkillRecord): Promise<void> {
      const { uid } = requireUserContext()
      await setDoc(userDoc(uid, 'skills', skill.id), stripUndefined(skill))
    },

    async update(skill: SkillRecord): Promise<void> {
      const { uid } = requireUserContext()
      await setDoc(userDoc(uid, 'skills', skill.id), stripUndefined(skill))
    },

    /** Deletes the skill, its milestones, and strips its id from any goals in batches. */
    async remove(skillId: string): Promise<void> {
      const { firestore, uid } = requireUserContext()
      const [milestonesSnap, goalsSnap] = await Promise.all([
        getDocs(query(userCollection(uid, 'milestones'), where('skillId', '==', skillId))),
        getDocs(query(userCollection(uid, 'goals'), where('skillIds', 'array-contains', skillId))),
      ])

      const deleteRefs: DocumentReference[] = [
        userDoc(uid, 'skills', skillId),
        ...milestonesSnap.docs.map((entry) => entry.ref),
      ]
      const goalUpdates = goalsSnap.docs.map((entry) => {
        const data = entry.data() as Omit<StudyGoal, 'id'>
        return {
          ref: entry.ref,
          data: stripUndefined({
            ...data,
            id: entry.id,
            skillIds: (data.skillIds ?? []).filter((id) => id !== skillId),
          }),
        }
      })

      const ops: Array<(batch: WriteBatch) => void> = [
        ...deleteRefs.map((ref) => (batch: WriteBatch) => {
          batch.delete(ref)
        }),
        ...goalUpdates.map((item) => (batch: WriteBatch) => {
          batch.set(item.ref, item.data)
        }),
      ]

      for (let index = 0; index < ops.length; index += BATCH_LIMIT) {
        const batch = writeBatch(firestore)
        ops.slice(index, index + BATCH_LIMIT).forEach((apply) => apply(batch))
        await batch.commit()
      }
    },
  },

  milestones: {
    subscribe(
      onChange: (milestones: Milestone[]) => void,
      onError: (error: Error) => void,
    ): Unsubscribe {
      const { uid } = requireUserContext()
      const q = query(userCollection(uid, 'milestones'), limit(COLLECTION_LIMIT))
      return onSnapshot(
        q,
        (snapshot) => {
          onChange(
            snapshot.docs.map((item) => ({
              ...(item.data() as Omit<Milestone, 'id'>),
              id: item.id,
            })),
          )
        },
        onError,
      )
    },

    async add(milestone: Milestone): Promise<void> {
      const { uid } = requireUserContext()
      await setDoc(userDoc(uid, 'milestones', milestone.id), stripUndefined(milestone))
    },

    async update(milestone: Milestone): Promise<void> {
      const { uid } = requireUserContext()
      await setDoc(userDoc(uid, 'milestones', milestone.id), stripUndefined(milestone))
    },

    async remove(milestoneId: string): Promise<void> {
      const { uid } = requireUserContext()
      await deleteDoc(userDoc(uid, 'milestones', milestoneId))
    },
  },

  goals: {
    subscribe(
      onChange: (goals: StudyGoal[]) => void,
      onError: (error: Error) => void,
    ): Unsubscribe {
      const { uid } = requireUserContext()
      const q = query(userCollection(uid, 'goals'), limit(COLLECTION_LIMIT))
      return onSnapshot(
        q,
        (snapshot) => {
          onChange(
            snapshot.docs.map((item) => ({
              ...(item.data() as Omit<StudyGoal, 'id'>),
              id: item.id,
              skillIds: Array.isArray(item.data().skillIds) ? item.data().skillIds : [],
            })),
          )
        },
        onError,
      )
    },

    async add(goal: StudyGoal): Promise<void> {
      const { uid } = requireUserContext()
      await setDoc(userDoc(uid, 'goals', goal.id), stripUndefined(goal))
    },

    async update(goal: StudyGoal): Promise<void> {
      const { uid } = requireUserContext()
      await setDoc(userDoc(uid, 'goals', goal.id), stripUndefined(goal))
    },

    async remove(goalId: string): Promise<void> {
      const { uid } = requireUserContext()
      await deleteDoc(userDoc(uid, 'goals', goalId))
    },
  },

  focus: {
    subscribe(
      onChange: (tasks: FocusTask[]) => void,
      onError: (error: Error) => void,
    ): Unsubscribe {
      const { uid } = requireUserContext()
      const q = query(userCollection(uid, 'focusTasks'), limit(COLLECTION_LIMIT))
      return onSnapshot(
        q,
        (snapshot) => {
          onChange(
            snapshot.docs.map((item) => ({
              ...(item.data() as Omit<FocusTask, 'id'>),
              id: item.id,
            })),
          )
        },
        onError,
      )
    },

    async update(task: FocusTask): Promise<void> {
      const { uid } = requireUserContext()
      await setDoc(userDoc(uid, 'focusTasks', task.id), stripUndefined(task))
    },
  },

  activity: {
    subscribe(
      onChange: (events: ActivityEvent[]) => void,
      onError: (error: Error) => void,
    ): Unsubscribe {
      const { uid } = requireUserContext()
      const q = query(
        userCollection(uid, 'activityEvents'),
        orderBy('date', 'desc'),
        limit(COLLECTION_LIMIT),
      )
      return onSnapshot(
        q,
        (snapshot) => {
          onChange(
            snapshot.docs.map((item) => ({
              ...(item.data() as Omit<ActivityEvent, 'id'>),
              id: item.id,
            })),
          )
        },
        onError,
      )
    },

    async add(event: ActivityEvent): Promise<void> {
      const { uid } = requireUserContext()
      await setDoc(userDoc(uid, 'activityEvents', event.id), stripUndefined(event))
    },
  },

  settings: {
    subscribe(
      onChange: (settings: UserSettings) => void,
      onError: (error: Error) => void,
    ): Unsubscribe {
      const { uid } = requireUserContext()
      return onSnapshot(
        settingsDoc(uid),
        (snapshot) => {
          if (!snapshot.exists()) {
            onChange({ ...defaultStudySettings })
            return
          }
          const data = snapshot.data() as Partial<UserSettings>
          onChange({
            dailyGoalHours:
              typeof data.dailyGoalHours === 'number'
                ? data.dailyGoalHours
                : defaultStudySettings.dailyGoalHours,
            weeklyGoalHours:
              typeof data.weeklyGoalHours === 'number'
                ? data.weeklyGoalHours
                : defaultStudySettings.weeklyGoalHours,
            role: typeof data.role === 'string' ? data.role : '',
          })
        },
        onError,
      )
    },

    async save(settings: UserSettings): Promise<void> {
      const { uid } = requireUserContext()
      await setDoc(settingsDoc(uid), stripUndefined(settings))
    },
  },
}
