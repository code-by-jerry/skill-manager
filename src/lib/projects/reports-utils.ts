import type {
  InboxState,
  Project,
  ProjectColor,
  ProjectTask,
  ProjectTimeEntry,
  TaskActivity,
} from '../../data/projects/types'
import { addDays, parseISODate, toISODate } from '../date'
import { formatDuration } from '../format'
import { isProjectManager, normalizeEmail } from './shared'
import { getMemberDisplayName } from './task-utils'

export const MAX_DISMISSED_INBOX_IDS = 200

export type InboxItemKind =
  | 'assigned'
  | 'due'
  | 'overdue'
  | 'upcoming'
  | 'project-due'
  | 'blocked'
  | 'comment'
  | 'mention'
  | 'status'
  | 'team'

export interface InboxItem {
  id: string
  kind: InboxItemKind
  projectId: string
  taskId: string | null
  taskCode?: string
  title: string
  detail: string
  timestamp: string
  unread: boolean
}

export function deriveInboxItems(input: {
  projects: Project[]
  tasks: ProjectTask[]
  activities: TaskActivity[]
  myEmail: string
  today: string
  inboxState: InboxState
}): InboxItem[] {
  const email = normalizeEmail(input.myEmail)
  if (!email) return []

  const projectMap = new Map(input.projects.map((p) => [p.id, p]))
  const taskMap = new Map(input.tasks.map((t) => [t.id, t]))
  const dismissedSet = new Set(input.inboxState.dismissed)
  const tomorrow = toISODate(addDays(parseISODate(input.today), 1))
  const inSevenDays = toISODate(addDays(parseISODate(input.today), 7))
  const todayMidnightIso = `${input.today}T00:00:00.000Z`

  const items: InboxItem[] = []
  const seenIds = new Set<string>()

  const pushItem = (raw: Omit<InboxItem, 'unread'>) => {
    if (seenIds.has(raw.id) || dismissedSet.has(raw.id)) return
    seenIds.add(raw.id)
    const unread = !input.inboxState.lastSeenAt || raw.timestamp > input.inboxState.lastSeenAt
    items.push({ ...raw, unread })
  }

  for (const project of input.projects) {
    if (project.archived || project.status !== 'active' || !project.dueDate) continue
    if (!project.participants.map(normalizeEmail).includes(email)) continue
    if (project.dueDate <= inSevenDays) {
      pushItem({
        id: `project-due:${project.id}:${project.dueDate}`,
        kind: 'project-due',
        projectId: project.id,
        taskId: null,
        title: `${project.name} · Target date`,
        detail:
          project.dueDate < input.today
            ? `Project target was ${project.dueDate}`
            : project.dueDate === input.today
              ? 'Project target is today'
              : `Project due ${project.dueDate}`,
        timestamp: todayMidnightIso,
      })
    }
  }

  for (const task of input.tasks) {
    const project = projectMap.get(task.projectId)
    if (!project || project.archived || task.status === 'done') continue

    const isMine =
      (task.assigneeEmail && normalizeEmail(task.assigneeEmail) === email) ||
      (!task.assigneeEmail && normalizeEmail(task.createdByEmail) === email)
    if (!isMine) continue

    const label = task.code ? `${task.code} · ${task.title}` : task.title
    if (task.dueDate && task.dueDate < input.today) {
      pushItem({
        id: `overdue:${task.id}:${input.today}`,
        kind: 'overdue',
        projectId: task.projectId,
        taskId: task.id,
        taskCode: task.code,
        title: label,
        detail: `${project.name} · Was due ${task.dueDate}`,
        timestamp: todayMidnightIso,
      })
    } else if (task.dueDate && (task.dueDate === input.today || task.dueDate === tomorrow)) {
      pushItem({
        id: `due:${task.id}:${task.dueDate}`,
        kind: 'due',
        projectId: task.projectId,
        taskId: task.id,
        taskCode: task.code,
        title: label,
        detail: `${project.name} · ${task.dueDate === input.today ? 'Due today' : 'Due tomorrow'}`,
        timestamp: todayMidnightIso,
      })
    } else if (task.dueDate && task.dueDate > tomorrow && task.dueDate <= inSevenDays) {
      pushItem({
        id: `upcoming:${task.id}:${task.dueDate}`,
        kind: 'upcoming',
        projectId: task.projectId,
        taskId: task.id,
        taskCode: task.code,
        title: label,
        detail: `${project.name} · Due ${task.dueDate}`,
        timestamp: todayMidnightIso,
      })
    } else if (task.status === 'blocked') {
      pushItem({
        id: `blocked:${task.id}`,
        kind: 'blocked',
        projectId: task.projectId,
        taskId: task.id,
        taskCode: task.code,
        title: label,
        detail: `${project.name} · Task is blocked`,
        timestamp: todayMidnightIso,
      })
    }
  }

  for (const act of input.activities) {
    const project = projectMap.get(act.projectId)
    if (!project) continue
    if (normalizeEmail(act.actorEmail) === email) continue

    const task = act.taskId ? taskMap.get(act.taskId) : undefined
    const isTaskOwnerOrAssignee = Boolean(
      task &&
        (normalizeEmail(task.createdByEmail) === email ||
          (task.assigneeEmail && normalizeEmail(task.assigneeEmail) === email)),
    )
    const mentionsMe = (act.mentions ?? []).some((m) => normalizeEmail(m) === email)
    const actor = act.actorName || getMemberDisplayName(act.actorEmail, project.team)

    if (act.type === 'assignee' && act.data?.to && normalizeEmail(act.data.to) === email) {
      pushItem({
        id: `act:${act.id}`,
        kind: 'assigned',
        projectId: act.projectId,
        taskId: act.taskId,
        taskCode: task?.code,
        title: task ? `${task.code ? `${task.code} · ` : ''}${task.title}` : act.summary,
        detail: `${project.name} · Assigned by ${actor}`,
        timestamp: act.createdAt,
      })
      continue
    }

    if (mentionsMe) {
      pushItem({
        id: `act:${act.id}`,
        kind: 'mention',
        projectId: act.projectId,
        taskId: act.taskId,
        taskCode: task?.code,
        title: task ? `${task.code ? `${task.code} · ` : ''}${task.title}` : project.name,
        detail: `${actor}: ${act.summary}`,
        timestamp: act.createdAt,
      })
      continue
    }

    if (act.type === 'comment' && isTaskOwnerOrAssignee) {
      pushItem({
        id: `act:${act.id}`,
        kind: 'comment',
        projectId: act.projectId,
        taskId: act.taskId,
        taskCode: task?.code,
        title: task ? `${task.code ? `${task.code} · ` : ''}${task.title}` : project.name,
        detail: `${actor}: ${act.summary}`,
        timestamp: act.createdAt,
      })
      continue
    }

    if (act.type === 'status' && isTaskOwnerOrAssignee) {
      pushItem({
        id: `act:${act.id}`,
        kind: 'status',
        projectId: act.projectId,
        taskId: act.taskId,
        taskCode: task?.code,
        title: task ? `${task.code ? `${task.code} · ` : ''}${task.title}` : project.name,
        detail: `${actor} · ${act.summary}`,
        timestamp: act.createdAt,
      })
      continue
    }

    if (act.type === 'team' && act.summary.toLowerCase().includes(email)) {
      pushItem({
        id: `act:${act.id}`,
        kind: 'team',
        projectId: act.projectId,
        taskId: null,
        title: `Added to ${project.name}`,
        detail: `${actor} · ${act.summary}`,
        timestamp: act.createdAt,
      })
    }
  }

  return items.sort((a, b) => b.timestamp.localeCompare(a.timestamp) || b.id.localeCompare(a.id))
}

