import type {
  LegacyProject,
  LegacyProjectTask,
  Organization,
  Project,
  ProjectTask,
  TeamMember,
} from '../../data/projects/types'

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

/**
 * Normalizes and deduplicates team members, ensures the owner stays a manager,
 * and derives the `managers` and `participants` lowercase email lists for Firestore rules.
 */
export function deriveRoleArrays(
  rawTeam: TeamMember[],
  rawOwnerEmail: string,
  ownerName?: string,
): {
  team: TeamMember[]
  managers: string[]
  participants: string[]
} {
  const ownerEmail = normalizeEmail(rawOwnerEmail)
  const byEmail = new Map<string, TeamMember>()

  for (const member of rawTeam) {
    const email = normalizeEmail(member.email)
    if (!email) continue
    const existing = byEmail.get(email)
    const capacity =
      Number.isFinite(member.capacityHoursPerWeek) && member.capacityHoursPerWeek > 0
        ? Math.round(member.capacityHoursPerWeek)
        : 40

    if (!existing) {
      byEmail.set(email, {
        email,
        role: email === ownerEmail ? 'manager' : member.role,
        name: member.name?.trim() || undefined,
        capacityHoursPerWeek: capacity,
      })
    } else {
      byEmail.set(email, {
        email,
        role:
          email === ownerEmail || existing.role === 'manager' || member.role === 'manager'
            ? 'manager'
            : 'member',
        name: existing.name ?? (member.name?.trim() || undefined),
        capacityHoursPerWeek: existing.capacityHoursPerWeek,
      })
    }
  }

  if (ownerEmail && !byEmail.has(ownerEmail)) {
    byEmail.set(ownerEmail, {
      email: ownerEmail,
      role: 'manager',
      name: ownerName?.trim() || undefined,
      capacityHoursPerWeek: 40,
    })
  }

  const team = [...byEmail.values()]
  const managers = team.filter((m) => m.role === 'manager').map((m) => m.email)
  const participants = team.map((m) => m.email)

  return { team, managers, participants }
}

/**
 * Builds a unique 2–5 uppercase letter key (A–Z) for task codes like `WEB-1`.
 */
export function generateProjectKey(name: string, existingKeys: Iterable<string> = []): string {
  const taken = new Set([...existingKeys].map((key) => key.trim().toUpperCase()).filter(Boolean))

  const words = name
    .replace(/[^a-zA-Z\s]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)

  let base = ''
  if (words.length >= 2) {
    base = words
      .slice(0, 4)
      .map((word) => word[0].toUpperCase())
      .join('')
  } else if (words.length === 1) {
    base = words[0].slice(0, 3).toUpperCase()
  }

  base = base.replace(/[^A-Z]/g, '')
  if (base.length === 1) base = `${base}X`
  if (base.length === 0) base = 'PRJ'
  if (base.length > 5) base = base.slice(0, 5)

  if (!taken.has(base)) return base

  const stem = base.slice(0, 4)
  for (let code = 65; code <= 90; code += 1) {
    const candidate = `${stem}${String.fromCharCode(code)}`
    if (candidate.length >= 2 && candidate.length <= 5 && !taken.has(candidate)) {
      return candidate
    }
  }

  const shortStem = base.slice(0, 3)
  for (let first = 65; first <= 90; first += 1) {
    for (let second = 65; second <= 90; second += 1) {
      const candidate = `${shortStem}${String.fromCharCode(first)}${String.fromCharCode(second)}`
      if (!taken.has(candidate)) {
        return candidate
      }
    }
  }

  return base
}

export function formatTaskCode(key: string, number: number): string {
  return `${key.trim().toUpperCase()}-${Math.max(1, Math.round(number))}`
}

export function isOwnedProject(
  project: Pick<Project, 'ownerUid'> | undefined,
  uid: string | null | undefined,
): boolean {
  return Boolean(uid && project && project.ownerUid === uid)
}

export function getOrganizationAdmins(
  org: Pick<Organization, 'ownerEmail' | 'adminEmails'> | undefined,
): string[] {
  if (!org) return []
  const set = new Set<string>()
  const owner = normalizeEmail(org.ownerEmail)
  if (owner) set.add(owner)
  for (const email of org.adminEmails ?? []) {
    const normalized = normalizeEmail(email)
    if (normalized) set.add(normalized)
  }
  return [...set]
}

