import type { ProjectTask, ProjectTimeEntry } from '../../data/projects/types'
import { addDays, parseISODate, startOfWeek, toISODate } from '../date'
import { parseEstimateInput } from './task-utils'

export const MAX_TIME_ENTRY_MINUTES = 1440
export const OVER_TWELVE_HOURS_MINUTES = 12 * 60
export const DEFAULT_DAILY_CAPACITY_HOURS = 6

/**
 * Parses a time entry duration (`1..1440` minutes), reusing `parseEstimateInput`
 * and enforcing Firestore's `minutes > 0 && minutes <= 1440` invariant.
 */
export function parseTimeDurationInput(raw: string): { valid: boolean; minutes?: number } {
  const parsed = parseEstimateInput(raw)
  if (!parsed.valid || parsed.minutes === undefined) {
    return { valid: false }
  }
  if (parsed.minutes < 1 || parsed.minutes > MAX_TIME_ENTRY_MINUTES) {
    return { valid: false }
  }
  return { valid: true, minutes: parsed.minutes }
}

/**
 * Computes rounded-up whole minutes (`min 1`, clamped at `1440` for rules safety)
 * between two timestamps, plus whether the session exceeded 12 hours.
 */
export function computeTimerElapsed(startedAtIso: string, endedAtMs: number): {
  elapsedMs: number
  rawMinutes: number
  clampedMinutes: number
  exceedsTwelveHours: boolean
  wasCappedTo24h: boolean
} {
  const startMs = new Date(startedAtIso).getTime()
  const safeDiffMs = Number.isFinite(startMs) ? Math.max(0, endedAtMs - startMs) : 0
  const rawMinutes = Math.max(1, Math.ceil(safeDiffMs / 60_000))
  const clampedMinutes = Math.min(MAX_TIME_ENTRY_MINUTES, rawMinutes)
  return {
    elapsedMs: safeDiffMs,
    rawMinutes,
    clampedMinutes,
    exceedsTwelveHours: rawMinutes > OVER_TWELVE_HOURS_MINUTES,
    wasCappedTo24h: rawMinutes > MAX_TIME_ENTRY_MINUTES,
  }
}

export function formatStopwatch(elapsedMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(elapsedMs / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const mins = Math.floor((totalSeconds % 3600) / 60)
  const secs = totalSeconds % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  if (hours > 0) {
    return `${hours}:${pad(mins)}:${pad(secs)}`
  }
  return `${pad(mins)}:${pad(secs)}`
}

/** Returns Monday..Sunday `'YYYY-MM-DD'` strings for the week containing `anchorDateStr`. */
export function getWeekDatesMonToSun(anchorDateStr: string): string[] {
  const monday = startOfWeek(parseISODate(anchorDateStr))
  return Array.from({ length: 7 }, (_, offset) => toISODate(addDays(monday, offset)))
}

export function shiftWeekAnchor(anchorDateStr: string, deltaWeeks: number): string {
  const monday = startOfWeek(parseISODate(anchorDateStr))
  return toISODate(addDays(monday, deltaWeeks * 7))
}

export interface TimesheetTaskRow {
  taskId: string
  projectId: string
  taskCode: string
  taskTitle: string
  byDay: Record<string, number>
  totalMinutes: number
}

export interface WeeklyTimesheet {
  weekDates: string[]
  rows: TimesheetTaskRow[]
  dailyTotals: Record<string, number>
  grandTotalMinutes: number
}

export function buildWeeklyTimesheet(
  entries: ProjectTimeEntry[],
  tasks: ProjectTask[],
  weekDates: string[],
): WeeklyTimesheet {
  const dateSet = new Set(weekDates)
  const taskMap = new Map(tasks.map((task) => [task.id, task]))
  const rowMap = new Map<string, TimesheetTaskRow>()

  const dailyTotals: Record<string, number> = {}
  for (const day of weekDates) {
    dailyTotals[day] = 0
  }

  let grandTotalMinutes = 0

  for (const entry of entries) {
    if (!dateSet.has(entry.date)) continue
    const mins = Math.max(0, Math.round(entry.minutes))
    if (mins === 0) continue

    let row = rowMap.get(entry.taskId)
    if (!row) {
      const task = taskMap.get(entry.taskId)
      const byDay: Record<string, number> = {}
      for (const day of weekDates) {
        byDay[day] = 0
      }
      row = {
        taskId: entry.taskId,
        projectId: entry.projectId,
        taskCode: entry.taskCode || task?.code || '',
        taskTitle: task?.title || entry.taskCode || 'Task',
        byDay,
        totalMinutes: 0,
      }
      rowMap.set(entry.taskId, row)
    }

    row.byDay[entry.date] = (row.byDay[entry.date] ?? 0) + mins
    row.totalMinutes += mins
    dailyTotals[entry.date] = (dailyTotals[entry.date] ?? 0) + mins
    grandTotalMinutes += mins
  }

  const rows = [...rowMap.values()].sort(
    (a, b) => b.totalMinutes - a.totalMinutes || a.taskCode.localeCompare(b.taskCode),
  )

  return {
    weekDates,
    rows,
    dailyTotals,
    grandTotalMinutes,
  }
}

export function summarizeTaskTime(
  loggedMinutes: number,
  estimateMinutes?: number,
): {
  loggedMinutes: number
  estimateMinutes?: number
  overByMinutes: number
  isOverEstimate: boolean
  percentOfEstimate: number | null
} {
  const logged = Math.max(0, Math.round(loggedMinutes))
  if (!estimateMinutes || estimateMinutes <= 0) {
    return {
      loggedMinutes: logged,
      estimateMinutes: undefined,
      overByMinutes: 0,
      isOverEstimate: false,
      percentOfEstimate: null,
    }
  }
  const over = Math.max(0, logged - estimateMinutes)
  return {
    loggedMinutes: logged,
    estimateMinutes,
    overByMinutes: over,
    isOverEstimate: logged > estimateMinutes,
    percentOfEstimate: Math.min(100, Math.round((logged / estimateMinutes) * 100)),
  }
}

export function summarizePlannerCapacity(
  plannedTasks: Array<Pick<ProjectTask, 'estimateMinutes' | 'status'>>,
  dailyCapacityHours = DEFAULT_DAILY_CAPACITY_HOURS,
): {
  plannedMinutes: number
  completedMinutes: number
  capacityMinutes: number
  unestimatedCount: number
  percent: number
  status: 'under' | 'near' | 'over'
} {
  const capacityHours =
    Number.isFinite(dailyCapacityHours) && dailyCapacityHours > 0
      ? dailyCapacityHours
      : DEFAULT_DAILY_CAPACITY_HOURS
  const capacityMinutes = Math.round(capacityHours * 60)

  let plannedMinutes = 0
  let completedMinutes = 0
  let unestimatedCount = 0

  for (const task of plannedTasks) {
    if (task.estimateMinutes && task.estimateMinutes > 0) {
      plannedMinutes += task.estimateMinutes
      if (task.status === 'done') {
        completedMinutes += task.estimateMinutes
      }
    } else {
      unestimatedCount += 1
    }
  }

  const ratio = capacityMinutes > 0 ? plannedMinutes / capacityMinutes : 0
  const status: 'under' | 'near' | 'over' =
    ratio > 1 ? 'over' : ratio >= 0.85 ? 'near' : 'under'

  return {
    plannedMinutes,
    completedMinutes,
    capacityMinutes,
    unestimatedCount,
    percent: Math.min(100, Math.round(ratio * 100)),
    status,
  }
}
