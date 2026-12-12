import { describe, expect, it } from 'vitest'
import type {
  Project,
  ProjectTask,
  ProjectTimeEntry,
  TaskActivity,
} from '../../data/projects/types'
import { buildWeeklyTimesheet, getWeekDatesMonToSun } from './time-utils'
import {
  buildProjectTimeReport,
  buildWeeklyWorkload,
  deriveInboxItems,
  toProjectReportCsv,
} from './reports-utils'

const sampleProject: Project = {
  id: 'p1',
  name: 'Website',
  description: 'Redesign',
  status: 'active',
  color: 'accent',
  dueDate: null,
  archived: false,
  key: 'WEB',
  nextTaskNumber: 4,
  ownerUid: 'u-alice',
  ownerEmail: 'alice@example.com',
  team: [
    { email: 'alice@example.com', name: 'Alice', role: 'manager', capacityHoursPerWeek: 40 },
    { email: 'bob@example.com', name: 'Bob', role: 'member', capacityHoursPerWeek: 10 },
  ],
  managers: ['alice@example.com'],
  participants: ['alice@example.com', 'bob@example.com'],
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
}

const sampleTasks: ProjectTask[] = [
  {
    id: 't1',
    projectId: 'p1',
    code: 'WEB-1',
    number: 1,
    title: 'Header UI',
    status: 'doing',
    priority: 'high',
    dueDate: '2026-11-29', // Sunday (today in tests)
    estimateMinutes: 480,
    tags: [],
    subtasks: [],
    assigneeEmail: 'bob@example.com',
    createdByEmail: 'alice@example.com',
    createdAt: '2026-11-24T10:00:00.000Z',
    updatedAt: '2026-11-24T10:00:00.000Z',
    completedAt: null,
  },
  {
    id: 't2',
    projectId: 'p1',
    code: 'WEB-2',
    number: 2,
    title: 'Footer links',
    status: 'todo',
    priority: 'low',
    dueDate: '2026-11-20', // overdue
    estimateMinutes: 240,
    tags: [],
    subtasks: [],
    assigneeEmail: 'bob@example.com',
    createdByEmail: 'alice@example.com',
    createdAt: '2026-11-18T10:00:00.000Z',
    updatedAt: '2026-11-18T10:00:00.000Z',
    completedAt: null,
  },
  {
    id: 't3',
    projectId: 'p1',
    code: 'WEB-3',
    number: 3,
    title: 'Launch checklist',
    status: 'done',
    priority: 'medium',
    dueDate: '2026-11-26',
    estimateMinutes: 120,
    tags: [],
    subtasks: [],
    assigneeEmail: 'alice@example.com',
    createdByEmail: 'alice@example.com',
    createdAt: '2026-11-25T10:00:00.000Z',
    updatedAt: '2026-11-27T15:00:00.000Z',
    completedAt: '2026-11-27T15:00:00.000Z',
  },
]

describe('deriveInboxItems', () => {
  it('derives due, overdue, assignment, comment, and mention items while honoring dismissed and lastSeenAt', () => {
    const activities: TaskActivity[] = [
      {
        id: 'a1',
        projectId: 'p1',
        taskId: 't1',
        type: 'comment',
        actorEmail: 'alice@example.com',
        actorName: 'Alice',
        summary: 'Hey @bob@example.com please check padding',
        mentions: ['bob@example.com'],
        createdAt: '2026-11-29T12:00:00.000Z',
      },
      {
        id: 'a2',
        projectId: 'p1',
        taskId: 't1',
        type: 'assignee',
        actorEmail: 'alice@example.com',
        actorName: 'Alice',
        summary: 'WEB-1: Assigned to Bob',
        data: { from: '', to: 'bob@example.com' },
        mentions: [],
        createdAt: '2026-11-28T09:00:00.000Z',
      },
      // Self activity should be excluded
      {
        id: 'a3',
        projectId: 'p1',
        taskId: 't1',
        type: 'comment',
        actorEmail: 'bob@example.com',
        actorName: 'Bob',
        summary: 'Working on it',
        mentions: [],
        createdAt: '2026-11-29T13:00:00.000Z',
      },
    ]

    const items = deriveInboxItems({
      projects: [sampleProject],
      tasks: sampleTasks,
      activities,
      myEmail: 'bob@example.com',
      today: '2026-11-29',
      inboxState: {
        lastSeenAt: '2026-11-29T06:00:00.000Z',
        dismissed: ['overdue:t2:2026-11-29'],
      },
    })

    expect(items.map((i) => ({ id: i.id, kind: i.kind, unread: i.unread }))).toEqual([
      { id: 'act:a1', kind: 'mention', unread: true },
      { id: 'due:t1:2026-11-29', kind: 'due', unread: false },
      { id: 'act:a2', kind: 'assigned', unread: false },
    ])
  })

  it('includes upcoming 7-day tasks, project deadlines, and blocked tasks', () => {
    const projectWithDue: Project = { ...sampleProject, dueDate: '2026-12-03' }
    const extraTasks: ProjectTask[] = [
      {
        ...sampleTasks[0],
        id: 't-up',
        code: 'WEB-3',
        title: 'API audit',
        status: 'todo',
        dueDate: '2026-12-04',
      },
      {
        ...sampleTasks[0],
        id: 't-blk',
        code: 'WEB-4',
        title: 'Waiting on keys',
        status: 'blocked',
        dueDate: null,
      },
    ]

    const items = deriveInboxItems({
      projects: [projectWithDue],
      tasks: extraTasks,
      activities: [],
      myEmail: 'bob@example.com',
      today: '2026-11-29',
      inboxState: { lastSeenAt: '', dismissed: [] },
    })

    expect(items.map((i) => i.kind)).toEqual(['upcoming', 'project-due', 'blocked'])
  })
})

