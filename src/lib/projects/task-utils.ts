import type {
  Project,
  ProjectTask,
  TaskActivity,
  TaskActivityType,
  TeamMember,
} from '../../data/projects/types'
import { formatDuration, formatShortDate } from '../format'
import { taskPriorityMeta, taskStatusMeta } from './meta'
import { normalizeEmail } from './shared'

const MAX_SUMMARY_LENGTH = 500
const MAX_ESTIMATE_MINUTES = 60 * 500
const MAX_TAGS = 20
const MAX_TAG_LENGTH = 28

export interface ActivityDraftInput {
  taskId: string | null
  type: TaskActivityType
  summary: string
  data?: { from?: string; to?: string }
  mentions?: string[]
}

export function clampActivitySummary(summary: string): string {
  const clean = summary.trim()
  if (clean.length <= MAX_SUMMARY_LENGTH) return clean
  return `${clean.slice(0, MAX_SUMMARY_LENGTH - 1)}…`
}

/**
 * Parses human durations like "1h 30m", "1.5h", "45m", or "90" (minutes).
 * Empty string returns valid `undefined` (clears estimate).
 */
export function parseEstimateInput(raw: string): { valid: boolean; minutes?: number } {
  const text = raw.trim().toLowerCase()
  if (!text) return { valid: true, minutes: undefined }

  if (/^\d+$/.test(text)) {
    const mins = Number(text)
    if (!Number.isFinite(mins) || mins <= 0 || mins > MAX_ESTIMATE_MINUTES) {
      return { valid: false }
    }
    return { valid: true, minutes: Math.round(mins) }
  }

  const decimalHours = /^(\d+(?:\.\d+)?)\s*h$/.exec(text)
  if (decimalHours) {
    const hours = Number(decimalHours[1])
    const mins = Math.round(hours * 60)
    if (!Number.isFinite(mins) || mins <= 0 || mins > MAX_ESTIMATE_MINUTES) {
      return { valid: false }
    }
    return { valid: true, minutes: mins }
  }

  const fullMatch = /^(?:(\d+)\s*h)?\s*(?:(\d+)\s*m)?$/.exec(text)
  if (fullMatch && (fullMatch[1] || fullMatch[2])) {
    const hours = fullMatch[1] ? Number(fullMatch[1]) : 0
    const mins = fullMatch[2] ? Number(fullMatch[2]) : 0
    const total = hours * 60 + mins
    if (!Number.isFinite(total) || total <= 0 || total > MAX_ESTIMATE_MINUTES) {
      return { valid: false }
    }
    return { valid: true, minutes: total }
  }

  return { valid: false }
}

