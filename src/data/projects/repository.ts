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
import { formatTaskCode, normalizeEmail } from '../../lib/projects/shared'
import { stripUndefined } from '../clean'
import type { Project, ProjectTask, TaskActivity, TaskDraft } from './types'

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

function approvedUserDoc(email: string) {
  const { firestore } = requireAuthContext()
  return doc(firestore, 'approvedUsers', normalizeEmail(email))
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
    ): Unsubscribe {
      const { email } = requireAuthContext()
      const projectsQuery = query(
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

    async update(project: Project): Promise<void> {
      requireAuthContext()
      await setDoc(sharedProjectDoc(project.id), stripUndefined(project))
    },

    /**
     * Approves any newly added non-full invitees in `approvedUsers/{email}` first,
     * then updates `team`, `managers`, and `participants` together on the project doc.
     */
    async updateTeam(project: Project, nonFullEmailsToApprove: string[]): Promise<void> {
      requireAuthContext()
      await ensureApprovedUsers(nonFullEmailsToApprove)
      await setDoc(sharedProjectDoc(project.id), stripUndefined(project))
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
          tags: Array.isArray(draft.tags) ? draft.tags : [],
          subtasks: Array.isArray(draft.subtasks) ? draft.subtasks : [],
          assigneeEmail: draft.assigneeEmail ? normalizeEmail(draft.assigneeEmail) : null,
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

    async update(task: ProjectTask): Promise<void> {
      requireAuthContext()
      await setDoc(
        projectTaskDoc(task.projectId, task.id),
        stripUndefined({
          ...task,
          tags: Array.isArray(task.tags) ? task.tags : [],
          subtasks: Array.isArray(task.subtasks) ? task.subtasks : [],
          assigneeEmail: task.assigneeEmail ? normalizeEmail(task.assigneeEmail) : null,
        }),
      )
    },

    async remove(projectId: string, taskId: string): Promise<void> {
      requireAuthContext()
      await deleteDoc(projectTaskDoc(projectId, taskId))
    },
  },
}