describe('buildWeeklyWorkload', () => {
  it('flags members over capacity when open week + overdue estimates exceed capacityHoursPerWeek', () => {
    const weekDates = getWeekDatesMonToSun('2026-11-29')
    const workload = buildWeeklyWorkload({
      projects: [sampleProject],
      tasks: sampleTasks,
      weekDates,
      today: '2026-11-29',
      viewerEmail: 'alice@example.com',
      viewerUid: 'u-alice',
    })

    const bob = workload.members.find((m) => m.email === 'bob@example.com')
    const alice = workload.members.find((m) => m.email === 'alice@example.com')
    // Bob has 480 + 240 = 720m against 10h = 600m -> 120% ('over')
    expect(bob).toMatchObject({
      estimatedMinutes: 720,
      capacityMinutes: 600,
      percent: 120,
      status: 'over',
    })
    expect(bob?.tasks.map((t) => t.id)).toEqual(['t2', 't1'])

    // Alice's only task (t3) is done -> 0 minutes ('under')
    expect(alice).toMatchObject({
      estimatedMinutes: 0,
      status: 'under',
    })
  })
})

describe('buildProjectTimeReport & toProjectReportCsv', () => {
  it('matches weekly timesheet grand total for the same week and formats CSV safely', () => {
    const weekDates = getWeekDatesMonToSun('2026-11-29')
    const from = weekDates[0]
    const to = weekDates[6]

    const entries: ProjectTimeEntry[] = [
      {
        id: 'e1',
        projectId: 'p1',
        taskId: 't1',
        taskCode: 'WEB-1',
        userEmail: 'bob@example.com',
        date: '2026-11-25',
        minutes: 90,
        note: 'Layout, responsive fixes',
        source: 'timer',
        createdAt: '2026-11-25T12:00:00.000Z',
      },
      {
        id: 'e2',
        projectId: 'p1',
        taskId: 't3',
        taskCode: 'WEB-3',
        userEmail: 'alice@example.com',
        date: '2026-11-27',
        minutes: 150,
        source: 'manual',
        createdAt: '2026-11-27T14:00:00.000Z',
      },
    ]

    const sheet = buildWeeklyTimesheet(entries, sampleTasks, weekDates)
    const report = buildProjectTimeReport({
      projects: [sampleProject],
      tasks: sampleTasks,
      entries,
      from,
      to,
      today: '2026-11-29',
    })

    expect(report.totalMinutes).toBe(sheet.grandTotalMinutes)
    expect(report.totalMinutes).toBe(240)
    expect(report.byProject[0]).toMatchObject({ projectId: 'p1', minutes: 240, entriesCount: 2 })
    expect(report.byPerson.map((p) => ({ email: p.email, minutes: p.minutes }))).toEqual([
      { email: 'alice@example.com', minutes: 150 },
      { email: 'bob@example.com', minutes: 90 },
    ])
    expect(report.taskCounts).toEqual({
      completedInRange: 1,
      overdueNow: 1,
      createdInRange: 2,
    })

    const csv = toProjectReportCsv({ entries, projects: [sampleProject], tasks: sampleTasks })
    expect(csv).toContain('"Layout, responsive fixes"')
    expect(csv).toContain('WEB-1,Header UI,Bob,1h 30m,90,timer')
  })
})
