import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentReference,
} from 'firebase/firestore'
import { auth, db } from '../lib/firebase'
import { toISODate } from '../lib/date'
import {
  buildProjectMigrationPlan,
  deriveRoleArrays,
  normalizeEmail,
} from '../lib/projects/shared'
import { stripUndefined } from './clean'
import {
  focusTasks,
  goals as seedGoals,
  learningItems,
  milestones as seedMilestones,
  seedActivityEvents,
  settings as defaultDemoSettings,
  skills as seedSkills,
} from './mock'
import { seedDemoLoans, seedMoneyEntries } from './money/mock'
import type { Loan, MoneyEntry, RecurringEntry } from './money/types'
import { seedProjects, seedTasks } from './projects/mock'
import type {
  LegacyProject,
  LegacyProjectTask,
  Project,
  ProjectData,
  ProjectTask,
  ProjectTimeEntry,
  TaskActivity,
} from './projects/types'
import type {
  ActivityEvent,
  FocusTask,
  LearningItem,
  Milestone,
  SkillRecord,
  StudyGoal,
  UserSettings,
} from './types'

const BATCH_LIMIT = 500
const CHILD_BATCH_LIMIT = 20

const LEGACY_KEYS = {
  study: 'loop-study-v1',
  money: 'loop-money-v1',
  projects: 'loop-projects-v1',
} as const

const PRIVATE_COLLECTIONS = [
  'moneyEntries',
  'accounts',
  'loans',
  'recurring',
  'learningItems',
  'skills',
  'milestones',
  'goals',
  'focusTasks',
  'activityEvents',
] as const

const LEGACY_PRIVATE_PROJECT_COLLECTIONS = ['projects', 'tasks'] as const

export interface MigrationMeta {
  localImportDone: boolean
  at: string | null
}

export interface BrowserStudyImport {
  items: LearningItem[]
  skills: SkillRecord[]
  milestones: Milestone[]
  goals: StudyGoal[]
  focus: FocusTask[]
  activityEvents: ActivityEvent[]
  settings?: UserSettings
}

export interface BrowserModulePreview<T> {
  present: boolean
  valid: boolean
  looksLikeUntouchedDemo: boolean
  countsLabel: string
  error?: string
  data: T | null
}

export interface BrowserImportPreview {
  study: BrowserModulePreview<BrowserStudyImport>
  money: BrowserModulePreview<MoneyEntry[]>
  projects: BrowserModulePreview<ProjectData>
  migration: MigrationMeta
}

export interface JsonBackupPayload {
  app?: string
  version: number
  exportedAt: string
  data: {
    moneyEntries: MoneyEntry[]
    loans: Loan[]
    recurring: RecurringEntry[]
    projects: LegacyProject[]
    tasks: LegacyProjectTask[]
    projectActivity?: TaskActivity[]
    projectTimeEntries?: ProjectTimeEntry[]
    learningItems: LearningItem[]
    skills: SkillRecord[]
    milestones: Milestone[]
    goals: StudyGoal[]
    focusTasks: FocusTask[]
    activityEvents: ActivityEvent[]
    settings?: UserSettings
  }
}

export type ProgressCallback = (done: number, total: number) => void

type BatchOperation =
  | { kind: 'set'; ref: DocumentReference; data: Record<string, unknown> }
  | { kind: 'delete'; ref: DocumentReference }

function requireUserContext() {
  if (!db || !auth) {
    throw new Error('Firebase is not initialized.')
  }
  const user = auth.currentUser
  const uid = user?.uid
  const rawEmail = user?.email
  if (!uid || !rawEmail) {
    throw new Error('You must be signed in to manage cloud data.')
  }
  return {
    firestore: db,
    uid,
    email: normalizeEmail(rawEmail),
    displayName: user.displayName?.trim() || '',
  }
}

function userCol(uid: string, name: string) {
  const { firestore } = requireUserContext()
  return collection(firestore, 'users', uid, name)
}

function userDoc(uid: string, name: string, id: string) {
  const { firestore } = requireUserContext()
  return doc(firestore, 'users', uid, name, id)
}

function metaDoc(uid: string, name: 'settings' | 'migration') {
  const { firestore } = requireUserContext()
  return doc(firestore, 'users', uid, 'meta', name)
}

async function commitOperations(ops: BatchOperation[], onProgress?: ProgressCallback) {
  const { firestore } = requireUserContext()
  const total = ops.length
  let done = 0
  onProgress?.(0, total)

  for (let index = 0; index < ops.length; index += BATCH_LIMIT) {
    const slice = ops.slice(index, index + BATCH_LIMIT)
    const batch = writeBatch(firestore)
    for (const op of slice) {
      if (op.kind === 'set') {
        batch.set(op.ref, stripUndefined(op.data))
      } else {
        batch.delete(op.ref)
      }
    }
    await batch.commit()
    done += slice.length
    onProgress?.(done, total)
  }
}

