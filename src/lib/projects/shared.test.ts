import { describe, expect, it } from 'vitest'
import type { LegacyProject, LegacyProjectTask, Project } from '../../data/projects/types'
import {
  buildProjectMigrationPlan,
  canAccessOrganization,
  canDeleteActivityComment,
  canDeleteProjectTask,
  canManageOrganization,
  deriveRoleArrays,
  formatTaskCode,
  generateProjectKey,
  getProjectViewerRole,
  isOwnedProject,
  isProjectManager,
  MAX_PROJECT_TEAM_SIZE,
  normalizeEmail,
  validateTeamMemberCandidate,
} from './shared'

describe('normalizeEmail', () => {
  it('trims whitespace and lowercases email addresses', () => {
    expect(normalizeEmail('  Alice.Dev@Gmail.COM  ')).toBe('alice.dev@gmail.com')
    expect(normalizeEmail('bob@example.com')).toBe('bob@example.com')
  })
})

describe('deriveRoleArrays', () => {
  it('normalizes, deduplicates, locks owner as manager, and derives role arrays', () => {
    const result = deriveRoleArrays(
      [
        { email: '  OWNER@Example.com ', role: 'member', capacityHoursPerWeek: 30 },
        { email: 'dev@example.com', role: 'member', name: ' Dev ', capacityHoursPerWeek: 35.6 },
        { email: 'DEV@example.com', role: 'manager', capacityHoursPerWeek: 0 },
        { email: '   ', role: 'member', capacityHoursPerWeek: 40 },
      ],
      'Owner@example.com',
      'Owner',
    )

    expect(result.team).toEqual([
      { email: 'owner@example.com', role: 'manager', name: undefined, capacityHoursPerWeek: 30 },
      { email: 'dev@example.com', role: 'manager', name: 'Dev', capacityHoursPerWeek: 36 },
    ])
    expect(result.managers).toEqual(['owner@example.com', 'dev@example.com'])
    expect(result.participants).toEqual(['owner@example.com', 'dev@example.com'])
  })

  it('adds owner automatically when rawTeam is empty', () => {
    const result = deriveRoleArrays([], '  Alex@Example.com ', ' Alex ')

    expect(result.team).toEqual([
      { email: 'alex@example.com', role: 'manager', name: 'Alex', capacityHoursPerWeek: 40 },
    ])
    expect(result.managers).toEqual(['alex@example.com'])
    expect(result.participants).toEqual(['alex@example.com'])
  })
})

describe('generateProjectKey', () => {
  it('builds 2-5 uppercase letters and avoids collisions', () => {
    expect(generateProjectKey('Daily Jam Workspace')).toBe('DJW')
    expect(generateProjectKey('Website')).toBe('WEB')
    expect(generateProjectKey('A')).toBe('AX')
    expect(generateProjectKey('12345')).toBe('PRJ')
    expect(generateProjectKey('Website', ['WEB'])).toBe('WEBA')
    expect(generateProjectKey('Website', ['WEB', 'WEBA'])).toBe('WEBB')
  })
})

describe('formatTaskCode', () => {
  it('formats uppercase key and positive rounded sequence number', () => {
    expect(formatTaskCode('djw', 1)).toBe('DJW-1')
    expect(formatTaskCode(' web ', 12)).toBe('WEB-12')
    expect(formatTaskCode('web', 0)).toBe('WEB-1')
  })
})

describe('isOwnedProject', () => {
  it('returns true only when uid matches project.ownerUid', () => {
    expect(isOwnedProject({ ownerUid: 'u1' }, 'u1')).toBe(true)
    expect(isOwnedProject({ ownerUid: 'u1' }, 'u2')).toBe(false)
    expect(isOwnedProject({ ownerUid: 'u1' }, null)).toBe(false)
    expect(isOwnedProject(undefined, 'u1')).toBe(false)
  })
})