export interface WorkloadMemberRow {
  email: string
  displayName: string
  capacityHours: number
  capacityMinutes: number
  estimatedMinutes: number
  unestimatedCount: number
  percent: number
  status: 'under' | 'near' | 'over'
  tasks: ProjectTask[]
}

export function buildWeeklyWorkload(input: {
  projects: Project[]
  tasks: ProjectTask[]
  weekDates: string[]
  today: string
  viewerEmail: string
  viewerUid: string | null | undefined
  projectFilter?: string
}): {
  members: WorkloadMemberRow[]
  unassignedCount: number
  totalUnestimatedCount: number
} {
  const weekStart = input.weekDates[0]
  const weekEnd = input.weekDates[input.weekDates.length - 1]

  const managedProjects = input.projects.filter(
    (p) =>
      !p.archived &&
      isProjectManager(p, input.viewerEmail, input.viewerUid) &&
      (!input.projectFilter || input.projectFilter === 'all' || p.id === input.projectFilter),
  )
  const managedIds = new Set(managedProjects.map((p) => p.id))

  const memberMap = new Map<
    string,
    {
      email: string
      displayName: string
      capacityHours: number
      tasks: ProjectTask[]
    }
  >()

  for (const proj of managedProjects) {
    for (const m of proj.team) {
      const email = normalizeEmail(m.email)
      const cap =
        Number.isFinite(m.capacityHoursPerWeek) && m.capacityHoursPerWeek > 0
          ? m.capacityHoursPerWeek
          : 40
      const existing = memberMap.get(email)
      if (!existing) {
        memberMap.set(email, {
          email,
          displayName: m.name?.trim() || email,
          capacityHours: cap,
          tasks: [],
        })
      } else {
        memberMap.set(email, {
          ...existing,
          displayName: existing.displayName === existing.email && m.name?.trim() ? m.name.trim() : existing.displayName,
          capacityHours: Math.max(existing.capacityHours, cap),
        })
      }
    }
  }

  let unassignedCount = 0
  let totalUnestimatedCount = 0

  for (const task of input.tasks) {
    if (!managedIds.has(task.projectId)) continue
    if (task.status === 'done') continue
    if (!task.dueDate) continue

    const isDueInWeek = task.dueDate >= weekStart && task.dueDate <= weekEnd
    const isOverdueOpen = task.dueDate < input.today
    if (!isDueInWeek && !isOverdueOpen) continue

    if (!task.estimateMinutes || task.estimateMinutes <= 0) {
      totalUnestimatedCount += 1
    }

    if (!task.assigneeEmail) {
      unassignedCount += 1
      continue
    }

    const email = normalizeEmail(task.assigneeEmail)
    const entry = memberMap.get(email)
    if (entry) {
      entry.tasks.push(task)
    }
  }

  const members: WorkloadMemberRow[] = [...memberMap.values()]
    .map((entry) => {
      let estimatedMinutes = 0
      let unestimatedCount = 0
      for (const t of entry.tasks) {
        if (t.estimateMinutes && t.estimateMinutes > 0) {
          estimatedMinutes += t.estimateMinutes
        } else {
          unestimatedCount += 1
        }
      }
      const capacityMinutes = Math.round(entry.capacityHours * 60)
      const ratio = capacityMinutes > 0 ? estimatedMinutes / capacityMinutes : 0
      const status: 'under' | 'near' | 'over' =
        ratio > 1 ? 'over' : ratio >= 0.85 ? 'near' : 'under'

      return {
        email: entry.email,
        displayName: entry.displayName,
        capacityHours: entry.capacityHours,
        capacityMinutes,
        estimatedMinutes,
        unestimatedCount,
        percent: Math.round(ratio * 100),
        status,
        tasks: [...entry.tasks].sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? '')),
      }
    })
    .sort((a, b) => b.percent - a.percent || b.estimatedMinutes - a.estimatedMinutes)

  return { members, unassignedCount, totalUnestimatedCount }
}

