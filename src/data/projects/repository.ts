import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  where,
  writeBatch,
  type DocumentReference,
  type Unsubscribe,
} from 'firebase/firestore'
import { isFullUserEmail } from '../../lib/auth/allowlist'
import { auth, db } from '../../lib/firebase'
import { formatDuration } from '../../lib/format'
import { formatTaskCode, normalizeEmail } from '../../lib/projects/shared'
import {
  clampActivitySummary,
  createActivityRecord,
  normalizeTags,
  type ActivityDraftInput,
} from '../../lib/projects/task-utils'
import { DEFAULT_DAILY_CAPACITY_HOURS, MAX_TIME_ENTRY_MINUTES } from '../../lib/projects/time-utils'
import { MAX_DISMISSED_INBOX_IDS } from '../../lib/projects/reports-utils'
import { stripUndefined } from '../clean'
import type {
  InboxState,
  Organization,
  PlannerItem,
  PlannerSettingsState,
  Project,
  ProjectTask,
  ProjectTimeEntry,
  RunningTimerState,
  TaskActivity,
  TaskDraft,
} from './types'

const PROJECT_LIST_LIMIT = 50
const CHILD_LIST_LIMIT = 500
/** Section 4 rule limit safety: keep child batch writes/deletes <= 20 per batch. */
const CHILD_BATCH_LIMIT = 20

function requireAuthContext() {
  if (!db || !auth) {
    throw new Error('Firebase is not initialized.')
  }
  const currentUser = auth.currentUser
  const uid = currentUser?.uid
  const rawEmail = currentUser?.email
  if (!uid || !rawEmail) {
    throw new Error('You must be signed in to access Projects data.')
  }
  return {
    firestore: db,
    uid,
    email: normalizeEmail(rawEmail),
    displayName: currentUser.displayName?.trim() || '',
  }
}

function sharedProjectsCollection() {
  const { firestore } = requireAuthContext()
  return collection(firestore, 'projects')
}

function sharedProjectDoc(projectId: string) {
  const { firestore } = requireAuthContext()
  return doc(firestore, 'projects', projectId)
}

function projectTasksCollection(projectId: string) {
  const { firestore } = requireAuthContext()
  return collection(firestore, 'projects', projectId, 'tasks')
}

function projectTaskDoc(projectId: string, taskId: string) {
  const { firestore } = requireAuthContext()
  return doc(firestore, 'projects', projectId, 'tasks', taskId)
}

function projectActivityCollection(projectId: string) {
  const { firestore } = requireAuthContext()
  return collection(firestore, 'projects', projectId, 'activity')
}

function projectActivityDoc(projectId: string, activityId: string) {
  const { firestore } = requireAuthContext()
  return doc(firestore, 'projects', projectId, 'activity', activityId)
}

function projectTimeEntriesCollection(projectId: string) {
  const { firestore } = requireAuthContext()
  return collection(firestore, 'projects', projectId, 'timeEntries')
}

function projectTimeEntryDoc(projectId: string, entryId: string) {
  const { firestore } = requireAuthContext()
  return doc(firestore, 'projects', projectId, 'timeEntries', entryId)
}

function userStateDoc(docId: string) {
  const { firestore, uid } = requireAuthContext()
  return doc(firestore, 'users', uid, 'state', docId)
}

function approvedUserDoc(email: string) {
  const { firestore } = requireAuthContext()
  return doc(firestore, 'approvedUsers', normalizeEmail(email))
}

function organizationsCollection() {
  const { firestore } = requireAuthContext()
  return collection(firestore, 'organizations')
}

function organizationDoc(orgId: string) {
  const { firestore } = requireAuthContext()
  return doc(firestore, 'organizations', orgId)
}

export function isPermissionDeniedError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('code' in error)) return false
  return String((error as { code?: unknown }).code) === 'permission-denied'
}

async function ensureApprovedUsers(emails: string[]): Promise<void> {
  const { email: actorEmail } = requireAuthContext()
  const targets = [...new Set(emails.map(normalizeEmail).filter((e) => e && !isFullUserEmail(e)))]
  if (targets.length === 0) return

  const nowIso = new Date().toISOString()
  await Promise.all(
    targets.map(async (targetEmail) => {
      const ref = approvedUserDoc(targetEmail)
      const existing = await getDoc(ref)
      if (existing.exists()) return
      await setDoc(ref, {
        email: targetEmail,
        invitedByEmail: actorEmail,
        createdAt: nowIso,
      })
    }),
  )
}