describe('buildProjectMigrationPlan', () => {
  const legacyProjects: LegacyProject[] = [
    {
      id: 'proj-1',
      name: 'Client Website',
      description: 'Marketing site rebuild',
      status: 'active',
      color: 'accent',
      dueDate: null,
      createdAt: '2026-01-01T00:00:00.000Z',
    },
  ]

  const legacyTasks: LegacyProjectTask[] = [
    {
      id: 't-b',
      projectId: 'proj-1',
      title: 'Second created',
      status: 'todo',
      priority: 'medium',
      dueDate: null,
      subtasks: [],
      createdAt: '2026-01-03T10:00:00.000Z',
      completedAt: null,
    },
    {
      id: 't-a',
      projectId: 'proj-1',
      title: 'First created',
      status: 'done',
      priority: 'high',
      dueDate: null,
      subtasks: [],
      createdAt: '2026-01-02T10:00:00.000Z',
      completedAt: '2026-01-02T12:00:00.000Z',
    },
  ]

  it('orders tasks by creation time, assigns sequential codes, and keeps owner team', () => {
    const plan = buildProjectMigrationPlan({
      legacyProjects,
      legacyTasks,
      existingSharedProjects: [],
      existingTaskIdsByProject: new Map(),
      existingMaxNumberByProject: new Map(),
      ownerUid: 'uid-1',
      ownerEmail: 'You@Example.com',
      ownerName: 'You',
      nowIso: '2026-02-01T00:00:00.000Z',
    })

    expect(plan).toHaveLength(1)
    const item = plan[0]
    expect(item.projectAlreadyExists).toBe(false)
    expect(item.project.key).toBe('CW')
    expect(item.project.nextTaskNumber).toBe(1)
    expect(item.project.ownerUid).toBe('uid-1')
    expect(item.project.ownerEmail).toBe('you@example.com')
    expect(item.project.managers).toEqual(['you@example.com'])
    expect(item.project.participants).toEqual(['you@example.com'])

    expect(item.tasksToCreate.map((task) => ({ id: task.id, number: task.number, code: task.code }))).toEqual([
      { id: 't-a', number: 1, code: 'CW-1' },
      { id: 't-b', number: 2, code: 'CW-2' },
    ])
    expect(item.finalNextTaskNumber).toBe(3)
  })

  it('is idempotent and skips already-migrated projects and tasks without colliding numbers', () => {
    const existingShared: Project = {
      id: 'proj-1',
      name: 'Client Website',
      description: 'Marketing site rebuild',
      status: 'active',
      color: 'accent',
      dueDate: null,
      archived: false,
      key: 'SITE',
      nextTaskNumber: 2,
      ownerUid: 'uid-1',
      ownerEmail: 'you@example.com',
      team: [{ email: 'you@example.com', role: 'manager', capacityHoursPerWeek: 40 }],
      managers: ['you@example.com'],
      participants: ['you@example.com'],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-10T00:00:00.000Z',
    }

    const plan = buildProjectMigrationPlan({
      legacyProjects,
      legacyTasks,
      existingSharedProjects: [existingShared],
      existingTaskIdsByProject: new Map([['proj-1', new Set(['t-a'])]]),
      existingMaxNumberByProject: new Map([['proj-1', 1]]),
      ownerUid: 'uid-1',
      ownerEmail: 'you@example.com',
      nowIso: '2026-02-01T00:00:00.000Z',
    })

    expect(plan[0].projectAlreadyExists).toBe(true)
    expect(plan[0].tasksToCreate.map((task) => ({ id: task.id, number: task.number, code: task.code }))).toEqual([
      { id: 't-b', number: 2, code: 'SITE-2' },
    ])
    expect(plan[0].finalNextTaskNumber).toBe(3)
  })
})