async function deleteOwnedSharedProjects(
  filterDemoOnly = false,
): Promise<number> {
  const { firestore, uid } = requireUserContext()
  const baseQuery = filterDemoOnly
    ? query(
        collection(firestore, 'projects'),
        where('ownerUid', '==', uid),
        where('demo', '==', true),
      )
    : query(collection(firestore, 'projects'), where('ownerUid', '==', uid))

  const projSnap = await getDocs(baseQuery)
  let deletedCount = 0

  for (const projectDocSnap of projSnap.docs) {
    const projectId = projectDocSnap.id
    const [tasksSnap, activitySnap, timeSnap] = await Promise.all([
      getDocs(collection(firestore, 'projects', projectId, 'tasks')),
      getDocs(collection(firestore, 'projects', projectId, 'activity')),
      getDocs(collection(firestore, 'projects', projectId, 'timeEntries')),
    ])

    const childRefs: DocumentReference[] = [
      ...tasksSnap.docs.map((item) => item.ref),
      ...activitySnap.docs.map((item) => item.ref),
      ...timeSnap.docs.map((item) => item.ref),
    ]

    for (let index = 0; index < childRefs.length; index += CHILD_BATCH_LIMIT) {
      const batch = writeBatch(firestore)
      childRefs.slice(index, index + CHILD_BATCH_LIMIT).forEach((ref) => batch.delete(ref))
      await batch.commit()
    }

    await deleteDoc(projectDocSnap.ref)
    deletedCount += childRefs.length + 1
  }

  return deletedCount
}

/**
 * Shared project-first writer used by demo data, browser import, and JSON restore:
 * 1) commits each `projects/{id}` doc first with `nextTaskNumber: 1`, owner-only team,
 * 2) writes tasks/activity/timeEntries in child batches (`<= 20`),
 * 3) bumps `nextTaskNumber` to N + 1.
 */
