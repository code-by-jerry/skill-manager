import { describe, expect, it } from 'vitest'
import type { ProjectTask, ProjectTimeEntry } from '../../data/projects/types'
import {
  buildWeeklyTimesheet,
  computeTimerElapsed,
  formatStopwatch,
  getWeekDatesMonToSun,
  parseTimeDurationInput,
  shiftWeekAnchor,
  summarizePlannerCapacity,
  summarizeTaskTime,
} from './time-utils'

describe('parseTimeDurationInput', () => {
  it('accepts valid 1..1440 minute durations and rejects empty/out-of-range inputs', () => {
    expect(parseTimeDurationInput('1h 30m')).toEqual({ valid: true, minutes: 90 })
    expect(parseTimeDurationInput('24h')).toEqual({ valid: true, minutes: 1440 })
    expect(parseTimeDurationInput('15m')).toEqual({ valid: true, minutes: 15 })
    expect(parseTimeDurationInput('')).toEqual({ valid: false })
    expect(parseTimeDurationInput('25h')).toEqual({ valid: false })
    expect(parseTimeDurationInput('0m')).toEqual({ valid: false })
  })
})

describe('computeTimerElapsed & formatStopwatch', () => {
  it('rounds up elapsed time with a 1 minute floor and detects >12h sessions', () => {
    const start = '2026-11-29T08:00:00.000Z'
    const startMs = new Date(start).getTime()

    // 10 seconds -> rounds up to 1 minute
    expect(computeTimerElapsed(start, startMs + 10_000)).toMatchObject({
      rawMinutes: 1,
      clampedMinutes: 1,
      exceedsTwelveHours: false,
      wasCappedTo24h: false,
    })

    // 12h 01m -> exceeds 12h warning threshold
    expect(computeTimerElapsed(start, startMs + (12 * 60 + 1) * 60_000)).toMatchObject({
      rawMinutes: 721,
      clampedMinutes: 721,
      exceedsTwelveHours: true,
      wasCappedTo24h: false,
    })

    // 26h -> capped at 1440 minutes (24h Firestore max)
    expect(computeTimerElapsed(start, startMs + 26 * 60 * 60_000)).toMatchObject({
      rawMinutes: 1560,
      clampedMinutes: 1440,
      exceedsTwelveHours: true,
      wasCappedTo24h: true,
    })
  })

  it('formats stopwatch display cleanly', () => {
    expect(formatStopwatch(5_000)).toBe('00:05')
    expect(formatStopwatch(125_000)).toBe('02:05')
    expect(formatStopwatch(3_665_000)).toBe('1:01:05')
  })
})

describe('week bucketing & timesheet aggregation', () => {
  it('computes Monday-Sunday dates identically across timezones', () => {
    // 2026-11-29 is a Sunday -> Monday of that week is 2026-11-23
    expect(getWeekDatesMonToSun('2026-11-29')).toEqual([
      '2026-11-23',
      '2026-11-24',
      '2026-11-25',
      '2026-11-26',
      '2026-11-27',
      '2026-11-28',
      '2026-11-29',
    ])
    expect(shiftWeekAnchor('2026-11-29', -1)).toBe('2026-11-16')
    expect(shiftWeekAnchor('2026-11-29', 1)).toBe('2026-11-30')
  })

  it('aggregates weekly timesheet rows, daily totals, and grand total', () => {
    const weekDates = getWeekDatesMonToSun('2026-11-25')
    const tasks: ProjectTask[] = [
      {
        id: 't1',
        projectId: 'p1',
        code: 'WEB-1',
        number: 1,
        title: 'Landing page',
        status: 'doing',
        priority: 'high',
        dueDate: null,
        tags: [],
        subtasks: [],
        assigneeEmail: 'a@example.com',
        createdByEmail: 'a@example.com',
        createdAt: '2026-11-01T00:00:00.000Z',
        updatedAt: '2026-11-01T00:00:00.000Z',
        completedAt: null,
      },
      {
        id: 't2',
        projectId: 'p1',
        code: 'WEB-2',
        number: 2,
        title: 'API wiring',
        status: 'todo',
        priority: 'medium',
        dueDate: null,
        tags: [],
        subtasks: [],
        assigneeEmail: 'a@example.com',
        createdByEmail: 'a@example.com',
        createdAt: '2026-11-02T00:00:00.000Z',
        updatedAt: '2026-11-02T00:00:00.000Z',
        completedAt: null,
      },
    ]

    const entries: ProjectTimeEntry[] = [
      {
        id: 'e1',
        projectId: 'p1',
        taskId: 't1',
        taskCode: 'WEB-1',
        userEmail: 'a@example.com',
        date: '2026-11-23',
        minutes: 90,
        source: 'timer',
        createdAt: '2026-11-23T10:00:00.000Z',
      },
      {
        id: 'e2',
        projectId: 'p1',
        taskId: 't1',
        taskCode: 'WEB-1',
        userEmail: 'a@example.com',
        date: '2026-11-25',
        minutes: 30,
        source: 'manual',
        createdAt: '2026-11-25T10:00:00.000Z',
      },
      {
        id: 'e3',
        projectId: 'p1',
        taskId: 't2',
        taskCode: 'WEB-2',
        userEmail: 'a@example.com',
        date: '2026-11-25',
        minutes: 45,
        source: 'manual',
        createdAt: '2026-11-25T11:00:00.000Z',
      },
      // Outside this week -> ignored
      {
        id: 'e-old',
        projectId: 'p1',
        taskId: 't2',
        taskCode: 'WEB-2',
        userEmail: 'a@example.com',
        date: '2026-11-22',
        minutes: 60,
        source: 'manual',
        createdAt: '2026-11-22T11:00:00.000Z',
      },
    ]

    const sheet = buildWeeklyTimesheet(entries, tasks, weekDates)
    expect(sheet.grandTotalMinutes).toBe(165)
    expect(sheet.dailyTotals['2026-11-23']).toBe(90)
    expect(sheet.dailyTotals['2026-11-25']).toBe(75)
    expect(sheet.rows.map((r) => ({ id: r.taskId, total: r.totalMinutes }))).toEqual([
      { id: 't1', total: 120 },
      { id: 't2', total: 45 },
    ])
  })
})

describe('task time & planner capacity summaries', () => {
  it('flags over-estimate task totals cleanly', () => {
    expect(summarizeTaskTime(120, 90)).toEqual({
      loggedMinutes: 120,
      estimateMinutes: 90,
      overByMinutes: 30,
      isOverEstimate: true,
      percentOfEstimate: 100,
    })
    expect(summarizeTaskTime(45, 90)).toEqual({
      loggedMinutes: 45,
      estimateMinutes: 90,
      overByMinutes: 0,
      isOverEstimate: false,
      percentOfEstimate: 50,
    })
  })

  it('calculates planner capacity status and unestimated task count', () => {
    const under = summarizePlannerCapacity(
      [
        { estimateMinutes: 120, status: 'done' },
        { estimateMinutes: 60, status: 'todo' },
        { estimateMinutes: undefined, status: 'todo' },
      ],
      6,
    )
    expect(under).toEqual({
      plannedMinutes: 180,
      completedMinutes: 120,
      capacityMinutes: 360,
      unestimatedCount: 1,
      percent: 50,
      status: 'under',
    })

    const over = summarizePlannerCapacity(
      [{ estimateMinutes: 420, status: 'doing' }],
      6,
    )
    expect(over.status).toBe('over')
    expect(over.percent).toBe(100)
  })
})
