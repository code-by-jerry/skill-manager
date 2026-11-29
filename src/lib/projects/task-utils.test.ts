import { describe, expect, it } from 'vitest'
import type { Project, ProjectTask, TeamMember } from '../../data/projects/types'
import {
  buildProjectUpdateActivity,
  buildTaskUpdateActivities,
  buildTeamChangeActivity,
  extractMentions,
  formatRelativeActivityTime,
  getMemberDisplayName,
  getMemberInitials,
  normalizeTags,
  parseEstimateInput,
} from './task-utils'

describe('parseEstimateInput', () => {
  it('parses human durations, decimals, and integer minutes cleanly', () => {
    expect(parseEstimateInput('')).toEqual({ valid: true, minutes: undefined })
    expect(parseEstimateInput('  ')).toEqual({ valid: true, minutes: undefined })
    expect(parseEstimateInput('1h 30m')).toEqual({ valid: true, minutes: 90 })
    expect(parseEstimateInput('1h30m')).toEqual({ valid: true, minutes: 90 })
    expect(parseEstimateInput('2h')).toEqual({ valid: true, minutes: 120 })
    expect(parseEstimateInput('45m')).toEqual({ valid: true, minutes: 45 })
    expect(parseEstimateInput('1.5h')).toEqual({ valid: true, minutes: 90 })
    expect(parseEstimateInput('75')).toEqual({ valid: true, minutes: 75 })
  })

  it('rejects invalid or zero durations', () => {
    expect(parseEstimateInput('0')).toEqual({ valid: false })
    expect(parseEstimateInput('0h 0m')).toEqual({ valid: false })
    expect(parseEstimateInput('-30m')).toEqual({ valid: false })
    expect(parseEstimateInput('soon')).toEqual({ valid: false })
  })
})

describe('normalizeTags & extractMentions', () => {
  it('normalizes, strips leading #, deduplicates case-insensitively, and caps tags', () => {
    expect(normalizeTags(' #Design , design, Frontend,  API  , , ')).toEqual([
      'Design',
      'Frontend',
      'API',
    ])
    expect(normalizeTags(['backend', 'Backend', 'qa'])).toEqual(['backend', 'qa'])
  })

  it('extracts unique lowercase @email mentions from comment text', () => {
    expect(
      extractMentions('Ping @Alice.Dev@gmail.com and @bob@example.com (cc @alice.dev@gmail.com)'),
    ).toEqual(['alice.dev@gmail.com', 'bob@example.com'])
    expect(extractMentions('No mentions here')).toEqual([])
  })
})

describe('member labels & relative timestamps', () => {
  const team: TeamMember[] = [
    { email: 'priya.nair@gmail.com', name: 'Priya Nair', role: 'member', capacityHoursPerWeek: 35 },
    { email: 'sam@gmail.com', role: 'manager', capacityHoursPerWeek: 40 },
  ]

  it('resolves display names and two-letter initials', () => {
    expect(getMemberDisplayName('PRIYA.NAIR@gmail.com', team)).toBe('Priya Nair')
    expect(getMemberInitials('priya.nair@gmail.com', team)).toBe('PN')
    expect(getMemberDisplayName('sam@gmail.com', team)).toBe('sam@gmail.com')
    expect(getMemberInitials('sam@gmail.com', team)).toBe('SA')
    expect(getMemberDisplayName(null, team)).toBe('Unassigned')
    expect(getMemberInitials(null, team)).toBe('')
  })

  it('formats relative activity timestamps deterministically using an injected clock', () => {
    const now = new Date('2026-11-29T12:00:00.000Z')
    expect(formatRelativeActivityTime('2026-11-29T11:59:45.000Z', now)).toBe('Just now')
    expect(formatRelativeActivityTime('2026-11-29T11:45:00.000Z', now)).toBe('15m ago')
    expect(formatRelativeActivityTime('2026-11-29T09:00:00.000Z', now)).toBe('3h ago')
    expect(formatRelativeActivityTime('2026-11-28T11:00:00.000Z', now)).toBe('Yesterday')
    expect(formatRelativeActivityTime('2026-11-25T12:00:00.000Z', now)).toBe('4d ago')
  })
})

describe('activity builders', () => {
  const team: TeamMember[] = [
    { email: 'owner@example.com', name: 'Owner', role: 'manager', capacityHoursPerWeek: 40 },
    { email: 'priya@gmail.com', name: 'Priya', role: 'member', capacityHoursPerWeek: 30 },
  ]

  const baseTask: ProjectTask = {
    id: 't1',
    projectId: 'p1',
    code: 'WEB-1',
    number: 1,
    title: 'Design header',
    notes: '',
    status: 'todo',
    priority: 'medium',
    dueDate: null,
    estimateMinutes: undefined,
    tags: [],
    subtasks: [],
    assigneeEmail: null,
    createdByEmail: 'owner@example.com',
    createdAt: '2026-11-01T10:00:00.000Z',
    updatedAt: '2026-11-01T10:00:00.000Z',
    completedAt: null,
  }

  it('emits typed activity diffs for status, assignee, priority, due date, estimate, and edits', () => {
    const next: ProjectTask = {
      ...baseTask,
      status: 'doing',
      assigneeEmail: 'priya@gmail.com',
      priority: 'high',
      dueDate: '2026-12-05',
      estimateMinutes: 90,
      tags: ['ui'],
    }

    const activities = buildTaskUpdateActivities(baseTask, next, team)
    expect(activities.map((a) => ({ type: a.type, summary: a.summary }))).toEqual([
      { type: 'status', summary: 'WEB-1: Changed status from To do to Doing' },
      { type: 'assignee', summary: 'WEB-1: Assigned to Priya' },
      { type: 'priority', summary: 'WEB-1: Set priority to High' },
      { type: 'due', summary: 'WEB-1: Set due date to 2026-12-05' },
      { type: 'estimate', summary: 'WEB-1: Updated estimate to 1h 30m' },
      { type: 'edited', summary: 'WEB-1: Updated tags' },
    ])
  })

  it('emits archived/edited activity for project updates and team activity for team changes', () => {
    const project: Project = {
      id: 'p1',
      name: 'Website',
      description: 'Site',
      status: 'active',
      color: 'accent',
      dueDate: null,
      archived: false,
      key: 'WEB',
      nextTaskNumber: 2,
      ownerUid: 'u1',
      ownerEmail: 'owner@example.com',
      team,
      managers: ['owner@example.com'],
      participants: ['owner@example.com', 'priya@gmail.com'],
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: '2026-11-01T00:00:00.000Z',
    }

    expect(buildProjectUpdateActivity(project, { ...project, archived: true })).toMatchObject({
      taskId: null,
      type: 'archived',
      summary: 'Archived project Website',
    })

    expect(
      buildTeamChangeActivity(
        [team[0]],
        team,
      ),
    ).toMatchObject({
      taskId: null,
      type: 'team',
      summary: 'Added priya@gmail.com',
    })
  })
})