async function writeSharedProjectsFlow(input: {
  projects: LegacyProject[]
  tasks: LegacyProjectTask[]
  activity?: TaskActivity[]
  timeEntries?: ProjectTimeEntry[]
  tagDemo?: boolean
}): Promise<number> {
  const { firestore, uid, email, displayName } = requireUserContext()
  const nowIso = new Date().toISOString()

  const existingSnap = await getDocs(
    query(collection(firestore, 'projects'), where('ownerUid', '==', uid)),
  )
  const existingShared = existingSnap.docs.map((item) => ({
    ...(item.data() as Omit<Project, 'id'>),
    id: item.id,
  }))
  const existingTaskIdsByProject = new Map<string, Set<string>>()
  const existingMaxNumberByProject = new Map<string, number>()

  for (const existingProj of existingShared) {
    const tSnap = await getDocs(collection(firestore, 'projects', existingProj.id, 'tasks'))
    const idSet = new Set<string>()
    let maxNum = 0
    tSnap.docs.forEach((item) => {
      idSet.add(item.id)
      const num = item.data().number
      if (typeof num === 'number' && num > maxNum) maxNum = num
    })
    existingTaskIdsByProject.set(existingProj.id, idSet)
    existingMaxNumberByProject.set(existingProj.id, maxNum)
  }

  const plans = buildProjectMigrationPlan({
    legacyProjects: input.projects,
    legacyTasks: input.tasks,
    existingSharedProjects: existingShared,
    existingTaskIdsByProject,
    existingMaxNumberByProject,
    ownerUid: uid,
    ownerEmail: email,
    ownerName: displayName,
    nowIso,
  })

  const { team, managers, participants } = deriveRoleArrays([], email, displayName)
  let writtenCount = 0

  for (const plan of plans) {
    const projectRef = doc(firestore, 'projects', plan.project.id)
    const projectPayload: Record<string, unknown> = {
      ...plan.project,
      ownerUid: uid,
      ownerEmail: email,
      team,
      managers,
      participants,
      nextTaskNumber: 1,
    }
    if (input.tagDemo) projectPayload.demo = true

    if (!plan.projectAlreadyExists) {
      await setDoc(projectRef, stripUndefined(projectPayload))
      writtenCount += 1
    }

    const childSets: Array<{ ref: DocumentReference; data: Record<string, unknown> }> = []

    for (const task of plan.tasksToCreate) {
      const taskData: Record<string, unknown> = {
        ...task,
        assigneeEmail: task.assigneeEmail ?? email,
        createdByEmail: email,
      }
      if (input.tagDemo) taskData.demo = true
      childSets.push({
        ref: doc(firestore, 'projects', plan.project.id, 'tasks', task.id),
        data: taskData,
      })
    }

    for (const act of input.activity ?? []) {
      if (act.projectId !== plan.project.id) continue
      const actData: Record<string, unknown> = {
        ...act,
        actorEmail: email,
      }
      if (input.tagDemo) actData.demo = true
      childSets.push({
        ref: doc(firestore, 'projects', plan.project.id, 'activity', act.id),
        data: actData,
      })
    }

    for (const te of input.timeEntries ?? []) {
      if (te.projectId !== plan.project.id) continue
      const teData: Record<string, unknown> = {
        ...te,
        userEmail: email,
      }
      if (input.tagDemo) teData.demo = true
      childSets.push({
        ref: doc(firestore, 'projects', plan.project.id, 'timeEntries', te.id),
        data: teData,
      })
    }

    for (let index = 0; index < childSets.length; index += CHILD_BATCH_LIMIT) {
      const slice = childSets.slice(index, index + CHILD_BATCH_LIMIT)
      const batch = writeBatch(firestore)
      slice.forEach((item) => batch.set(item.ref, stripUndefined(item.data)))
      await batch.commit()
      writtenCount += slice.length
    }

    if (plan.finalNextTaskNumber > 1) {
      await updateDoc(projectRef, {
        nextTaskNumber: plan.finalNextTaskNumber,
        updatedAt: nowIso,
      })
    }
  }

  return writtenCount
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function hasStringId(value: unknown): value is { id: string } {
  return isObject(value) && typeof value.id === 'string' && value.id.trim().length > 0
}

function sameIdSet(actualIds: string[], expectedIds: string[]) {
  if (actualIds.length !== expectedIds.length) return false
  const expected = new Set(expectedIds)
  return actualIds.every((id) => expected.has(id))
}

export async function getMigrationMeta(): Promise<MigrationMeta> {
  const { uid } = requireUserContext()
  const snap = await getDoc(metaDoc(uid, 'migration'))
  if (!snap.exists()) return { localImportDone: false, at: null }
  const data = snap.data() as Partial<MigrationMeta>
  return {
    localImportDone: Boolean(data.localImportDone),
    at: typeof data.at === 'string' ? data.at : null,
  }
}

export async function hasAnyCloudData(): Promise<boolean> {
  const { firestore, uid } = requireUserContext()
  const checks = await Promise.all([
    ...PRIVATE_COLLECTIONS.map((name) => getDocs(query(userCol(uid, name), limit(1)))),
    getDocs(query(collection(firestore, 'projects'), where('ownerUid', '==', uid), limit(1))),
  ])
  return checks.some((snap) => !snap.empty)
}

export async function hasDemoCloudData(): Promise<boolean> {
  const { firestore, uid } = requireUserContext()
  const checks = await Promise.all([
    ...PRIVATE_COLLECTIONS.map((name) =>
      getDocs(query(userCol(uid, name), where('demo', '==', true), limit(1))),
    ),
    getDocs(
      query(
        collection(firestore, 'projects'),
        where('ownerUid', '==', uid),
        where('demo', '==', true),
        limit(1),
      ),
    ),
  ])
  return checks.some((snap) => !snap.empty)
}

export async function loadDemoDataToCloud(
  options: { force?: boolean; onProgress?: ProgressCallback } = {},
): Promise<{ status: 'needs-confirm' } | { status: 'loaded'; count: number }> {
  const { uid } = requireUserContext()

  if (!options.force) {
    const existing = await hasAnyCloudData()
    if (existing) return { status: 'needs-confirm' }
  }

  const skills: SkillRecord[] = seedSkills.map(({ id, name, level, goal, targetDate }) => ({
    id,
    name,
    level,
    goal,
    targetDate,
  }))
  const money = seedMoneyEntries()
  const loans = seedDemoLoans()
  const activity = seedActivityEvents()

  const ops: BatchOperation[] = [
    ...money.map((entry) => ({
      kind: 'set' as const,
      ref: userDoc(uid, 'moneyEntries', entry.id),
      data: { ...entry, demo: true },
    })),
    ...loans.map((loan) => ({
      kind: 'set' as const,
      ref: userDoc(uid, 'loans', loan.id),
      data: { ...loan, demo: true },
    })),
    ...learningItems.map((item) => ({
      kind: 'set' as const,
      ref: userDoc(uid, 'learningItems', item.id),
      data: { ...item, demo: true },
    })),
    ...skills.map((skill) => ({
      kind: 'set' as const,
      ref: userDoc(uid, 'skills', skill.id),
      data: { ...skill, demo: true },
    })),
    ...seedMilestones.map((milestone) => ({
      kind: 'set' as const,
      ref: userDoc(uid, 'milestones', milestone.id),
      data: { ...milestone, demo: true },
    })),
    ...seedGoals.map((goal) => ({
      kind: 'set' as const,
      ref: userDoc(uid, 'goals', goal.id),
      data: { ...goal, demo: true },
    })),
    ...focusTasks.map((task) => ({
      kind: 'set' as const,
      ref: userDoc(uid, 'focusTasks', task.id),
      data: { ...task, demo: true },
    })),
    ...activity.map((event) => ({
      kind: 'set' as const,
      ref: userDoc(uid, 'activityEvents', event.id),
      data: { ...event, demo: true },
    })),
  ]

  const settingsSnap = await getDoc(metaDoc(uid, 'settings'))
  if (!settingsSnap.exists()) {
    ops.push({
      kind: 'set',
      ref: metaDoc(uid, 'settings'),
      data: { ...defaultDemoSettings, role: '' },
    })
  }

  await commitOperations(ops, options.onProgress)
  const sharedWritten = await writeSharedProjectsFlow({
    projects: seedProjects,
    tasks: seedTasks,
    tagDemo: true,
  })

  return { status: 'loaded', count: ops.length + sharedWritten }
}

export async function removeDemoDataFromCloud(onProgress?: ProgressCallback): Promise<number> {
  const { uid } = requireUserContext()
  const snaps = await Promise.all([
    ...PRIVATE_COLLECTIONS.map((name) =>
      getDocs(query(userCol(uid, name), where('demo', '==', true))),
    ),
    ...LEGACY_PRIVATE_PROJECT_COLLECTIONS.map((name) =>
      getDocs(query(userCol(uid, name), where('demo', '==', true))),
    ),
  ])

  const ops: BatchOperation[] = snaps.flatMap((snap) =>
    snap.docs.map((item) => ({ kind: 'delete' as const, ref: item.ref })),
  )

  if (ops.length > 0) {
    await commitOperations(ops, onProgress)
  }
  const sharedRemoved = await deleteOwnedSharedProjects(true)
  return ops.length + sharedRemoved
}

export function validateStudySnapshot(raw: string | null): BrowserModulePreview<BrowserStudyImport> {
  if (!raw) {
    return {
      present: false,
      valid: false,
      looksLikeUntouchedDemo: false,
      countsLabel: 'Nothing saved in this browser',
      data: null,
    }
  }

  try {
    const parsed: unknown = JSON.parse(raw)
    if (!isObject(parsed)) {
      return {
        present: true,
        valid: false,
        looksLikeUntouchedDemo: false,
        countsLabel: 'Invalid format',
        error: 'Expected a study snapshot object.',
        data: null,
      }
    }

    if (
      !Array.isArray(parsed.items) ||
      !Array.isArray(parsed.skills) ||
      !Array.isArray(parsed.milestones)
    ) {
      return {
        present: true,
        valid: false,
        looksLikeUntouchedDemo: false,
        countsLabel: 'Invalid format',
        error: 'Missing items, skills, or milestones arrays.',
        data: null,
      }
    }

    const items = parsed.items.filter(hasStringId) as unknown as LearningItem[]
    const skills = parsed.skills.filter(hasStringId) as unknown as SkillRecord[]
    const milestones = parsed.milestones.filter(hasStringId) as unknown as Milestone[]
    const goals = Array.isArray(parsed.goals)
      ? (parsed.goals.filter(hasStringId) as unknown as StudyGoal[])
      : []
    const focus = Array.isArray(parsed.focus)
      ? (parsed.focus.filter(hasStringId) as unknown as FocusTask[])
      : []
    const activityEvents = Array.isArray(parsed.activityEvents)
      ? (parsed.activityEvents.filter(hasStringId) as unknown as ActivityEvent[])
      : []

    const normalizedItems = items.map((item) => ({
      ...item,
      freeResource: Boolean(item.freeResource),
    }))

    const rawSettings = isObject(parsed.settings) ? (parsed.settings as Partial<UserSettings>) : null
    const settings: UserSettings | undefined = rawSettings
      ? {
          dailyGoalHours:
            typeof rawSettings.dailyGoalHours === 'number'
              ? rawSettings.dailyGoalHours
              : defaultDemoSettings.dailyGoalHours,
          weeklyGoalHours:
            typeof rawSettings.weeklyGoalHours === 'number'
              ? rawSettings.weeklyGoalHours
              : defaultDemoSettings.weeklyGoalHours,
          role:
            isObject(parsed.profile) && typeof parsed.profile.role === 'string'
              ? parsed.profile.role
              : typeof rawSettings.role === 'string'
                ? rawSettings.role
                : '',
        }
      : undefined

    const looksLikeDemo =
      sameIdSet(
        normalizedItems.map((i) => i.id),
        learningItems.map((i) => i.id),
      ) &&
      sameIdSet(
        skills.map((s) => s.id),
        seedSkills.map((s) => s.id),
      ) &&
      sameIdSet(
        milestones.map((m) => m.id),
        seedMilestones.map((m) => m.id),
      )

    return {
      present: true,
      valid: true,
      looksLikeUntouchedDemo: looksLikeDemo,
      countsLabel: `${normalizedItems.length} items · ${skills.length} skills · ${milestones.length} milestones · ${goals.length} goals`,
      data: {
        items: normalizedItems,
        skills,
        milestones,
        goals,
        focus,
        activityEvents,
        settings,
      },
    }
  } catch {
    return {
      present: true,
      valid: false,
      looksLikeUntouchedDemo: false,
      countsLabel: 'Unreadable JSON',
      error: 'Could not parse loop-study-v1.',
      data: null,
    }
  }
}

function isValidMoneyEntry(value: unknown): value is MoneyEntry {
  if (!hasStringId(value)) return false
  const entry = value as Record<string, unknown>
  return (
    typeof entry.date === 'string' &&
    (entry.direction === 'in' || entry.direction === 'out') &&
    typeof entry.kind === 'string' &&
    typeof entry.method === 'string' &&
    typeof entry.amount === 'number' &&
    Number.isFinite(entry.amount) &&
    entry.amount > 0 &&
    typeof entry.createdAt === 'string'
  )
}

export function validateMoneySnapshot(raw: string | null): BrowserModulePreview<MoneyEntry[]> {
  if (!raw) {
    return {
      present: false,
      valid: false,
      looksLikeUntouchedDemo: false,
      countsLabel: 'Nothing saved in this browser',
      data: null,
    }
  }

  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) {
      return {
        present: true,
        valid: false,
        looksLikeUntouchedDemo: false,
        countsLabel: 'Invalid format',
        error: 'Expected an array of money entries.',
        data: null,
      }
    }

    const validEntries = parsed.filter(isValidMoneyEntry)
    if (validEntries.length !== parsed.length) {
      return {
        present: true,
        valid: false,
        looksLikeUntouchedDemo: false,
        countsLabel: 'Invalid entries',
        error: 'Some entries in loop-money-v1 are missing required fields.',
        data: null,
      }
    }

    const looksLikeDemo =
      validEntries.length > 0 &&
      validEntries.every((entry) => /^mny-\d{4}$/.test(entry.id)) &&
      validEntries.some((entry) => entry.note === 'Bike service')

    return {
      present: true,
      valid: true,
      looksLikeUntouchedDemo: looksLikeDemo,
      countsLabel: `${validEntries.length} ${validEntries.length === 1 ? 'entry' : 'entries'}`,
      data: validEntries,
    }
  } catch {
    return {
      present: true,
      valid: false,
      looksLikeUntouchedDemo: false,
      countsLabel: 'Unreadable JSON',
      error: 'Could not parse loop-money-v1.',
      data: null,
    }
  }
}

