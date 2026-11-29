import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  where,
  writeBatch,
  type DocumentReference,
} from 'firebase/firestore'
import { auth, db } from '../lib/firebase'
import { toISODate } from '../lib/date'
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
import type { Project, ProjectData, ProjectTask } from './projects/types'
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

const LEGACY_KEYS = {
  study: 'loop-study-v1',
  money: 'loop-money-v1',
  projects: 'loop-projects-v1',
} as const

const MODULE_COLLECTIONS = [
  'moneyEntries',
  'loans',
  'recurring',
  'projects',
  'tasks',
  'learningItems',
  'skills',
  'milestones',
  'goals',
  'focusTasks',
  'activityEvents',
] as const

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
    projects: Project[]
    tasks: ProjectTask[]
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
  const uid = auth.currentUser?.uid
  if (!uid) {
    throw new Error('You must be signed in to manage cloud data.')
  }
  return { firestore: db, uid }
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
  const { uid } = requireUserContext()
  const checks = await Promise.all(
    MODULE_COLLECTIONS.map((name) => getDocs(query(userCol(uid, name), limit(1)))),
  )
  return checks.some((snap) => !snap.empty)
}

export async function hasDemoCloudData(): Promise<boolean> {
  const { uid } = requireUserContext()
  const checks = await Promise.all(
    MODULE_COLLECTIONS.map((name) =>
      getDocs(query(userCol(uid, name), where('demo', '==', true), limit(1))),
    ),
  )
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
    ...seedProjects.map((project) => ({
      kind: 'set' as const,
      ref: userDoc(uid, 'projects', project.id),
      data: { ...project, demo: true },
    })),
    ...seedTasks.map((task) => ({
      kind: 'set' as const,
      ref: userDoc(uid, 'tasks', task.id),
      data: { ...task, demo: true },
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
  return { status: 'loaded', count: ops.length }
}

export async function removeDemoDataFromCloud(onProgress?: ProgressCallback): Promise<number> {
  const { uid } = requireUserContext()
  const snaps = await Promise.all(
    MODULE_COLLECTIONS.map((name) => getDocs(query(userCol(uid, name), where('demo', '==', true)))),
  )

  const ops: BatchOperation[] = snaps.flatMap((snap) =>
    snap.docs.map((item) => ({ kind: 'delete' as const, ref: item.ref })),
  )

  if (ops.length === 0) return 0
  await commitOperations(ops, onProgress)
  return ops.length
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

    const projects = parsed.projects.filter(hasStringId) as unknown as Project[]
    const tasks = parsed.tasks.filter(hasStringId).map((task) => {
      const candidate = task as unknown as ProjectTask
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

  if (selected.projects && preview.projects.valid && preview.projects.data) {
    preview.projects.data.projects.forEach((project) =>
      ops.push({ kind: 'set', ref: userDoc(uid, 'projects', project.id), data: { ...project } }),
    )
    preview.projects.data.tasks.forEach((task) =>
      ops.push({ kind: 'set', ref: userDoc(uid, 'tasks', task.id), data: { ...task } }),
    )
  }

  ops.push({
    kind: 'set',
    ref: metaDoc(uid, 'migration'),
    data: { localImportDone: true, at: new Date().toISOString() },
  })

  await commitOperations(ops, onProgress)
  return { count: ops.length - 1 }
}

export async function exportAllDataJson(): Promise<number> {
  const { uid } = requireUserContext()

  const [
    moneySnap,
    loansSnap,
    recurringSnap,
    projectsSnap,
    tasksSnap,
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
    getDocs(userCol(uid, 'projects')),
    getDocs(userCol(uid, 'tasks')),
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

  const payload: JsonBackupPayload = {
    app: 'daily-jam',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      moneyEntries: readDocs<MoneyEntry>(moneySnap),
      loans: readDocs<Loan>(loansSnap),
      recurring: readDocs<RecurringEntry>(recurringSnap),
      projects: readDocs<Project>(projectsSnap),
      tasks: readDocs<ProjectTask>(tasksSnap),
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

    const optionalArrays = ['loans', 'recurring'] as const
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

    const payload: JsonBackupPayload = {
      app: typeof parsed.app === 'string' ? parsed.app : undefined,
      version: typeof parsed.version === 'number' ? parsed.version : 1,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
      data: {
        moneyEntries,
        loans,
        recurring,
        projects: d.projects as Project[],
        tasks: d.tasks as ProjectTask[],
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
  const snaps = await Promise.all(MODULE_COLLECTIONS.map((name) => getDocs(userCol(uid, name))))
  return snaps.flatMap((snap) => snap.docs.map((item) => item.ref))
}

export async function importJsonBackupToCloud(
  backup: JsonBackupPayload,
  onProgress?: ProgressCallback,
): Promise<number> {
  const { uid } = requireUserContext()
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
    ...d.projects.map((project) => ({
      kind: 'set' as const,
      ref: userDoc(uid, 'projects', project.id),
      data: { ...project },
    })),
    ...d.tasks.map((task) => ({
      kind: 'set' as const,
      ref: userDoc(uid, 'tasks', task.id),
      data: { ...task },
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
  const allOps = [...deleteOps, ...writeOps]
  await commitOperations(allOps, onProgress)
  return writeOps.length
}

export async function clearAllUserDataFromCloud(onProgress?: ProgressCallback): Promise<number> {
  const { uid } = requireUserContext()
  const refs = await collectAllUserDocRefs(uid)
  const ops: BatchOperation[] = [
    ...refs.map((ref) => ({ kind: 'delete' as const, ref })),
    { kind: 'delete', ref: metaDoc(uid, 'settings') },
    { kind: 'delete', ref: metaDoc(uid, 'migration') },
  ]
  await commitOperations(ops, onProgress)
  return refs.length
}