describe('team role permissions & validation', () => {
  const sampleProject: Pick<Project, 'ownerUid' | 'managers' | 'participants'> = {
    ownerUid: 'uid-owner',
    managers: ['owner@example.com', 'mgr@example.com'],
    participants: ['owner@example.com', 'mgr@example.com', 'mem@example.com'],
  }

  it('resolves viewer roles and manager permissions cleanly', () => {
    expect(getProjectViewerRole(sampleProject, 'owner@example.com', 'uid-owner')).toBe('owner')
    expect(getProjectViewerRole(sampleProject, '  MGR@example.com ', 'uid-mgr')).toBe('manager')
    expect(getProjectViewerRole(sampleProject, 'mem@example.com', 'uid-mem')).toBe('member')
    expect(getProjectViewerRole(sampleProject, 'other@example.com', 'uid-other')).toBeNull()

    expect(isProjectManager(sampleProject, 'mgr@example.com', 'uid-mgr')).toBe(true)
    expect(isProjectManager(sampleProject, 'mem@example.com', 'uid-mem')).toBe(false)
  })

  it('restricts task deletion to managers or the task creator', () => {
    expect(
      canDeleteProjectTask(sampleProject, { createdByEmail: 'mem@example.com' }, 'mgr@example.com', 'uid-mgr'),
    ).toBe(true)
    expect(
      canDeleteProjectTask(sampleProject, { createdByEmail: 'mem@example.com' }, 'MEM@example.com', 'uid-mem'),
    ).toBe(true)
    expect(
      canDeleteProjectTask(sampleProject, { createdByEmail: 'owner@example.com' }, 'mem@example.com', 'uid-mem'),
    ).toBe(false)
  })

  it('restricts comment deletion to comment author or managers', () => {
    expect(
      canDeleteActivityComment(
        sampleProject,
        { type: 'comment', actorEmail: 'owner@example.com' },
        'mgr@example.com',
        'uid-mgr',
      ),
    ).toBe(true)
    expect(
      canDeleteActivityComment(
        sampleProject,
        { type: 'comment', actorEmail: 'mem@example.com' },
        'MEM@example.com',
        'uid-mem',
      ),
    ).toBe(true)
    expect(
      canDeleteActivityComment(
        sampleProject,
        { type: 'comment', actorEmail: 'owner@example.com' },
        'mem@example.com',
        'uid-mem',
      ),
    ).toBe(false)
    expect(
      canDeleteActivityComment(
        sampleProject,
        { type: 'status', actorEmail: 'mem@example.com' },
        'owner@example.com',
        'uid-owner',
      ),
    ).toBe(false)
  })

  it('validates candidate emails, duplicates, team size limit, and manager eligibility', () => {
    const existing = [
      { email: 'owner@example.com', role: 'manager' as const, capacityHoursPerWeek: 40 },
    ]

    expect(
      validateTeamMemberCandidate({
        rawEmail: 'invalid-email',
        existingTeam: existing,
        requestedRole: 'member',
        viewerIsOwner: true,
        isTargetFullUser: false,
      }),
    ).toEqual({ ok: false, error: 'Enter a valid Gmail address.' })

    expect(
      validateTeamMemberCandidate({
        rawEmail: '  OWNER@example.com ',
        existingTeam: existing,
        requestedRole: 'member',
        viewerIsOwner: true,
        isTargetFullUser: true,
      }),
    ).toEqual({ ok: false, error: 'That Google account is already on the team.' })

    expect(
      validateTeamMemberCandidate({
        rawEmail: 'guest@gmail.com',
        existingTeam: existing,
        requestedRole: 'manager',
        viewerIsOwner: true,
        isTargetFullUser: false,
      }),
    ).toEqual({ ok: false, error: 'Only allow-listed workspace accounts can be Managers.' })

    expect(
      validateTeamMemberCandidate({
        rawEmail: 'partner@gmail.com',
        existingTeam: existing,
        requestedRole: 'manager',
        viewerIsOwner: false,
        isTargetFullUser: true,
      }),
    ).toEqual({ ok: false, error: 'Only the project owner can add Managers.' })

    expect(
      validateTeamMemberCandidate({
        rawEmail: '  Partner@Gmail.com ',
        existingTeam: existing,
        requestedRole: 'manager',
        viewerIsOwner: true,
        isTargetFullUser: true,
      }),
    ).toEqual({ ok: true, email: 'partner@gmail.com', role: 'manager' })

    const fullTeam = Array.from({ length: MAX_PROJECT_TEAM_SIZE }, (_, idx) => ({
      email: `user${idx}@example.com`,
      role: 'member' as const,
      capacityHoursPerWeek: 40,
    }))
    expect(
      validateTeamMemberCandidate({
        rawEmail: 'extra@example.com',
        existingTeam: fullTeam,
        requestedRole: 'member',
        viewerIsOwner: true,
        isTargetFullUser: false,
      }).ok,
    ).toBe(false)
  })

  it('scopes organization management to super admin, org owner, or assigned admins', () => {
    const org = {
      ownerEmail: 'admin1@example.com',
      adminEmails: ['admin1@example.com', 'admin2@example.com'],
      memberEmails: ['admin1@example.com', 'admin2@example.com', 'ext@example.com'],
    }
    expect(canManageOrganization(org, 'super@example.com', true)).toBe(true)
    expect(canManageOrganization(org, 'admin1@example.com', false)).toBe(true)
    expect(canManageOrganization(org, 'admin2@example.com', false)).toBe(true)
    expect(canManageOrganization(org, 'otheradmin@example.com', false)).toBe(false)
    expect(canManageOrganization(org, 'ext@example.com', false)).toBe(false)

    expect(canAccessOrganization(org, 'ext@example.com', false)).toBe(true)
    expect(canAccessOrganization(org, 'otheradmin@example.com', false)).toBe(false)
  })
})