async function commitDeleteChildBatch(refs: DocumentReference[]) {
  const { firestore } = requireAuthContext()
  for (let index = 0; index < refs.length; index += CHILD_BATCH_LIMIT) {
    const batch = writeBatch(firestore)
    refs.slice(index, index + CHILD_BATCH_LIMIT).forEach((ref) => batch.delete(ref))
    await batch.commit()
  }
}

function normalizeTaskDoc(projectId: string, id: string, raw: Record<string, unknown>): ProjectTask {
  const data = raw as Partial<ProjectTask>
  return {
    ...(data as Omit<ProjectTask, 'id'>),
    id,
    projectId: data.projectId ?? projectId,
    code: typeof data.code === 'string' ? data.code : '',
    number: typeof data.number === 'number' ? data.number : 1,
    tags: Array.isArray(data.tags) ? data.tags : [],
    subtasks: Array.isArray(data.subtasks) ? data.subtasks : [],
    assigneeEmail: typeof data.assigneeEmail === 'string' ? normalizeEmail(data.assigneeEmail) : null,
    createdByEmail: typeof data.createdByEmail === 'string' ? normalizeEmail(data.createdByEmail) : '',
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : (data.createdAt ?? ''),
  }
}

export const projectsApi = {
  projects: {
    subscribe(
      onChange: (projects: Project[]) => void,
      onError: (error: Error) => void,
      isSuperAdmin = false,
    ): Unsubscribe {
      const { email } = requireAuthContext()
      const projectsQuery = isSuperAdmin
        ? query(sharedProjectsCollection(), limit(PROJECT_LIST_LIMIT))
        : query(
            sharedProjectsCollection(),
            where('participants', 'array-contains', email),
            limit(PROJECT_LIST_LIMIT),
          )

      return onSnapshot(
        projectsQuery,
        (snapshot) => {
          const list = snapshot.docs
            .map((item) => {
              const raw = item.data() as Partial<Project>
              return {
                ...(raw as Omit<Project, 'id'>),
                id: item.id,
                key: typeof raw.key === 'string' ? raw.key : 'PRJ',
                nextTaskNumber: typeof raw.nextTaskNumber === 'number' ? raw.nextTaskNumber : 1,
                team: Array.isArray(raw.team) ? raw.team : [],
                managers: Array.isArray(raw.managers) ? raw.managers : [],
                participants: Array.isArray(raw.participants) ? raw.participants : [],
              }
            })
            .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
          onChange(list)
        },
        (error) => {
          onError(error)
        },
      )
    },

    async add(project: Project): Promise<void> {
      requireAuthContext()
      await setDoc(sharedProjectDoc(project.id), stripUndefined(project))
    },

    async update(project: Project, activityInput?: ActivityDraftInput | null): Promise<void> {
      const { firestore, email, displayName } = requireAuthContext()
      const batch = writeBatch(firestore)
      batch.set(sharedProjectDoc(project.id), stripUndefined(project))

      if (activityInput) {
        const record = createActivityRecord(
          project.id,
          activityInput,
          email,
          displayName || email,
          project.updatedAt || new Date().toISOString(),
        )
        batch.set(projectActivityDoc(project.id, record.id), stripUndefined(record))
      }

      await batch.commit()
    },

    /**
     * Approves any newly added non-full invitees in `approvedUsers/{email}` first,
     * then updates `team`, `managers`, and `participants` together with a `team` activity entry.
     */
    async updateTeam(
      project: Project,
      nonFullEmailsToApprove: string[],
      activityInput?: ActivityDraftInput | null,
    ): Promise<void> {
      const { firestore, email, displayName } = requireAuthContext()
      await ensureApprovedUsers(nonFullEmailsToApprove)
      const batch = writeBatch(firestore)
      batch.set(sharedProjectDoc(project.id), stripUndefined(project))

      if (activityInput) {
        const record = createActivityRecord(
          project.id,
          activityInput,
          email,
          displayName || email,
          project.updatedAt || new Date().toISOString(),
        )
        batch.set(projectActivityDoc(project.id, record.id), stripUndefined(record))
      }

      await batch.commit()
    },

    /**
     * Deletes child subcollections (`tasks`, `activity`, `timeEntries`) first in
     * bounded batches, then deletes the parent `projects/{id}` document last.
     */
    async remove(projectId: string): Promise<void> {
      requireAuthContext()
      const [tasksSnap, activitySnap, timeSnap] = await Promise.all([
        getDocs(projectTasksCollection(projectId)),
        getDocs(projectActivityCollection(projectId)),
        getDocs(projectTimeEntriesCollection(projectId)),
      ])

      const childRefs: DocumentReference[] = [
        ...tasksSnap.docs.map((item) => item.ref),
        ...activitySnap.docs.map((item) => item.ref),
        ...timeSnap.docs.map((item) => item.ref),
      ]
      await commitDeleteChildBatch(childRefs)
      await deleteDoc(sharedProjectDoc(projectId))
    },
  },

  tasks: {
    subscribeForProject(
      projectId: string,
      onChange: (tasks: ProjectTask[]) => void,
      onError: (error: Error) => void,
    ): Unsubscribe {
      requireAuthContext()
      const tasksQuery = query(
        projectTasksCollection(projectId),
        orderBy('createdAt', 'desc'),
        limit(CHILD_LIST_LIMIT),
      )

      return onSnapshot(
        tasksQuery,
        (snapshot) => {
          const list = snapshot.docs.map((item) =>
            normalizeTaskDoc(projectId, item.id, item.data() as Record<string, unknown>),
          )
          onChange(list)
        },
        (error) => {
          onError(error)
        },
      )
    },

    /**
     * Creates a task inside a Firestore transaction: reads `projects/{projectId}.nextTaskNumber`,
     * writes the task + `"created"` activity entry, and increments `nextTaskNumber` atomically.
     */
    async create(draft: TaskDraft, explicitTaskId?: string): Promise<ProjectTask> {
      const { firestore, email, displayName } = requireAuthContext()
      const title = draft.title.trim()
      if (!title) {
        throw new Error('Task title is required.')
      }

      const projectRef = sharedProjectDoc(draft.projectId)
      const taskId =
        explicitTaskId ?? `task-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
      const activityId = `act-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
      const taskRef = projectTaskDoc(draft.projectId, taskId)
      const activityRef = projectActivityDoc(draft.projectId, activityId)

      return runTransaction(firestore, async (transaction) => {
        const projectSnap = await transaction.get(projectRef)
        if (!projectSnap.exists()) {
          throw new Error('Project not found.')
        }

        const projectData = projectSnap.data() as Partial<Project>
        const number =
          typeof projectData.nextTaskNumber === 'number' && projectData.nextTaskNumber >= 1
            ? Math.round(projectData.nextTaskNumber)
            : 1
        const key = typeof projectData.key === 'string' && projectData.key ? projectData.key : 'PRJ'
        const code = formatTaskCode(key, number)
        const nowIso = new Date().toISOString()

        const createdTask: ProjectTask = {
          id: taskId,
          projectId: draft.projectId,
          code,
          number,
          title,
          notes: draft.notes.trim() || undefined,
          status: draft.status,
          priority: draft.priority,
          dueDate: draft.dueDate,
          estimateMinutes: draft.estimateMinutes,
          tags: normalizeTags(draft.tags ?? []),
          subtasks: Array.isArray(draft.subtasks) ? draft.subtasks : [],
          assigneeEmail: draft.assigneeEmail ? normalizeEmail(draft.assigneeEmail) : null,
          reportingToEmail: draft.reportingToEmail ? normalizeEmail(draft.reportingToEmail) : null,
          department: draft.department,
          taskType: draft.taskType,
          closingStatus: draft.closingStatus,
          closingNote: draft.closingNote?.trim() || undefined,
          deliverables: Array.isArray(draft.deliverables) ? draft.deliverables : undefined,
          createdByEmail: email,
          createdAt: nowIso,
          updatedAt: nowIso,
          completedAt: draft.status === 'done' ? nowIso : null,
          milestoneId: draft.milestoneId.trim() || undefined,
        }

        const activity: TaskActivity = {
          id: activityId,
          projectId: draft.projectId,
          taskId,
          type: 'created',
          actorEmail: email,
          actorName: displayName || email,
          summary: `Created ${code}: ${title}`,
          mentions: [],
          createdAt: nowIso,
        }

        transaction.set(taskRef, stripUndefined(createdTask))
        transaction.set(activityRef, stripUndefined(activity))
        transaction.update(projectRef, {
          nextTaskNumber: number + 1,
          updatedAt: nowIso,
        })

        return createdTask
      })
    },

    async update(task: ProjectTask, activities: ActivityDraftInput[] = []): Promise<void> {
      const { firestore, email, displayName } = requireAuthContext()
      const nowIso = task.updatedAt || new Date().toISOString()
      const batch = writeBatch(firestore)

      batch.set(
        projectTaskDoc(task.projectId, task.id),
        stripUndefined({
          ...task,
          tags: normalizeTags(task.tags ?? []),
          subtasks: Array.isArray(task.subtasks) ? task.subtasks : [],
          assigneeEmail: task.assigneeEmail ? normalizeEmail(task.assigneeEmail) : null,
        }),
      )

      activities.forEach((item, index) => {
        const activityId = `act-${Date.now().toString(36)}-${index}-${Math.random().toString(36).slice(2, 6)}`
        const record = createActivityRecord(
          task.projectId,
          item,
          email,
          displayName || email,
          nowIso,
          activityId,
        )
        batch.set(projectActivityDoc(task.projectId, activityId), stripUndefined(record))
      })

      await batch.commit()
    },

    async remove(projectId: string, taskId: string): Promise<void> {
      requireAuthContext()
      await deleteDoc(projectTaskDoc(projectId, taskId))
    },
  },

  activity: {
    subscribeForTask(
      projectId: string,
      taskId: string,
      onChange: (items: TaskActivity[]) => void,
      onError: (error: Error) => void,
    ): Unsubscribe {
      requireAuthContext()
      const activityQuery = query(
        projectActivityCollection(projectId),
        where('taskId', '==', taskId),
        limit(100),
      )

      return onSnapshot(
        activityQuery,
        (snapshot) => {
          const list = snapshot.docs
            .map((item) => {
              const raw = item.data() as Partial<TaskActivity>
              return {
                ...(raw as Omit<TaskActivity, 'id'>),
                id: item.id,
                projectId,
                taskId: raw.taskId ?? taskId,
                mentions: Array.isArray(raw.mentions) ? raw.mentions : [],
              }
            })
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
          onChange(list)
        },
        (error) => {
          onError(error)
        },
      )
    },

    subscribeRecentForProject(
      projectId: string,
      sinceIso: string,
      onChange: (items: TaskActivity[]) => void,
      onError: (error: Error) => void,
    ): Unsubscribe {
      requireAuthContext()
      const activityQuery = sinceIso
        ? query(
            projectActivityCollection(projectId),
            where('createdAt', '>', sinceIso),
            orderBy('createdAt', 'desc'),
            limit(50),
          )
        : query(projectActivityCollection(projectId), orderBy('createdAt', 'desc'), limit(50))

      return onSnapshot(
        activityQuery,
        (snapshot) => {
          const list = snapshot.docs.map((item) => {
            const raw = item.data() as Partial<TaskActivity>
            return {
              ...(raw as Omit<TaskActivity, 'id'>),
              id: item.id,
              projectId,
              taskId: raw.taskId ?? null,
              mentions: Array.isArray(raw.mentions) ? raw.mentions : [],
            }
          })
          onChange(list)
        },
        (error) => {
          onError(error)
        },
      )
    },

    async addComment(
      projectId: string,
      taskId: string,
      summary: string,
      mentions: string[],
    ): Promise<TaskActivity> {
      const { email, displayName } = requireAuthContext()
      const text = clampActivitySummary(summary)
      if (!text) {
        throw new Error('Comment cannot be empty.')
      }

      const nowIso = new Date().toISOString()
      const record = createActivityRecord(
        projectId,
        {
          taskId,
          type: 'comment',
          summary: text,
          mentions: [...new Set(mentions.map(normalizeEmail).filter(Boolean))],
        },
        email,
        displayName || email,
        nowIso,
      )
      await setDoc(projectActivityDoc(projectId, record.id), stripUndefined(record))
      return record
    },

    async deleteComment(projectId: string, activityId: string): Promise<void> {
      requireAuthContext()
      await deleteDoc(projectActivityDoc(projectId, activityId))
    },
  },

  timer: {
    subscribe(
      onChange: (timer: RunningTimerState | null) => void,
      onError: (error: Error) => void,
    ): Unsubscribe {
      requireAuthContext()
      return onSnapshot(
        userStateDoc('timer'),
        (snap) => {
          if (!snap.exists()) {
            onChange(null)
            return
          }
          const raw = snap.data() as Partial<RunningTimerState>
          if (!raw.projectId || !raw.taskId || !raw.startedAt) {
            onChange(null)
            return
          }
          onChange({
            projectId: raw.projectId,
            taskId: raw.taskId,
            taskCode: raw.taskCode ?? '',
            taskTitle: raw.taskTitle ?? 'Task',
            startedAt: raw.startedAt,
          })
        },
        (error) => {
          onError(error)
        },
      )
    },

    async start(timer: RunningTimerState): Promise<void> {
      requireAuthContext()
      await setDoc(userStateDoc('timer'), stripUndefined(timer))
    },

    async stopAndSave(
      timer: RunningTimerState,
      date: string,
      minutes: number,
    ): Promise<ProjectTimeEntry> {
      const { firestore, email, displayName } = requireAuthContext()
      const boundedMinutes = Math.max(1, Math.min(MAX_TIME_ENTRY_MINUTES, Math.round(minutes)))
      const nowIso = new Date().toISOString()
      const entryId = `time-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`

      const entry: ProjectTimeEntry = {
        id: entryId,
        projectId: timer.projectId,
        taskId: timer.taskId,
        taskCode: timer.taskCode,
        userEmail: email,
        date,
        minutes: boundedMinutes,
        source: 'timer',
        createdAt: nowIso,
      }

      const prefix = timer.taskCode ? `${timer.taskCode}: ` : ''
      const activity = createActivityRecord(
        timer.projectId,
        {
          taskId: timer.taskId,
          type: 'time',
          summary: `${prefix}Logged ${formatDuration(boundedMinutes)} via timer`,
        },
        email,
        displayName || email,
        nowIso,
      )

      const batch = writeBatch(firestore)
      batch.set(projectTimeEntryDoc(timer.projectId, entryId), stripUndefined(entry))
      batch.set(projectActivityDoc(timer.projectId, activity.id), stripUndefined(activity))
      batch.delete(userStateDoc('timer'))
      await batch.commit()

      return entry
    },

    async discard(): Promise<void> {
      requireAuthContext()
      await deleteDoc(userStateDoc('timer'))
    },
  },

  timeEntries: {
    subscribeForTask(
      projectId: string,
      taskId: string,
      isManager: boolean,
      onChange: (entries: ProjectTimeEntry[]) => void,
      onError: (error: Error) => void,
    ): Unsubscribe {
      const { email } = requireAuthContext()
      // Member reads MUST filter by `userEmail` per Firestore rules.
      const entriesQuery = isManager
        ? query(projectTimeEntriesCollection(projectId), where('taskId', '==', taskId), limit(200))
        : query(
            projectTimeEntriesCollection(projectId),
            where('userEmail', '==', email),
            limit(200),
          )

      return onSnapshot(
        entriesQuery,
        (snapshot) => {
          const list = snapshot.docs
            .map((item) => {
              const raw = item.data() as Partial<ProjectTimeEntry>
              return {
                ...(raw as Omit<ProjectTimeEntry, 'id'>),
                id: item.id,
                projectId,
              }
            })
            .filter((entry) => entry.taskId === taskId)
            .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
          onChange(list)
        },
        (error) => {
          onError(error)
        },
      )
    },

    subscribeForProjectWeek(
      projectId: string,
      weekStart: string,
      weekEnd: string,
      isManager: boolean,
      onChange: (entries: ProjectTimeEntry[]) => void,
      onError: (error: Error) => void,
    ): Unsubscribe {
      const { email } = requireAuthContext()
      // Member reads MUST filter by `userEmail` per Firestore rules; Managers query date range directly.
      const entriesQuery = isManager
        ? query(
            projectTimeEntriesCollection(projectId),
            where('date', '>=', weekStart),
            where('date', '<=', weekEnd),
            limit(500),
          )
        : query(
            projectTimeEntriesCollection(projectId),
            where('userEmail', '==', email),
            limit(500),
          )

      return onSnapshot(
        entriesQuery,
        (snapshot) => {
          const list = snapshot.docs
            .map((item) => {
              const raw = item.data() as Partial<ProjectTimeEntry>
              return {
                ...(raw as Omit<ProjectTimeEntry, 'id'>),
                id: item.id,
                projectId,
              }
            })
            .filter((entry) => entry.date >= weekStart && entry.date <= weekEnd)
            .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
          onChange(list)
        },
        (error) => {
          onError(error)
        },
      )
    },

    async createManual(input: {
      projectId: string
      taskId: string
      taskCode: string
      date: string
      minutes: number
      note?: string
    }): Promise<ProjectTimeEntry> {
      const { firestore, email, displayName } = requireAuthContext()
      const boundedMinutes = Math.max(
        1,
        Math.min(MAX_TIME_ENTRY_MINUTES, Math.round(input.minutes)),
      )
      const nowIso = new Date().toISOString()
      const entryId = `time-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`

      const entry: ProjectTimeEntry = {
        id: entryId,
        projectId: input.projectId,
        taskId: input.taskId,
        taskCode: input.taskCode,
        userEmail: email,
        date: input.date,
        minutes: boundedMinutes,
        note: input.note?.trim() || undefined,
        source: 'manual',
        createdAt: nowIso,
      }

      const prefix = input.taskCode ? `${input.taskCode}: ` : ''
      const activity = createActivityRecord(
        input.projectId,
        {
          taskId: input.taskId,
          type: 'time',
          summary: `${prefix}Logged ${formatDuration(boundedMinutes)} on ${input.date}`,
        },
        email,
        displayName || email,
        nowIso,
      )

      const batch = writeBatch(firestore)
      batch.set(projectTimeEntryDoc(input.projectId, entryId), stripUndefined(entry))
      batch.set(projectActivityDoc(input.projectId, activity.id), stripUndefined(activity))
      await batch.commit()

      return entry
    },

    async update(entry: ProjectTimeEntry): Promise<void> {
      requireAuthContext()
      await setDoc(
        projectTimeEntryDoc(entry.projectId, entry.id),
        stripUndefined({
          ...entry,
          minutes: Math.max(1, Math.min(MAX_TIME_ENTRY_MINUTES, Math.round(entry.minutes))),
          note: entry.note?.trim() || undefined,
        }),
      )
    },

    async remove(projectId: string, entryId: string): Promise<void> {
      requireAuthContext()
      await deleteDoc(projectTimeEntryDoc(projectId, entryId))
    },
  },

  planner: {
    subscribeDay(
      date: string,
      onChange: (items: PlannerItem[]) => void,
      onError: (error: Error) => void,
    ): Unsubscribe {
      requireAuthContext()
      return onSnapshot(
        userStateDoc(`planner-${date}`),
        (snap) => {
          if (!snap.exists()) {
            onChange([])
            return
          }
          const data = snap.data() as { items?: PlannerItem[] }
          onChange(Array.isArray(data.items) ? data.items : [])
        },
        (error) => {
          onError(error)
        },
      )
    },

    async saveDay(date: string, items: PlannerItem[]): Promise<void> {
      requireAuthContext()
      await setDoc(userStateDoc(`planner-${date}`), { items })
    },

    async moveUnfinishedToTomorrow(
      fromDate: string,
      toDate: string,
      itemsToMove: PlannerItem[],
      remainingToday: PlannerItem[],
    ): Promise<void> {
      const { firestore } = requireAuthContext()
      const toRef = userStateDoc(`planner-${toDate}`)
      const fromRef = userStateDoc(`planner-${fromDate}`)

      const toSnap = await getDoc(toRef)
      const existingTomorrow = toSnap.exists()
        ? ((toSnap.data() as { items?: PlannerItem[] }).items ?? [])
        : []

      const seen = new Set(existingTomorrow.map((item) => `${item.projectId}:${item.taskId}`))
      const mergedTomorrow = [...existingTomorrow]
      for (const item of itemsToMove) {
        const key = `${item.projectId}:${item.taskId}`
        if (!seen.has(key)) {
          seen.add(key)
          mergedTomorrow.push(item)
        }
      }

      const batch = writeBatch(firestore)
      batch.set(toRef, { items: mergedTomorrow })
      batch.set(fromRef, { items: remainingToday })
      await batch.commit()
    },

    subscribeSettings(
      onChange: (settings: PlannerSettingsState) => void,
      onError: (error: Error) => void,
    ): Unsubscribe {
      requireAuthContext()
      return onSnapshot(
        userStateDoc('planner-settings'),
        (snap) => {
          if (!snap.exists()) {
            onChange({ dailyCapacityHours: DEFAULT_DAILY_CAPACITY_HOURS })
            return
          }
          const data = snap.data() as Partial<PlannerSettingsState>
          const hours =
            typeof data.dailyCapacityHours === 'number' && data.dailyCapacityHours > 0
              ? data.dailyCapacityHours
              : DEFAULT_DAILY_CAPACITY_HOURS
          onChange({ dailyCapacityHours: hours })
        },
        (error) => {
          onError(error)
        },
      )
    },

    async saveSettings(settings: PlannerSettingsState): Promise<void> {
      requireAuthContext()
      await setDoc(userStateDoc('planner-settings'), stripUndefined(settings))
    },
  },

  inbox: {
    subscribe(
      onChange: (state: InboxState) => void,
      onError: (error: Error) => void,
    ): Unsubscribe {
      requireAuthContext()
      return onSnapshot(
        userStateDoc('inbox'),
        (snap) => {
          if (!snap.exists()) {
            onChange({ lastSeenAt: '', dismissed: [] })
            return
          }
          const raw = snap.data() as Partial<InboxState>
          onChange({
            lastSeenAt: typeof raw.lastSeenAt === 'string' ? raw.lastSeenAt : '',
            dismissed: Array.isArray(raw.dismissed)
              ? raw.dismissed.slice(-MAX_DISMISSED_INBOX_IDS)
              : [],
          })
        },
        (error) => {
          onError(error)
        },
      )
    },

    async save(state: InboxState): Promise<void> {
      requireAuthContext()
      await setDoc(
        userStateDoc('inbox'),
        stripUndefined({
          lastSeenAt: state.lastSeenAt,
          dismissed: state.dismissed.slice(-MAX_DISMISSED_INBOX_IDS),
        }),
      )
    },
  },

  organizations: {
    subscribe(
      isSuperAdmin: boolean,
      onChange: (orgs: Organization[]) => void,
      onError?: (error: Error) => void,
    ): Unsubscribe {
      const { email } = requireAuthContext()
      const orgQuery = isSuperAdmin
        ? query(organizationsCollection(), limit(50))
        : query(
            organizationsCollection(),
            where('memberEmails', 'array-contains', email),
            limit(50),
          )

      return onSnapshot(
        orgQuery,
        (snapshot) => {
          const list = snapshot.docs
            .map((item) => {
              const raw = item.data() as Partial<Organization>
              const ownerEmail = typeof raw.ownerEmail === 'string' ? normalizeEmail(raw.ownerEmail) : ''
              const adminEmails = Array.isArray(raw.adminEmails)
                ? raw.adminEmails.map((e) => normalizeEmail(String(e))).filter(Boolean)
                : ownerEmail
                  ? [ownerEmail]
                  : []
              return {
                id: item.id,
                name: typeof raw.name === 'string' ? raw.name : 'Organization',
                description: typeof raw.description === 'string' ? raw.description : undefined,
                ownerEmail,
                adminEmails,
                members: Array.isArray(raw.members) ? raw.members : [],
                memberEmails: Array.isArray(raw.memberEmails) ? raw.memberEmails : [],
                createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : '',
                updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
              } satisfies Organization
            })
            .sort((a, b) => a.name.localeCompare(b.name))
          onChange(list)
        },
        (error) => {
          onError?.(error)
        },
      )
    },

    async save(org: Organization, emailsToApprove: string[] = []): Promise<void> {
      requireAuthContext()
      if (emailsToApprove.length > 0) {
        await ensureApprovedUsers(emailsToApprove)
      }
      await setDoc(organizationDoc(org.id), stripUndefined(org))
    },

    async remove(orgId: string): Promise<void> {
      requireAuthContext()
      await deleteDoc(organizationDoc(orgId))
    },
  },

  approvedUsers: {
    subscribe(
      onChange: (emails: string[]) => void,
      onError?: (error: Error) => void,
    ): Unsubscribe {
      const { firestore } = requireAuthContext()
      return onSnapshot(
        query(collection(firestore, 'approvedUsers'), limit(100)),
        (snapshot) => {
          onChange(snapshot.docs.map((item) => normalizeEmail(item.id)).filter(Boolean))
        },
        (error) => {
          onError?.(error)
        },
      )
    },
  },
}
