import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentReference,
} from 'firebase/firestore'
import { auth, db } from '../../lib/firebase'
import { buildProjectMigrationPlan, normalizeEmail } from '../../lib/projects/shared'
import { stripUndefined } from '../clean'
import type { LegacyProject, LegacyProjectTask, Project } from './types'

const CHILD_BATCH_LIMIT = 20
const DELETE_BATCH_LIMIT = 500

export type MigrationProgressCallback = (done: number, total: number) => void

export interface ProjectMigrationPreview {
  legacyProjectCount: number
  legacyTaskCount: number
  sharedOwnedProjectCount: number
  sharedOwnedTaskCount: number
  migrationDone: boolean
  migratedAt: string | null
  verifiedMatches: boolean
  pendingProjectsCount: number
  pendingTasksCount: number
}

function requireUser() {
  if (!db || !auth) {
    throw new Error('Firebase is not initialized.')
  }
  const user = auth.currentUser
  if (!user?.uid || !user.email) {
    throw new Error('You must be signed in to migrate Projects.')
  }
  return {
    firestore: db,
    uid: user.uid,
    email: normalizeEmail(user.email),
    displayName: user.displayName?.trim() || '',
  }
}

async function loadMigrationInputs() {
  const { firestore, uid, email, displayName } = requireUser()

  const [legacyProjSnap, legacyTaskSnap, sharedProjSnap, migrationMetaSnap] = await Promise.all([
    getDocs(collection(firestore, 'users', uid, 'projects')),
    getDocs(collection(firestore, 'users', uid, 'tasks')),
    getDocs(query(collection(firestore, 'projects'), where('ownerUid', '==', uid))),
    getDoc(doc(firestore, 'users', uid, 'meta', 'migration')),
  ])

  const legacyProjects = legacyProjSnap.docs.map((item) => ({
    ...(item.data() as Omit<LegacyProject, 'id'>),
    id: item.id,
  }))
  const legacyTasks = legacyTaskSnap.docs.map((item) => ({
    ...(item.data() as Omit<LegacyProjectTask, 'id'>),
    id: item.id,
    subtasks: Array.isArray(item.data().subtasks) ? item.data().subtasks : [],
  }))
  const existingSharedProjects = sharedProjSnap.docs.map((item) => ({
    ...(item.data() as Omit<Project, 'id'>),
    id: item.id,
  }))

  const sharedTaskSnaps = await Promise.all(
    existingSharedProjects.map((project) =>
      getDocs(collection(firestore, 'projects', project.id, 'tasks')),
    ),
  )

  const existingTaskIdsByProject = new Map<string, Set<string>>()
  const existingMaxNumberByProject = new Map<string, number>()
  let sharedOwnedTaskCount = 0

  existingSharedProjects.forEach((project, idx) => {
    const snap = sharedTaskSnaps[idx]
    const idSet = new Set<string>()
    let maxNumber = 0
    snap.docs.forEach((taskDoc) => {
      idSet.add(taskDoc.id)
      const num = taskDoc.data().number
      if (typeof num === 'number' && num > maxNumber) maxNumber = num
    })
    sharedOwnedTaskCount += snap.size
    existingTaskIdsByProject.set(project.id, idSet)
    existingMaxNumberByProject.set(project.id, maxNumber)
  })

  const migrationMeta = migrationMetaSnap.exists()
    ? (migrationMetaSnap.data() as { projectsMigrated?: boolean; projectsMigratedAt?: string | null })
    : {}

  return {
    firestore,
    uid,
    email,
    displayName,
    legacyProjects,
    legacyTasks,
    legacyProjRefs: legacyProjSnap.docs.map((d) => d.ref),
    legacyTaskRefs: legacyTaskSnap.docs.map((d) => d.ref),
    existingSharedProjects,
    existingTaskIdsByProject,
    existingMaxNumberByProject,
    sharedOwnedTaskCount,
    migrationDone: Boolean(migrationMeta.projectsMigrated),
    migratedAt: typeof migrationMeta.projectsMigratedAt === 'string' ? migrationMeta.projectsMigratedAt : null,
  }
}

export async function inspectLegacyProjectsMigration(): Promise<ProjectMigrationPreview> {
  const inputs = await loadMigrationInputs()
  const plans = buildProjectMigrationPlan({
    legacyProjects: inputs.legacyProjects,
    legacyTasks: inputs.legacyTasks,
    existingSharedProjects: inputs.existingSharedProjects,
    existingTaskIdsByProject: inputs.existingTaskIdsByProject,
    existingMaxNumberByProject: inputs.existingMaxNumberByProject,
    ownerUid: inputs.uid,
    ownerEmail: inputs.email,
    ownerName: inputs.displayName,
    nowIso: new Date().toISOString(),
  })

  const pendingProjectsCount = plans.filter((p) => !p.projectAlreadyExists).length
  const pendingTasksCount = plans.reduce((sum, p) => sum + p.tasksToCreate.length, 0)

  const sharedProjectIds = new Set(inputs.existingSharedProjects.map((p) => p.id))
  const verifiedMatches =
    inputs.legacyProjects.length > 0 &&
    pendingProjectsCount === 0 &&
    pendingTasksCount === 0 &&
    inputs.legacyProjects.every((lp) => sharedProjectIds.has(lp.id)) &&
    inputs.legacyTasks.every((lt) => inputs.existingTaskIdsByProject.get(lt.projectId)?.has(lt.id))

  return {
    legacyProjectCount: inputs.legacyProjects.length,
    legacyTaskCount: inputs.legacyTasks.length,
    sharedOwnedProjectCount: inputs.existingSharedProjects.length,
    sharedOwnedTaskCount: inputs.sharedOwnedTaskCount,
    migrationDone: inputs.migrationDone,
    migratedAt: inputs.migratedAt,
    verifiedMatches,
    pendingProjectsCount,
    pendingTasksCount,
  }
}