export function validateProjectsSnapshot(raw: string | null): BrowserModulePreview<ProjectData> {
  if (!raw) {
    return {
      present: false,
      valid: false,
      looksLikeUntouchedDemo: false,
      countsLabel: 'Nothing saved in this browser',
      data: null,
    }
  }

  try {
    const parsed: unknown = JSON.parse(raw)
    if (!isObject(parsed) || !Array.isArray(parsed.projects) || !Array.isArray(parsed.tasks)) {
      return {
        present: true,
        valid: false,
        looksLikeUntouchedDemo: false,
        countsLabel: 'Invalid format',
        error: 'Expected { projects, tasks } arrays.',
        data: null,
      }
    }

    const projects = parsed.projects.filter(hasStringId) as unknown as LegacyProject[]
    const tasks = parsed.tasks.filter(hasStringId).map((task) => {
      const candidate = task as unknown as LegacyProjectTask
      return {
        ...candidate,
        subtasks: Array.isArray(candidate.subtasks) ? candidate.subtasks : [],
      }
    })

    const looksLikeDemo =
      sameIdSet(
        projects.map((p) => p.id),
        seedProjects.map((p) => p.id),
      ) &&
      sameIdSet(
        tasks.map((t) => t.id),
        seedTasks.map((t) => t.id),
      )

    return {
      present: true,
      valid: true,
      looksLikeUntouchedDemo: looksLikeDemo,
      countsLabel: `${projects.length} projects · ${tasks.length} tasks`,
      data: { projects, tasks },
    }
  } catch {
    return {
      present: true,
      valid: false,
      looksLikeUntouchedDemo: false,
      countsLabel: 'Unreadable JSON',
      error: 'Could not parse loop-projects-v1.',
      data: null,
    }
  }
}