export function normalizeTags(raw: string | string[]): string[] {
  const parts = Array.isArray(raw) ? raw : raw.split(',')
  const seen = new Set<string>()
  const result: string[] = []

  for (const part of parts) {
    const cleaned = part
      .trim()
      .replace(/^#+/, '')
      .replace(/\s+/g, ' ')
      .slice(0, MAX_TAG_LENGTH)
    if (!cleaned) continue
    const key = cleaned.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    result.push(cleaned)
    if (result.length >= MAX_TAGS) break
  }

  return result
}

export function extractMentions(text: string): string[] {
  const matches = text.match(/@([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g) ?? []
  const seen = new Set<string>()
  for (const raw of matches) {
    seen.add(normalizeEmail(raw.slice(1)))
    if (seen.size >= 25) break
  }
  return [...seen]
}

export function getMemberDisplayName(
  email: string | null | undefined,
  team?: TeamMember[],
): string {
  if (!email) return 'Unassigned'
  const normalized = normalizeEmail(email)
  const member = team?.find((entry) => normalizeEmail(entry.email) === normalized)
  return member?.name?.trim() || normalized
}

export function getMemberInitials(
  email: string | null | undefined,
  team?: TeamMember[],
): string {
  if (!email) return ''
  const label = getMemberDisplayName(email, team)
  const source = label.includes('@') ? label.split('@')[0] : label
  const words = source.split(/[\s._-]+/).filter(Boolean)
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase()
  }
  return source.slice(0, 2).toUpperCase() || '?'
}

export function formatRelativeActivityTime(isoTimestamp: string, now = new Date()): string {
  const parsed = new Date(isoTimestamp)
  if (Number.isNaN(parsed.getTime())) return ''
  const diffMs = Math.max(0, now.getTime() - parsed.getTime())
  const mins = Math.floor(diffMs / 60_000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days}d ago`
  return formatShortDate(isoTimestamp.slice(0, 10))
}

export function buildTaskUpdateActivities(
  previous: ProjectTask,
  next: ProjectTask,
  team?: TeamMember[],
): ActivityDraftInput[] {
  const entries: ActivityDraftInput[] = []
  const prefix = next.code ? `${next.code}: ` : ''

  if (previous.status !== next.status) {
    const fromLabel = taskStatusMeta[previous.status].label
    const toLabel = taskStatusMeta[next.status].label
    entries.push({
      taskId: next.id,
      type: 'status',
      summary: clampActivitySummary(`${prefix}Changed status from ${fromLabel} to ${toLabel}`),
      data: { from: previous.status, to: next.status },
    })
  }

  const prevAssignee = previous.assigneeEmail ? normalizeEmail(previous.assigneeEmail) : null
  const nextAssignee = next.assigneeEmail ? normalizeEmail(next.assigneeEmail) : null
  if (prevAssignee !== nextAssignee) {
    const targetName = nextAssignee ? getMemberDisplayName(nextAssignee, team) : 'Unassigned'
    entries.push({
      taskId: next.id,
      type: 'assignee',
      summary: clampActivitySummary(
        nextAssignee ? `${prefix}Assigned to ${targetName}` : `${prefix}Unassigned task`,
      ),
      data: {
        from: prevAssignee ?? '',
        to: nextAssignee ?? '',
      },
    })
  }

  if (previous.priority !== next.priority) {
    entries.push({
      taskId: next.id,
      type: 'priority',
      summary: clampActivitySummary(
        `${prefix}Set priority to ${taskPriorityMeta[next.priority].label}`,
      ),
      data: { from: previous.priority, to: next.priority },
    })
  }

  if (previous.dueDate !== next.dueDate) {
    entries.push({
      taskId: next.id,
      type: 'due',
      summary: clampActivitySummary(
        next.dueDate ? `${prefix}Set due date to ${next.dueDate}` : `${prefix}Cleared due date`,
      ),
      data: {
        from: previous.dueDate ?? '',
        to: next.dueDate ?? '',
      },
    })
  }

  const prevEstimate = previous.estimateMinutes ?? null
  const nextEstimate = next.estimateMinutes ?? null
  if (prevEstimate !== nextEstimate) {
    entries.push({
      taskId: next.id,
      type: 'estimate',
      summary: clampActivitySummary(
        nextEstimate
          ? `${prefix}Updated estimate to ${formatDuration(nextEstimate)}`
          : `${prefix}Cleared estimate`,
      ),
      data: {
        from: prevEstimate !== null ? String(prevEstimate) : '',
        to: nextEstimate !== null ? String(nextEstimate) : '',
      },
    })
  }

  const titleChanged = previous.title.trim() !== next.title.trim()
  const notesChanged = (previous.notes ?? '').trim() !== (next.notes ?? '').trim()
  const tagsChanged =
    JSON.stringify(previous.tags ?? []) !== JSON.stringify(next.tags ?? [])
  const subtasksChanged =
    JSON.stringify(previous.subtasks ?? []) !== JSON.stringify(next.subtasks ?? [])
  const projectChanged = previous.projectId !== next.projectId

  if (titleChanged || notesChanged || tagsChanged || subtasksChanged || projectChanged) {
    const changedParts: string[] = []
    if (titleChanged) changedParts.push('title')
    if (notesChanged) changedParts.push('notes')
    if (tagsChanged) changedParts.push('tags')
    if (subtasksChanged) changedParts.push('subtasks')
    if (projectChanged) changedParts.push('project')

    entries.push({
      taskId: next.id,
      type: 'edited',
      summary: clampActivitySummary(`${prefix}Updated ${changedParts.join(', ')}`),
    })
  }

  return entries
}

export function buildProjectUpdateActivity(
  previous: Project,
  next: Project,
): ActivityDraftInput | null {
  if (Boolean(previous.archived) !== Boolean(next.archived)) {
    return {
      taskId: null,
      type: 'archived',
      summary: clampActivitySummary(
        next.archived ? `Archived project ${next.name}` : `Restored project ${next.name}`,
      ),
      data: {
        from: String(Boolean(previous.archived)),
        to: String(Boolean(next.archived)),
      },
    }
  }

  if (
    previous.name !== next.name ||
    previous.description !== next.description ||
    previous.status !== next.status ||
    previous.dueDate !== next.dueDate ||
    previous.color !== next.color
  ) {
    return {
      taskId: null,
      type: 'edited',
      summary: clampActivitySummary(`Updated project ${next.name}`),
    }
  }

  return null
}

export function buildTeamChangeActivity(
  previousTeam: TeamMember[],
  nextTeam: TeamMember[],
): ActivityDraftInput | null {
  const prevByEmail = new Map(previousTeam.map((m) => [normalizeEmail(m.email), m]))
  const nextByEmail = new Map(nextTeam.map((m) => [normalizeEmail(m.email), m]))

  const added = [...nextByEmail.values()].filter((m) => !prevByEmail.has(normalizeEmail(m.email)))
  const removed = [...prevByEmail.values()].filter((m) => !nextByEmail.has(normalizeEmail(m.email)))
  const roleChanged = [...nextByEmail.values()].filter((m) => {
    const prev = prevByEmail.get(normalizeEmail(m.email))
    return prev && prev.role !== m.role
  })
  const capacityChanged = [...nextByEmail.values()].filter((m) => {
    const prev = prevByEmail.get(normalizeEmail(m.email))
    return prev && prev.capacityHoursPerWeek !== m.capacityHoursPerWeek
  })

  const parts: string[] = []
  if (added.length > 0) {
    parts.push(`Added ${added.map((m) => normalizeEmail(m.email)).join(', ')}`)
  }
  if (removed.length > 0) {
    parts.push(`Removed ${removed.map((m) => normalizeEmail(m.email)).join(', ')}`)
  }
  if (roleChanged.length > 0) {
    parts.push(
      `Changed role for ${roleChanged.map((m) => `${normalizeEmail(m.email)} (${m.role})`).join(', ')}`,
    )
  }
  if (capacityChanged.length > 0 && parts.length === 0) {
    parts.push(
      `Updated capacity for ${capacityChanged.map((m) => `${normalizeEmail(m.email)} (${m.capacityHoursPerWeek}h/wk)`).join(', ')}`,
    )
  }

  if (parts.length === 0) return null

  return {
    taskId: null,
    type: 'team',
    summary: clampActivitySummary(parts.join('; ')),
  }
}

export function createActivityRecord(
  projectId: string,
  input: ActivityDraftInput,
  actorEmail: string,
  actorName: string,
  createdAt: string,
  id = `act-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
): TaskActivity {
  return {
    id,
    projectId,
    taskId: input.taskId,
    type: input.type,
    actorEmail: normalizeEmail(actorEmail),
    actorName: actorName.trim() || normalizeEmail(actorEmail),
    summary: clampActivitySummary(input.summary),
    data: input.data,
    mentions: input.mentions ?? [],
    createdAt,
  }
}