/**
 * Copies `users/{uid}/projects` and `users/{uid}/tasks` into top-level `projects/{id}`:
 * 1) commits each missing `projects/{id}` doc first (`nextTaskNumber: 1`),
 * 2) writes its missing tasks in bounded batches (`<= 20`),
 * 3) bumps `nextTaskNumber` to N + 1,
 * 4) records `meta/migration.projectsMigrated`. Never deletes old documents.
 */
export async function migrateLegacyProjectsToShared(
  onProgress?: MigrationProgressCallback,
): Promise<{ projectsCreated: number; tasksCreated: number }> {
  const inputs = await loadMigrationInputs()
  const nowIso = new Date().toISOString()

  const plans = buildProjectMigrationPlan({
    legacyProjects: inputs.legacyProjects,
    legacyTasks: inputs.legacyTasks,
    existingSharedProjects: inputs.existingSharedProjects,
    existingTaskIdsByProject: inputs.existingTaskIdsByProject,
    existingMaxNumberByProject: inputs.existingMaxNumberByProject,
    ownerUid: inputs.uid,
    ownerEmail: inputs.email,
    ownerName: inputs.displayName,
    nowIso,
  })

  const projectsToCreate = plans.filter((p) => !p.projectAlreadyExists).length
  const tasksToCreate = plans.reduce((sum, p) => sum + p.tasksToCreate.length, 0)
  const totalSteps = projectsToCreate + tasksToCreate + 1
  let doneSteps = 0
  onProgress?.(0, totalSteps)

  for (const plan of plans) {
    const projectRef = doc(inputs.firestore, 'projects', plan.project.id)

    if (!plan.projectAlreadyExists) {
      // Project document must commit first so child task rule get() sees it.
      await setDoc(projectRef, stripUndefined(plan.project))
      doneSteps += 1
      onProgress?.(doneSteps, totalSteps)
    }

    for (let index = 0; index < plan.tasksToCreate.length; index += CHILD_BATCH_LIMIT) {
      const slice = plan.tasksToCreate.slice(index, index + CHILD_BATCH_LIMIT)
      const batch = writeBatch(inputs.firestore)
      for (const task of slice) {
        const taskRef = doc(inputs.firestore, 'projects', plan.project.id, 'tasks', task.id)
        batch.set(taskRef, stripUndefined(task))
      }
      await batch.commit()
      doneSteps += slice.length
      onProgress?.(doneSteps, totalSteps)
    }

    if (plan.finalNextTaskNumber > plan.project.nextTaskNumber) {
      await updateDoc(projectRef, {
        nextTaskNumber: plan.finalNextTaskNumber,
        updatedAt: nowIso,
      })
    }
  }

  await setDoc(
    doc(inputs.firestore, 'users', inputs.uid, 'meta', 'migration'),
    {
      projectsMigrated: true,
      projectsMigratedAt: nowIso,
    },
    { merge: true },
  )
  doneSteps = totalSteps
  onProgress?.(doneSteps, totalSteps)

  return { projectsCreated: projectsToCreate, tasksCreated: tasksToCreate }
}

/**
 * Deletes legacy `users/{uid}/projects` and `users/{uid}/tasks` copies only after
 * verifying that every legacy project and task ID exists in shared top-level `projects`.
 */
export async function deleteLegacyProjectsCopies(
  onProgress?: MigrationProgressCallback,
): Promise<number> {
  const inputs = await loadMigrationInputs()
  const preview = await inspectLegacyProjectsMigration()

  if (!preview.verifiedMatches) {
    throw new Error('Legacy project counts and IDs do not match shared projects yet.')
  }

  const refs: DocumentReference[] = [...inputs.legacyTaskRefs, ...inputs.legacyProjRefs]
  const total = refs.length
  let done = 0
  onProgress?.(0, total)

  for (let index = 0; index < refs.length; index += DELETE_BATCH_LIMIT) {
    const slice = refs.slice(index, index + DELETE_BATCH_LIMIT)
    const batch = writeBatch(inputs.firestore)
    slice.forEach((ref) => batch.delete(ref))
    await batch.commit()
    done += slice.length
    onProgress?.(done, total)
  }

  return refs.length
}