export async function inspectBrowserLocalStorage(): Promise<BrowserImportPreview> {
  const migration = await getMigrationMeta()
  const readKey = (key: string) => {
    try {
      return window.localStorage.getItem(key)
    } catch {
      return null
    }
  }

  return {
    study: validateStudySnapshot(readKey(LEGACY_KEYS.study)),
    money: validateMoneySnapshot(readKey(LEGACY_KEYS.money)),
    projects: validateProjectsSnapshot(readKey(LEGACY_KEYS.projects)),
    migration,
  }
}

export async function importBrowserDataToCloud(
  preview: BrowserImportPreview,
  selected: { study: boolean; money: boolean; projects: boolean },
  onProgress?: ProgressCallback,
): Promise<{ count: number }> {
  const { uid } = requireUserContext()
  const ops: BatchOperation[] = []

  if (selected.study && preview.study.valid && preview.study.data) {
    const study = preview.study.data
    study.items.forEach((item) =>
      ops.push({ kind: 'set', ref: userDoc(uid, 'learningItems', item.id), data: { ...item } }),
    )
    study.skills.forEach((skill) =>
      ops.push({ kind: 'set', ref: userDoc(uid, 'skills', skill.id), data: { ...skill } }),
    )
    study.milestones.forEach((milestone) =>
      ops.push({
        kind: 'set',
        ref: userDoc(uid, 'milestones', milestone.id),
        data: { ...milestone },
      }),
    )
    study.goals.forEach((goal) =>
      ops.push({ kind: 'set', ref: userDoc(uid, 'goals', goal.id), data: { ...goal } }),
    )
    study.focus.forEach((task) =>
      ops.push({ kind: 'set', ref: userDoc(uid, 'focusTasks', task.id), data: { ...task } }),
    )
    study.activityEvents.forEach((event) =>
      ops.push({
        kind: 'set',
        ref: userDoc(uid, 'activityEvents', event.id),
        data: { ...event },
      }),
    )
    if (study.settings) {
      ops.push({ kind: 'set', ref: metaDoc(uid, 'settings'), data: { ...study.settings } })
    }
  }

  if (selected.money && preview.money.valid && preview.money.data) {
    preview.money.data.forEach((entry) =>
      ops.push({ kind: 'set', ref: userDoc(uid, 'moneyEntries', entry.id), data: { ...entry } }),
    )
  }

  await commitOperations(ops, onProgress)

  let sharedWritten = 0
  if (selected.projects && preview.projects.valid && preview.projects.data) {
    sharedWritten = await writeSharedProjectsFlow({
      projects: preview.projects.data.projects,
      tasks: preview.projects.data.tasks,
    })
  }

  await setDoc(
    metaDoc(uid, 'migration'),
    { localImportDone: true, at: new Date().toISOString() },
    { merge: true },
  )

  return { count: ops.length + sharedWritten }
}