export function canManageOrganization(
  org: Pick<Organization, 'ownerEmail' | 'adminEmails'> | undefined,
  email: string | null | undefined,
  isSuperAdmin: boolean,
): boolean {
  if (!org) return false
  if (isSuperAdmin) return true
  const normalized = email ? normalizeEmail(email) : ''
  if (!normalized) return false
  return getOrganizationAdmins(org).includes(normalized)
}

export function canAccessOrganization(
  org: Pick<Organization, 'ownerEmail' | 'adminEmails' | 'memberEmails'> | undefined,
  email: string | null | undefined,
  isSuperAdmin: boolean,
): boolean {
  if (!org) return false
  if (canManageOrganization(org, email, isSuperAdmin)) return true
  const normalized = email ? normalizeEmail(email) : ''
  if (!normalized) return false
  return org.memberEmails.map(normalizeEmail).includes(normalized)
}

export const MAX_PROJECT_TEAM_SIZE = 25

export type ProjectViewerRole = 'owner' | 'manager' | 'member'

export function getProjectViewerRole(
  project: Pick<Project, 'ownerUid' | 'managers' | 'participants'> | undefined,
  email: string | null | undefined,
  uid: string | null | undefined,
): ProjectViewerRole | null {
  if (!project) return null
  if (uid && project.ownerUid === uid) return 'owner'
  const normalized = email ? normalizeEmail(email) : ''
  if (!normalized) return null
  if (project.managers.includes(normalized)) return 'manager'
  if (project.participants.includes(normalized)) return 'member'
  return null
}

export function isProjectManager(
  project: Pick<Project, 'ownerUid' | 'managers' | 'participants'> | undefined,
  email: string | null | undefined,
  uid: string | null | undefined,
): boolean {
  const role = getProjectViewerRole(project, email, uid)
  return role === 'owner' || role === 'manager'
}

export function canDeleteProjectTask(
  project: Pick<Project, 'ownerUid' | 'managers' | 'participants'> | undefined,
  task: Pick<ProjectTask, 'createdByEmail'>,
  email: string | null | undefined,
  uid: string | null | undefined,
): boolean {
  if (isProjectManager(project, email, uid)) return true
  const normalized = email ? normalizeEmail(email) : ''
  if (!normalized) return false
  return normalizeEmail(task.createdByEmail) === normalized
}

export function canDeleteActivityComment(
  project: Pick<Project, 'ownerUid' | 'managers' | 'participants'> | undefined,
  activity: { type: string; actorEmail: string },
  email: string | null | undefined,
  uid: string | null | undefined,
): boolean {
  if (activity.type !== 'comment') return false
  if (isProjectManager(project, email, uid)) return true
  const normalized = email ? normalizeEmail(email) : ''
  if (!normalized) return false
  return normalizeEmail(activity.actorEmail) === normalized
}

export function validateTeamMemberCandidate(input: {
  rawEmail: string
  existingTeam: TeamMember[]
  requestedRole: 'manager' | 'member'
  viewerIsOwner: boolean
  isTargetFullUser: boolean
}): { ok: true; email: string; role: 'manager' | 'member' } | { ok: false; error: string } {
  const email = normalizeEmail(input.rawEmail)
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'Enter a valid Gmail address.' }
  }
  if (input.existingTeam.length >= MAX_PROJECT_TEAM_SIZE) {
    return { ok: false, error: `A project can have at most ${MAX_PROJECT_TEAM_SIZE} team members.` }
  }
  if (input.existingTeam.some((member) => normalizeEmail(member.email) === email)) {
    return { ok: false, error: 'That Google account is already on the team.' }
  }
  if (input.requestedRole === 'manager') {
    if (!input.viewerIsOwner) {
      return { ok: false, error: 'Only the project owner can add Managers.' }
    }
    if (!input.isTargetFullUser) {
      return { ok: false, error: 'Only allow-listed workspace accounts can be Managers.' }
    }
  }
  return {
    ok: true,
    email,
    role: input.requestedRole === 'manager' && input.viewerIsOwner && input.isTargetFullUser ? 'manager' : 'member',
  }
}