export interface ProjectReportSummary {
  totalMinutes: number
  byProject: Array<{
    projectId: string
    projectName: string
    color: ProjectColor
    minutes: number
    entriesCount: number
  }>
  byPerson: Array<{
    email: string
    displayName: string
    minutes: number
    entriesCount: number
  }>
  byTask: Array<{
    taskId: string
    projectId: string
    taskCode: string
    taskTitle: string
    minutes: number
    estimateMinutes?: number
    varianceMinutes: number | null
  }>
  taskCounts: {
    completedInRange: number
    overdueNow: number
    createdInRange: number
  }
}

export function buildProjectTimeReport(input: {
  projects: Project[]
  tasks: ProjectTask[]
  entries: ProjectTimeEntry[]
  from: string
  to: string
  today: string
  projectFilter?: string
}): ProjectReportSummary {
  const projectMap = new Map(input.projects.map((p) => [p.id, p]))
  const taskMap = new Map(input.tasks.map((t) => [t.id, t]))
  const filterProjectId =
    input.projectFilter && input.projectFilter !== 'all' ? input.projectFilter : null

  const scopedTasks = input.tasks.filter(
    (t) => !filterProjectId || t.projectId === filterProjectId,
  )
  const scopedEntries = input.entries.filter(
    (e) =>
      e.date >= input.from &&
      e.date <= input.to &&
      (!filterProjectId || e.projectId === filterProjectId),
  )

  let totalMinutes = 0
  const byProjectMap = new Map<
    string,
    { projectId: string; projectName: string; color: ProjectColor; minutes: number; entriesCount: number }
  >()
  const byPersonMap = new Map<
    string,
    { email: string; displayName: string; minutes: number; entriesCount: number }
  >()
  const byTaskMinutes = new Map<string, number>()

  for (const entry of scopedEntries) {
    const mins = Math.max(0, Math.round(entry.minutes))
    totalMinutes += mins

    const project = projectMap.get(entry.projectId)
    const pRow = byProjectMap.get(entry.projectId) ?? {
      projectId: entry.projectId,
      projectName: project?.name ?? 'Project',
      color: project?.color ?? 'accent',
      minutes: 0,
      entriesCount: 0,
    }
    pRow.minutes += mins
    pRow.entriesCount += 1
    byProjectMap.set(entry.projectId, pRow)

    const email = normalizeEmail(entry.userEmail)
    const personRow = byPersonMap.get(email) ?? {
      email,
      displayName: getMemberDisplayName(email, project?.team),
      minutes: 0,
      entriesCount: 0,
    }
    personRow.minutes += mins
    personRow.entriesCount += 1
    byPersonMap.set(email, personRow)

    byTaskMinutes.set(entry.taskId, (byTaskMinutes.get(entry.taskId) ?? 0) + mins)
  }

  const taskIdsToShow = new Set<string>(byTaskMinutes.keys())
  for (const t of scopedTasks) {
    if (t.estimateMinutes && t.estimateMinutes > 0) {
      taskIdsToShow.add(t.id)
    }
  }

  const byTask = [...taskIdsToShow]
    .map((taskId) => {
      const t = taskMap.get(taskId)
      const mins = byTaskMinutes.get(taskId) ?? 0
      const matchingEntry = scopedEntries.find((e) => e.taskId === taskId)
      const estimate = t?.estimateMinutes
      return {
        taskId,
        projectId: t?.projectId ?? matchingEntry?.projectId ?? '',
        taskCode: t?.code ?? matchingEntry?.taskCode ?? '',
        taskTitle: t?.title ?? matchingEntry?.taskCode ?? 'Task',
        minutes: mins,
        estimateMinutes: estimate,
        varianceMinutes: estimate ? mins - estimate : null,
      }
    })
    .filter((row) => row.minutes > 0 || (row.estimateMinutes ?? 0) > 0)
    .sort((a, b) => b.minutes - a.minutes || (b.estimateMinutes ?? 0) - (a.estimateMinutes ?? 0))

  let completedInRange = 0
  let overdueNow = 0
  let createdInRange = 0

  for (const t of scopedTasks) {
    const createdDate = t.createdAt.slice(0, 10)
    if (createdDate >= input.from && createdDate <= input.to) {
      createdInRange += 1
    }
    if (t.completedAt) {
      const doneDate = t.completedAt.slice(0, 10)
      if (doneDate >= input.from && doneDate <= input.to) {
        completedInRange += 1
      }
    }
    if (t.status !== 'done' && t.dueDate && t.dueDate < input.today) {
      overdueNow += 1
    }
  }

  return {
    totalMinutes,
    byProject: [...byProjectMap.values()].sort((a, b) => b.minutes - a.minutes),
    byPerson: [...byPersonMap.values()].sort((a, b) => b.minutes - a.minutes),
    byTask,
    taskCounts: {
      completedInRange,
      overdueNow,
      createdInRange,
    },
  }
}

function escapeCsvCell(value: string | number): string {
  const str = String(value)
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function toProjectReportCsv(input: {
  entries: ProjectTimeEntry[]
  projects: Project[]
  tasks: ProjectTask[]
}): string {
  const projectMap = new Map(input.projects.map((p) => [p.id, p]))
  const taskMap = new Map(input.tasks.map((t) => [t.id, t]))

  const header = ['Date', 'Project', 'Task Code', 'Task Title', 'Person', 'Duration', 'Minutes', 'Source', 'Note']
  const rows = [...input.entries]
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
    .map((entry) => {
      const project = projectMap.get(entry.projectId)
      const task = taskMap.get(entry.taskId)
      return [
        entry.date,
        project?.name ?? entry.projectId,
        entry.taskCode || task?.code || '',
        task?.title ?? '',
        getMemberDisplayName(entry.userEmail, project?.team),
        formatDuration(entry.minutes),
        entry.minutes,
        entry.source,
        entry.note ?? '',
      ]
        .map(escapeCsvCell)
        .join(',')
    })

  return [header.join(','), ...rows].join('\n')
}