export async function exportAllDataJson(): Promise<number> {
  const { firestore, uid } = requireUserContext()

  const [
    moneySnap,
    loansSnap,
    recurringSnap,
    ownedProjectsSnap,
    itemsSnap,
    skillsSnap,
    milestonesSnap,
    goalsSnap,
    focusSnap,
    activitySnap,
    settingsSnap,
  ] = await Promise.all([
    getDocs(userCol(uid, 'moneyEntries')),
    getDocs(userCol(uid, 'loans')),
    getDocs(userCol(uid, 'recurring')),
    getDocs(query(collection(firestore, 'projects'), where('ownerUid', '==', uid))),
    getDocs(userCol(uid, 'learningItems')),
    getDocs(userCol(uid, 'skills')),
    getDocs(userCol(uid, 'milestones')),
    getDocs(userCol(uid, 'goals')),
    getDocs(userCol(uid, 'focusTasks')),
    getDocs(userCol(uid, 'activityEvents')),
    getDoc(metaDoc(uid, 'settings')),
  ])

  const readDocs = <T>(snap: Awaited<ReturnType<typeof getDocs>>) =>
    snap.docs.map((item) => ({ ...(item.data() as Record<string, unknown>), id: item.id }) as T)

  const ownedProjects = readDocs<Project>(ownedProjectsSnap)
  const ownedChildren = await Promise.all(
    ownedProjects.map(async (project) => {
      const [tSnap, aSnap, teSnap] = await Promise.all([
        getDocs(collection(firestore, 'projects', project.id, 'tasks')),
        getDocs(collection(firestore, 'projects', project.id, 'activity')),
        getDocs(collection(firestore, 'projects', project.id, 'timeEntries')),
      ])
      return {
        tasks: readDocs<ProjectTask>(tSnap).map((t) => ({ ...t, projectId: project.id })),
        activity: readDocs<TaskActivity>(aSnap).map((a) => ({ ...a, projectId: project.id })),
        timeEntries: readDocs<ProjectTimeEntry>(teSnap).map((te) => ({
          ...te,
          projectId: project.id,
        })),
      }
    }),
  )

  const tasks = ownedChildren.flatMap((c) => c.tasks)
  const projectActivity = ownedChildren.flatMap((c) => c.activity)
  const projectTimeEntries = ownedChildren.flatMap((c) => c.timeEntries)

  const payload: JsonBackupPayload = {
    app: 'daily-jam',
    version: 2,
    exportedAt: new Date().toISOString(),
    data: {
      moneyEntries: readDocs<MoneyEntry>(moneySnap),
      loans: readDocs<Loan>(loansSnap),
      recurring: readDocs<RecurringEntry>(recurringSnap),
      projects: ownedProjects,
      tasks,
      projectActivity,
      projectTimeEntries,
      learningItems: readDocs<LearningItem>(itemsSnap),
      skills: readDocs<SkillRecord>(skillsSnap),
      milestones: readDocs<Milestone>(milestonesSnap),
      goals: readDocs<StudyGoal>(goalsSnap),
      focusTasks: readDocs<FocusTask>(focusSnap),
      activityEvents: readDocs<ActivityEvent>(activitySnap),
      settings: settingsSnap.exists() ? (settingsSnap.data() as UserSettings) : undefined,
    },
  }

  const totalDocs =
    payload.data.moneyEntries.length +
    payload.data.loans.length +
    payload.data.recurring.length +
    payload.data.projects.length +
    payload.data.tasks.length +
    projectActivity.length +
    projectTimeEntries.length +
    payload.data.learningItems.length +
    payload.data.skills.length +
    payload.data.milestones.length +
    payload.data.goals.length +
    payload.data.focusTasks.length +
    payload.data.activityEvents.length

  const blob = new Blob([JSON.stringify(stripUndefined(payload), null, 2)], {
    type: 'application/json;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `daily-jam-backup-${toISODate(new Date())}.json`
  link.click()
  URL.revokeObjectURL(url)

  return totalDocs
}

export function parseJsonBackup(rawText: string): {
  valid: boolean
  error?: string
  summary?: string
  payload?: JsonBackupPayload
} {
  try {
    const parsed: unknown = JSON.parse(rawText)
    if (!isObject(parsed) || !isObject(parsed.data)) {
      return { valid: false, error: 'Backup file is missing the "data" object.' }
    }

    const d = parsed.data
    const arrayKeys = [
      'moneyEntries',
      'projects',
      'tasks',
      'learningItems',
      'skills',
      'milestones',
      'goals',
      'focusTasks',
      'activityEvents',
    ] as const

    for (const key of arrayKeys) {
      if (!Array.isArray(d[key])) {
        return { valid: false, error: `Backup "data.${key}" must be an array.` }
      }
      if (!d[key].every(hasStringId)) {
        return { valid: false, error: `Every item in "data.${key}" must have an id.` }
      }
    }

    const moneyEntries = d.moneyEntries as MoneyEntry[]
    if (!moneyEntries.every(isValidMoneyEntry)) {
      return { valid: false, error: 'One or more money entries in the backup are invalid.' }
    }

    const optionalArrays = ['loans', 'recurring', 'projectActivity', 'projectTimeEntries'] as const
    for (const key of optionalArrays) {
      if (d[key] !== undefined) {
        if (!Array.isArray(d[key])) {
          return { valid: false, error: `Backup "data.${key}" must be an array.` }
        }
        if (!d[key].every(hasStringId)) {
          return { valid: false, error: `Every item in "data.${key}" must have an id.` }
        }
      }
    }

    const loans = Array.isArray(d.loans) ? (d.loans as Loan[]) : []
    const recurring = Array.isArray(d.recurring) ? (d.recurring as RecurringEntry[]) : []
    const projectActivity = Array.isArray(d.projectActivity)
      ? (d.projectActivity as TaskActivity[])
      : []
    const projectTimeEntries = Array.isArray(d.projectTimeEntries)
      ? (d.projectTimeEntries as ProjectTimeEntry[])
      : []

    const payload: JsonBackupPayload = {
      app: typeof parsed.app === 'string' ? parsed.app : undefined,
      version: typeof parsed.version === 'number' ? parsed.version : 1,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
      data: {
        moneyEntries,
        loans,
        recurring,
        projects: d.projects as LegacyProject[],
        tasks: d.tasks as LegacyProjectTask[],
        projectActivity,
        projectTimeEntries,
        learningItems: d.learningItems as LearningItem[],
        skills: d.skills as SkillRecord[],
        milestones: d.milestones as Milestone[],
        goals: d.goals as StudyGoal[],
        focusTasks: d.focusTasks as FocusTask[],
        activityEvents: d.activityEvents as ActivityEvent[],
        settings: isObject(d.settings) ? (d.settings as unknown as UserSettings) : undefined,
      },
    }

    const summary = `${payload.data.learningItems.length} study items · ${payload.data.moneyEntries.length} money entries · ${payload.data.loans.length} loans · ${payload.data.recurring.length} recurring · ${payload.data.projects.length} projects`
    return { valid: true, summary, payload }
  } catch {
    return { valid: false, error: 'Could not read that JSON file.' }
  }
}

async function collectAllUserDocRefs(uid: string): Promise<DocumentReference[]> {
  const snaps = await Promise.all([
    ...PRIVATE_COLLECTIONS.map((name) => getDocs(userCol(uid, name))),
    ...LEGACY_PRIVATE_PROJECT_COLLECTIONS.map((name) => getDocs(userCol(uid, name))),
  ])
  return snaps.flatMap((snap) => snap.docs.map((item) => item.ref))
}

export async function importJsonBackupToCloud(
  backup: JsonBackupPayload,
  onProgress?: ProgressCallback,
): Promise<number> {
  const { uid } = requireUserContext()
  await deleteOwnedSharedProjects(false)
  const existingRefs = await collectAllUserDocRefs(uid)
  const d = backup.data

  const writeOps: BatchOperation[] = [
    ...d.moneyEntries.map((entry) => ({
      kind: 'set' as const,
      ref: userDoc(uid, 'moneyEntries', entry.id),
      data: { ...entry },
    })),
    ...d.loans.map((loan) => ({
      kind: 'set' as const,
      ref: userDoc(uid, 'loans', loan.id),
      data: { ...loan },
    })),
    ...d.recurring.map((item) => ({
      kind: 'set' as const,
      ref: userDoc(uid, 'recurring', item.id),
      data: { ...item },
    })),
    ...d.learningItems.map((item) => ({
      kind: 'set' as const,
      ref: userDoc(uid, 'learningItems', item.id),
      data: { ...item },
    })),
    ...d.skills.map((skill) => ({
      kind: 'set' as const,
      ref: userDoc(uid, 'skills', skill.id),
      data: { ...skill },
    })),
    ...d.milestones.map((milestone) => ({
      kind: 'set' as const,
      ref: userDoc(uid, 'milestones', milestone.id),
      data: { ...milestone },
    })),
    ...d.goals.map((goal) => ({
      kind: 'set' as const,
      ref: userDoc(uid, 'goals', goal.id),
      data: { ...goal },
    })),
    ...d.focusTasks.map((task) => ({
      kind: 'set' as const,
      ref: userDoc(uid, 'focusTasks', task.id),
      data: { ...task },
    })),
    ...d.activityEvents.map((event) => ({
      kind: 'set' as const,
      ref: userDoc(uid, 'activityEvents', event.id),
      data: { ...event },
    })),
  ]

  if (d.settings) {
    writeOps.push({
      kind: 'set',
      ref: metaDoc(uid, 'settings'),
      data: { ...d.settings },
    })
  }

  const deleteOps: BatchOperation[] = existingRefs.map((ref) => ({ kind: 'delete', ref }))
  await commitOperations([...deleteOps, ...writeOps], onProgress)

  const sharedWritten = await writeSharedProjectsFlow({
    projects: d.projects,
    tasks: d.tasks,
    activity: d.projectActivity,
    timeEntries: d.projectTimeEntries,
  })

  return writeOps.length + sharedWritten
}

export async function clearAllUserDataFromCloud(onProgress?: ProgressCallback): Promise<number> {
  const { uid } = requireUserContext()
  const sharedDeleted = await deleteOwnedSharedProjects(false)
  const refs = await collectAllUserDocRefs(uid)
  const ops: BatchOperation[] = [
    ...refs.map((ref) => ({ kind: 'delete' as const, ref })),
    { kind: 'delete', ref: metaDoc(uid, 'settings') },
    { kind: 'delete', ref: metaDoc(uid, 'migration') },
  ]
  await commitOperations(ops, onProgress)
  return refs.length + sharedDeleted
}