export interface ProjectMigrationItemPlan {
  project: Project
  projectAlreadyExists: boolean
  tasksToCreate: ProjectTask[]
  finalNextTaskNumber: number
}

/**
 * Pure, idempotent plan mapping legacy `users/{uid}/projects` & `tasks` into
 * shared top-level `projects/{id}` and `projects/{id}/tasks/{taskId}`.
 */
export function buildProjectMigrationPlan(input: {
  legacyProjects: LegacyProject[]
  legacyTasks: LegacyProjectTask[]
  existingSharedProjects: Project[]
  existingTaskIdsByProject: Map<string, Set<string>>
  existingMaxNumberByProject: Map<string, number>
  ownerUid: string
  ownerEmail: string
  ownerName?: string
  nowIso: string
}): ProjectMigrationItemPlan[] {
  const ownerEmail = normalizeEmail(input.ownerEmail)
  const existingMap = new Map(input.existingSharedProjects.map((project) => [project.id, project]))
  const usedKeys = new Set(input.existingSharedProjects.map((project) => project.key.toUpperCase()))

  const { team, managers, participants } = deriveRoleArrays([], ownerEmail, input.ownerName)

  return input.legacyProjects.map((legacyProject) => {
    const existingShared = existingMap.get(legacyProject.id)
    let key = existingShared?.key
    if (!key) {
      const candidateKey = legacyProject.key?.trim().toUpperCase()
      if (candidateKey && /^[A-Z]{2,5}$/.test(candidateKey) && !usedKeys.has(candidateKey)) {
        key = candidateKey
      } else {
        key = generateProjectKey(legacyProject.name, usedKeys)
      }
      usedKeys.add(key)
    }

    const projectDocForCreate: Project = existingShared ?? {
      id: legacyProject.id,
      name: legacyProject.name,
      description: legacyProject.description,
      status: legacyProject.status,
      color: legacyProject.color,
      dueDate: legacyProject.dueDate,
      archived: legacyProject.archived ?? false,
      key,
      nextTaskNumber: 1,
      ownerUid: input.ownerUid,
      ownerEmail,
      team,
      managers,
      participants,
      createdAt: legacyProject.createdAt,
      updatedAt: input.nowIso,
    }

    const existingTaskIds = input.existingTaskIdsByProject.get(legacyProject.id) ?? new Set<string>()
    const maxExistingNumber = input.existingMaxNumberByProject.get(legacyProject.id) ?? 0
    let nextNumber = Math.max(maxExistingNumber + 1, existingShared?.nextTaskNumber ?? 1)

    const projectTasksSorted = input.legacyTasks
      .filter((task) => task.projectId === legacyProject.id)
      .sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || '') || a.id.localeCompare(b.id))

    const tasksToCreate: ProjectTask[] = []

    for (const task of projectTasksSorted) {
      if (existingTaskIds.has(task.id)) continue
      const assignedNumber = nextNumber
      nextNumber += 1

      tasksToCreate.push({
        id: task.id,
        projectId: legacyProject.id,
        code: formatTaskCode(key, assignedNumber),
        number: assignedNumber,
        title: task.title,
        notes: task.notes,
        status: task.status,
        priority: task.priority,
        dueDate: task.dueDate,
        estimateMinutes: task.estimateMinutes,
        tags: Array.isArray(task.tags) ? task.tags : [],
        subtasks: Array.isArray(task.subtasks) ? task.subtasks : [],
        assigneeEmail: task.assigneeEmail ? normalizeEmail(task.assigneeEmail) : ownerEmail,
        createdByEmail: task.createdByEmail ? normalizeEmail(task.createdByEmail) : ownerEmail,
        createdAt: task.createdAt,
        updatedAt: task.updatedAt ?? input.nowIso,
        completedAt: task.completedAt,
        milestoneId: task.milestoneId,
      })
    }

    return {
      project: projectDocForCreate,
      projectAlreadyExists: Boolean(existingShared),
      tasksToCreate,
      finalNextTaskNumber: Math.max(projectDocForCreate.nextTaskNumber, nextNumber),
    }
  })
}
