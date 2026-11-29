import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  where,
  writeBatch,
  type DocumentReference,
  type Unsubscribe,
} from 'firebase/firestore'
import { auth, db } from '../../lib/firebase'
import { stripUndefined } from '../clean'
import type { Project, ProjectTask } from './types'

const COLLECTION_LIMIT = 500
const BATCH_LIMIT = 500

function requireUserContext() {
  if (!db || !auth) {
    throw new Error('Firebase is not initialized.')
  }
  const uid = auth.currentUser?.uid
  if (!uid) {
    throw new Error('You must be signed in to access Projects data.')
  }
  return { firestore: db, uid }
}

function projectsCollection(uid: string) {
  const { firestore } = requireUserContext()
  return collection(firestore, 'users', uid, 'projects')
}

function projectDoc(uid: string, projectId: string) {
  const { firestore } = requireUserContext()
  return doc(firestore, 'users', uid, 'projects', projectId)
}

function tasksCollection(uid: string) {
  const { firestore } = requireUserContext()
  return collection(firestore, 'users', uid, 'tasks')
}

function taskDoc(uid: string, taskId: string) {
  const { firestore } = requireUserContext()
  return doc(firestore, 'users', uid, 'tasks', taskId)
}

async function commitDeleteBatch(refs: DocumentReference[]) {
  const { firestore } = requireUserContext()

  for (let index = 0; index < refs.length; index += BATCH_LIMIT) {
    const batch = writeBatch(firestore)
    refs.slice(index, index + BATCH_LIMIT).forEach((ref) => batch.delete(ref))
    await batch.commit()
  }
}

export const projectsApi = {
  projects: {
    subscribe(
      onChange: (projects: Project[]) => void,
      onError: (error: Error) => void,
    ): Unsubscribe {
      const { uid } = requireUserContext()
      const projectsQuery = query(
        projectsCollection(uid),
        orderBy('createdAt', 'asc'),
        limit(COLLECTION_LIMIT),
      )

      return onSnapshot(
        projectsQuery,
        (snapshot) => {
          const list = snapshot.docs.map((item) => ({
            ...(item.data() as Omit<Project, 'id'>),
            id: item.id,
          }))
          onChange(list)
        },
        (error) => {
          onError(error)
        },
      )
    },

    async add(project: Project): Promise<void> {
      const { uid } = requireUserContext()
      await setDoc(projectDoc(uid, project.id), stripUndefined(project))
    },

    async update(project: Project): Promise<void> {
      const { uid } = requireUserContext()
      await setDoc(projectDoc(uid, project.id), stripUndefined(project))
    },

    /** Deletes the project and all of its tasks using batched writes. */
    async remove(projectId: string): Promise<void> {
      const { uid } = requireUserContext()
      const linkedTasks = await getDocs(
        query(tasksCollection(uid), where('projectId', '==', projectId)),
      )
      const refs: DocumentReference[] = [
        projectDoc(uid, projectId),
        ...linkedTasks.docs.map((item) => item.ref),
      ]
      await commitDeleteBatch(refs)
    },
  },

  tasks: {
    subscribe(
      onChange: (tasks: ProjectTask[]) => void,
      onError: (error: Error) => void,
    ): Unsubscribe {
      const { uid } = requireUserContext()
      const tasksQuery = query(
        tasksCollection(uid),
        orderBy('createdAt', 'desc'),
        limit(COLLECTION_LIMIT),
      )

      return onSnapshot(
        tasksQuery,
        (snapshot) => {
          const list = snapshot.docs.map((item) => ({
            ...(item.data() as Omit<ProjectTask, 'id'>),
            id: item.id,
            subtasks: Array.isArray(item.data().subtasks) ? item.data().subtasks : [],
          }))
          onChange(list)
        },
        (error) => {
          onError(error)
        },
      )
    },

    async add(task: ProjectTask): Promise<void> {
      const { uid } = requireUserContext()
      await setDoc(taskDoc(uid, task.id), stripUndefined(task))
    },

    async update(task: ProjectTask): Promise<void> {
      const { uid } = requireUserContext()
      await setDoc(taskDoc(uid, task.id), stripUndefined(task))
    },

    async remove(taskId: string): Promise<void> {
      const { uid } = requireUserContext()
      await deleteDoc(taskDoc(uid, taskId))
    },
  },
}
