import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { renderRulesFromTemplate } from '../../scripts/render-rules.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const RULES_PATH = path.resolve(__dirname, '../../firestore.rules')

const ALICE_UID = 'alice-uid'
const ALICE_EMAIL = 'alice@example.com'

const BOB_UID = 'bob-uid'
const BOB_EMAIL = 'bob@example.com'

const DANA_UID = 'dana-uid'
const DANA_EMAIL = 'dana@example.com'

const STRANGER_UID = 'stranger-uid'
const STRANGER_EMAIL = 'stranger@example.com'

const OTHER_INVITED_EMAIL = 'other@example.com'

const PROJECT_ID = 'proj-shared'
const PRIVATE_PROJECT_ID = 'proj-private'

function baseProject(
  id = PROJECT_ID,
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    name: 'Website Revamp',
    description: 'Shared workspace test project',
    status: 'active',
    color: 'accent',
    dueDate: null,
    archived: false,
    key: 'WEB',
    nextTaskNumber: 1,
    ownerUid: ALICE_UID,
    ownerEmail: ALICE_EMAIL,
    team: [{ email: ALICE_EMAIL, role: 'manager', name: 'Alice', capacityHoursPerWeek: 40 }],
    managers: [ALICE_EMAIL],
    participants: [ALICE_EMAIL],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

function baseTask(
  projectId: string,
  number: number,
  createdByEmail: string,
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    projectId,
    code: `WEB-${number}`,
    number,
    title: `Task ${number}`,
    status: 'todo',
    priority: 'medium',
    dueDate: null,
    tags: [],
    subtasks: [],
    assigneeEmail: createdByEmail,
    createdByEmail,
    createdAt: '2026-01-02T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
    completedAt: null,
    ...overrides,
  }
}

describe('Firestore security rules', () => {
  let testEnv: RulesTestEnvironment

  const dbFor = (uid: string, email: string): Firestore =>
    testEnv.authenticatedContext(uid, { email, email_verified: true }).firestore() as unknown as Firestore

  beforeAll(async () => {
    const template = fs.readFileSync(RULES_PATH, 'utf8')
    const { rendered } = renderRulesFromTemplate(template, [ALICE_EMAIL, DANA_EMAIL])

    const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080'
    const [host, portText] = emulatorHost.split(':')
    const port = Number(portText || 8080)

    testEnv = await initializeTestEnvironment({
      projectId: 'demo-daily-jam',
      firestore: {
        rules: rendered,
        host,
        port,
      },
    })
  })

  afterAll(async () => {
    await testEnv.cleanup()
  })

  beforeEach(async () => {
    await testEnv.clearFirestore()
  })

  async function seedSharedProjectWithTeam() {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const adminDb = ctx.firestore() as unknown as Firestore
      await setDoc(doc(adminDb, 'approvedUsers', BOB_EMAIL), {
        email: BOB_EMAIL,
        invitedByEmail: ALICE_EMAIL,
        createdAt: '2026-01-01T00:00:00.000Z',
      })
      await setDoc(doc(adminDb, 'approvedUsers', OTHER_INVITED_EMAIL), {
        email: OTHER_INVITED_EMAIL,
        invitedByEmail: ALICE_EMAIL,
        createdAt: '2026-01-01T00:00:00.000Z',
      })
      await setDoc(
        doc(adminDb, 'projects', PROJECT_ID),
        baseProject(PROJECT_ID, {
          nextTaskNumber: 3,
          team: [
            { email: ALICE_EMAIL, role: 'manager', name: 'Alice', capacityHoursPerWeek: 40 },
            { email: DANA_EMAIL, role: 'manager', name: 'Dana', capacityHoursPerWeek: 40 },
            { email: BOB_EMAIL, role: 'member', name: 'Bob', capacityHoursPerWeek: 25 },
          ],
          managers: [ALICE_EMAIL, DANA_EMAIL],
          participants: [ALICE_EMAIL, DANA_EMAIL, BOB_EMAIL],
        }),
      )
      await setDoc(doc(adminDb, 'projects', PRIVATE_PROJECT_ID), baseProject(PRIVATE_PROJECT_ID))
      await setDoc(
        doc(adminDb, 'projects', PROJECT_ID, 'tasks', 'task-alice'),
        baseTask(PROJECT_ID, 1, ALICE_EMAIL),
      )
      await setDoc(
        doc(adminDb, 'projects', PROJECT_ID, 'tasks', 'task-bob'),
        baseTask(PROJECT_ID, 2, BOB_EMAIL),
      )
      await setDoc(doc(adminDb, 'projects', PROJECT_ID, 'timeEntries', 'time-alice'), {
        taskId: 'task-alice',
        taskCode: 'WEB-1',
        userEmail: ALICE_EMAIL,
        date: '2026-01-05',
        minutes: 45,
        source: 'manual',
        createdAt: '2026-01-05T10:00:00.000Z',
      })
      await setDoc(doc(adminDb, 'projects', PROJECT_ID, 'timeEntries', 'time-bob'), {
        taskId: 'task-bob',
        taskCode: 'WEB-2',
        userEmail: BOB_EMAIL,
        date: '2026-01-05',
        minutes: 30,
        source: 'manual',
        createdAt: '2026-01-05T11:00:00.000Z',
      })
      await setDoc(doc(adminDb, 'users', ALICE_UID, 'moneyEntries', 'm1'), {
        amount: 500,
        direction: 'out',
      })
    })
  }

  it('allows full user A to create a project and allows invited Member B core task/time access while restricting manager/private scopes', async () => {
    const aliceDb = dbFor(ALICE_UID, ALICE_EMAIL)
    const bobDb = dbFor(BOB_UID, BOB_EMAIL)

    // Full user A creates a project cleanly with nextTaskNumber == 1 & owner-only team
    await assertSucceeds(setDoc(doc(aliceDb, 'projects', PROJECT_ID), baseProject(PROJECT_ID)))

    // Full user A approves B and updates project team
    await assertSucceeds(
      setDoc(doc(aliceDb, 'approvedUsers', BOB_EMAIL), {
        email: BOB_EMAIL,
        invitedByEmail: ALICE_EMAIL,
        createdAt: '2026-01-01T00:00:00.000Z',
      }),
    )
    await assertSucceeds(
      updateDoc(doc(aliceDb, 'projects', PROJECT_ID), {
        team: [
          { email: ALICE_EMAIL, role: 'manager', capacityHoursPerWeek: 40 },
          { email: BOB_EMAIL, role: 'member', capacityHoursPerWeek: 30 },
        ],
        participants: [ALICE_EMAIL, BOB_EMAIL],
        updatedAt: '2026-01-02T00:00:00.000Z',
      }),
    )

    // Member B can read shared project and create a task via transaction
    await assertSucceeds(getDoc(doc(bobDb, 'projects', PROJECT_ID)))
    await assertSucceeds(
      runTransaction(bobDb, async (tx) => {
        const projRef = doc(bobDb, 'projects', PROJECT_ID)
        const snap = await tx.get(projRef)
        const nextNum = snap.data()?.nextTaskNumber as number
        tx.set(
          doc(bobDb, 'projects', PROJECT_ID, 'tasks', 'task-b1'),
          baseTask(PROJECT_ID, nextNum, BOB_EMAIL),
        )
        tx.set(doc(bobDb, 'projects', PROJECT_ID, 'activity', 'act-b1'), {
          taskId: 'task-b1',
          type: 'created',
          actorEmail: BOB_EMAIL,
          actorName: 'Bob',
          summary: 'Created WEB-1',
          mentions: [],
          createdAt: '2026-01-02T00:00:00.000Z',
        })
        tx.update(projRef, { nextTaskNumber: nextNum + 1, updatedAt: '2026-01-02T00:00:00.000Z' })
      }),
    )

    // Seed Alice's task & time entry, then test Member B edit/delete/time/project bounds
    await seedSharedProjectWithTeam()

    await assertSucceeds(updateDoc(doc(bobDb, 'projects', PROJECT_ID, 'tasks', 'task-alice'), { title: 'Updated by Bob' }))
    await assertSucceeds(
      setDoc(doc(bobDb, 'projects', PROJECT_ID, 'timeEntries', 'time-b2'), {
        taskId: 'task-bob',
        taskCode: 'WEB-2',
        userEmail: BOB_EMAIL,
        date: '2026-01-06',
        minutes: 60,
        source: 'manual',
        createdAt: '2026-01-06T09:00:00.000Z',
      }),
    )

    // Member B CANNOT edit project name, team, or managers
    await assertFails(updateDoc(doc(bobDb, 'projects', PROJECT_ID), { name: 'Hacked' }))
    await assertFails(
      updateDoc(doc(bobDb, 'projects', PROJECT_ID), {
        participants: [ALICE_EMAIL, BOB_EMAIL, STRANGER_EMAIL],
      }),
    )
    await assertFails(
      updateDoc(doc(bobDb, 'projects', PROJECT_ID), {
        managers: [ALICE_EMAIL, BOB_EMAIL],
      }),
    )

    // Member B CANNOT read Alice's time entries, and CANNOT delete Alice's task (but can delete own)
    await assertFails(getDoc(doc(bobDb, 'projects', PROJECT_ID, 'timeEntries', 'time-alice')))
    await assertFails(deleteDoc(doc(bobDb, 'projects', PROJECT_ID, 'tasks', 'task-alice')))
    await assertSucceeds(deleteDoc(doc(bobDb, 'projects', PROJECT_ID, 'tasks', 'task-bob')))
  })

  it('enforces user privacy: stranger blocked everywhere, B blocked from A data & Money, B allowed own state/*, approvedUsers locked', async () => {
    await seedSharedProjectWithTeam()

    const aliceDb = dbFor(ALICE_UID, ALICE_EMAIL)
    const bobDb = dbFor(BOB_UID, BOB_EMAIL)
    const strangerDb = dbFor(STRANGER_UID, STRANGER_EMAIL)

    // Stranger C cannot read or write anything
    await assertFails(getDoc(doc(strangerDb, 'projects', PROJECT_ID)))
    await assertFails(
      setDoc(doc(strangerDb, 'projects', 'p-stranger'), {
        ...baseProject('p-stranger', {
          ownerUid: STRANGER_UID,
          ownerEmail: STRANGER_EMAIL,
          managers: [STRANGER_EMAIL],
          participants: [STRANGER_EMAIL],
        }),
      }),
    )
    await assertFails(getDoc(doc(strangerDb, 'users', ALICE_UID, 'moneyEntries', 'm1')))
    await assertFails(setDoc(doc(strangerDb, 'users', STRANGER_UID, 'state', 'timer'), { active: true }))
    await assertFails(setDoc(doc(strangerDb, 'users', STRANGER_UID, 'moneyEntries', 'm1'), { amount: 1 }))

    // Stranger & invited Member B cannot write approvedUsers
    await assertFails(
      setDoc(doc(strangerDb, 'approvedUsers', STRANGER_EMAIL), {
        email: STRANGER_EMAIL,
        invitedByEmail: STRANGER_EMAIL,
        createdAt: '2026-01-01T00:00:00.000Z',
      }),
    )
    await assertFails(
      setDoc(doc(bobDb, 'approvedUsers', STRANGER_EMAIL), {
        email: STRANGER_EMAIL,
        invitedByEmail: BOB_EMAIL,
        createdAt: '2026-01-01T00:00:00.000Z',
      }),
    )

    // Invited Member B can read own approvedUsers doc, CANNOT read another person's approvedUsers doc
    await assertSucceeds(getDoc(doc(bobDb, 'approvedUsers', BOB_EMAIL)))
    await assertFails(getDoc(doc(bobDb, 'approvedUsers', OTHER_INVITED_EMAIL)))
    await assertSucceeds(getDoc(doc(aliceDb, 'approvedUsers', OTHER_INVITED_EMAIL)))

    // Member B cannot read users/{A} data
    await assertFails(getDoc(doc(bobDb, 'users', ALICE_UID, 'moneyEntries', 'm1')))

    // Member B can write own users/{B}/state/timer, CANNOT write users/{B}/moneyEntries/*
    await assertSucceeds(
      setDoc(doc(bobDb, 'users', BOB_UID, 'state', 'timer'), {
        projectId: PROJECT_ID,
        taskId: 'task-bob',
      }),
    )
    await assertFails(
      setDoc(doc(bobDb, 'users', BOB_UID, 'moneyEntries', 'm1'), { amount: 100 }),
    )

    // Nobody can write another user's users/{uid}/state/* (even full owner Alice cannot write Bob's timer)
    await assertFails(
      setDoc(doc(aliceDb, 'users', BOB_UID, 'state', 'timer'), { projectId: PROJECT_ID }),
    )
    await assertFails(
      setDoc(doc(bobDb, 'users', ALICE_UID, 'state', 'timer'), { projectId: PROJECT_ID }),
    )
  })

  it('protects managers invariants: B cannot promote self, non-owner manager Dana cannot alter managers, owner cannot be removed, non-full email cannot be manager', async () => {
    await seedSharedProjectWithTeam()

    const aliceDb = dbFor(ALICE_UID, ALICE_EMAIL)
    const bobDb = dbFor(BOB_UID, BOB_EMAIL)
    const danaDb = dbFor(DANA_UID, DANA_EMAIL)

    // B cannot make himself Manager
    await assertFails(
      updateDoc(doc(bobDb, 'projects', PROJECT_ID), {
        managers: [ALICE_EMAIL, DANA_EMAIL, BOB_EMAIL],
      }),
    )

    // Non-owner Manager Dana CAN add/remove Members, CANNOT change managers list
    await assertSucceeds(
      updateDoc(doc(danaDb, 'projects', PROJECT_ID), {
        participants: [ALICE_EMAIL, DANA_EMAIL],
      }),
    )
    await assertFails(
      updateDoc(doc(danaDb, 'projects', PROJECT_ID), {
        managers: [ALICE_EMAIL],
      }),
    )
    await assertFails(
      updateDoc(doc(danaDb, 'projects', PROJECT_ID), {
        managers: [DANA_EMAIL],
      }),
    )

    // Owner Alice CANNOT remove herself from managers
    await assertFails(
      updateDoc(doc(aliceDb, 'projects', PROJECT_ID), {
        managers: [DANA_EMAIL],
      }),
    )

    // Owner Alice CANNOT add a non-full email (Bob) as Manager
    await assertFails(
      updateDoc(doc(aliceDb, 'projects', PROJECT_ID), {
        managers: [ALICE_EMAIL, DANA_EMAIL, BOB_EMAIL],
      }),
    )
  })

  it('validates task field invariants, immutability, migration order, wrong task number rejection, and nextTaskNumber +1 limits', async () => {
    await seedSharedProjectWithTeam()

    const aliceDb = dbFor(ALICE_UID, ALICE_EMAIL)
    const bobDb = dbFor(BOB_UID, BOB_EMAIL)

    // Member B cannot assign to a non-participant
    await assertFails(
      updateDoc(doc(bobDb, 'projects', PROJECT_ID, 'tasks', 'task-bob'), {
        assigneeEmail: STRANGER_EMAIL,
      }),
    )

    // Member B cannot change task code, number, or createdByEmail
    await assertFails(
      updateDoc(doc(bobDb, 'projects', PROJECT_ID, 'tasks', 'task-bob'), { code: 'WEB-99' }),
    )
    await assertFails(
      updateDoc(doc(bobDb, 'projects', PROJECT_ID, 'tasks', 'task-bob'), { number: 99 }),
    )
    await assertFails(
      updateDoc(doc(bobDb, 'projects', PROJECT_ID, 'tasks', 'task-bob'), {
        createdByEmail: ALICE_EMAIL,
      }),
    )

    // Member B cannot create a task with a wrong number or forged createdByEmail
    await assertFails(
      setDoc(
        doc(bobDb, 'projects', PROJECT_ID, 'tasks', 'task-wrong-num'),
        baseTask(PROJECT_ID, 99, BOB_EMAIL),
      ),
    )
    await assertFails(
      setDoc(
        doc(bobDb, 'projects', PROJECT_ID, 'tasks', 'task-forged'),
        baseTask(PROJECT_ID, 3, ALICE_EMAIL),
      ),
    )

    // Member B cannot bump nextTaskNumber by more than 1
    await assertFails(
      updateDoc(doc(bobDb, 'projects', PROJECT_ID), {
        nextTaskNumber: 5,
        updatedAt: '2026-01-03T00:00:00.000Z',
      }),
    )

    // Owner Alice CAN execute G1a migration order: project first (nextTaskNumber: 1), batch arbitrary task numbers, then update nextTaskNumber
    const migId = 'mig-proj'
    await assertSucceeds(setDoc(doc(aliceDb, 'projects', migId), baseProject(migId)))
    const migBatch = writeBatch(aliceDb)
    migBatch.set(doc(aliceDb, 'projects', migId, 'tasks', 'mt1'), baseTask(migId, 1, ALICE_EMAIL))
    migBatch.set(doc(aliceDb, 'projects', migId, 'tasks', 'mt2'), baseTask(migId, 2, ALICE_EMAIL))
    migBatch.set(doc(aliceDb, 'projects', migId, 'tasks', 'mt3'), baseTask(migId, 3, ALICE_EMAIL))
    await assertSucceeds(migBatch.commit())
    await assertSucceeds(updateDoc(doc(aliceDb, 'projects', migId), { nextTaskNumber: 4 }))
  })

  it('enforces list query constraints for projects and timeEntries', async () => {
    await seedSharedProjectWithTeam()

    const aliceDb = dbFor(ALICE_UID, ALICE_EMAIL)
    const bobDb = dbFor(BOB_UID, BOB_EMAIL)

    // Member timeEntries query without userEmail filter fails; with userEmail filter succeeds; Manager query succeeds without filter
    await assertFails(getDocs(collection(bobDb, 'projects', PROJECT_ID, 'timeEntries')))
    const bobTimeSnap = await assertSucceeds(
      getDocs(
        query(
          collection(bobDb, 'projects', PROJECT_ID, 'timeEntries'),
          where('userEmail', '==', BOB_EMAIL),
        ),
      ),
    )
    expect(bobTimeSnap.docs.map((d) => d.id)).toEqual(['time-bob'])

    const aliceTimeSnap = await assertSucceeds(
      getDocs(collection(aliceDb, 'projects', PROJECT_ID, 'timeEntries')),
    )
    expect(aliceTimeSnap.size).toBe(2)

    // Member projects list query with participants array-contains succeeds and excludes private project; unfiltered query fails
    const bobProjectsSnap = await assertSucceeds(
      getDocs(
        query(
          collection(bobDb, 'projects'),
          where('participants', 'array-contains', BOB_EMAIL),
        ),
      ),
    )
    expect(bobProjectsSnap.docs.map((d) => d.id)).toEqual([PROJECT_ID])
    await assertFails(getDocs(collection(bobDb, 'projects')))
  })

  it('supports batched delete of 50+ child documents in chunks <= 20 before deleting the project', async () => {
    const aliceDb = dbFor(ALICE_UID, ALICE_EMAIL)
    const bigProjectId = 'proj-big'
    await assertSucceeds(setDoc(doc(aliceDb, 'projects', bigProjectId), baseProject(bigProjectId)))

    // Write 55 tasks in chunks of 20
    const totalTasks = 55
    for (let start = 0; start < totalTasks; start += 20) {
      const batch = writeBatch(aliceDb)
      const end = Math.min(start + 20, totalTasks)
      for (let idx = start; idx < end; idx += 1) {
        const number = idx + 1
        batch.set(
          doc(aliceDb, 'projects', bigProjectId, 'tasks', `t-${number}`),
          baseTask(bigProjectId, number, ALICE_EMAIL),
        )
      }
      await assertSucceeds(batch.commit())
    }

    // Also add 5 activity docs (60 child docs total)
    const actBatch = writeBatch(aliceDb)
    for (let i = 1; i <= 5; i += 1) {
      actBatch.set(doc(aliceDb, 'projects', bigProjectId, 'activity', `a-${i}`), {
        taskId: null,
        type: 'created',
        actorEmail: ALICE_EMAIL,
        actorName: 'Alice',
        summary: `Activity ${i}`,
        mentions: [],
        createdAt: '2026-01-01T00:00:00.000Z',
      })
    }
    await assertSucceeds(actBatch.commit())

    const [tasksSnap, actSnap] = await Promise.all([
      getDocs(collection(aliceDb, 'projects', bigProjectId, 'tasks')),
      getDocs(collection(aliceDb, 'projects', bigProjectId, 'activity')),
    ])
    const allChildRefs = [...tasksSnap.docs.map((d) => d.ref), ...actSnap.docs.map((d) => d.ref)]
    expect(allChildRefs.length).toBe(60)

    // Delete in chunks of 20, then delete parent project last
    for (let start = 0; start < allChildRefs.length; start += 20) {
      const delBatch = writeBatch(aliceDb)
      allChildRefs.slice(start, start + 20).forEach((ref) => delBatch.delete(ref))
      await assertSucceeds(delBatch.commit())
    }
    await assertSucceeds(deleteDoc(doc(aliceDb, 'projects', bigProjectId)))
  })

  it('allows batched task updates with activity entries, rejects activity edits, and enforces comment delete rules', async () => {
    await seedSharedProjectWithTeam()

    const aliceDb = dbFor(ALICE_UID, ALICE_EMAIL)
    const bobDb = dbFor(BOB_UID, BOB_EMAIL)

    // Member B updates a task and writes its activity doc in one writeBatch
    const batch = writeBatch(bobDb)
    batch.update(doc(bobDb, 'projects', PROJECT_ID, 'tasks', 'task-alice'), {
      status: 'doing',
      updatedAt: '2026-01-03T10:00:00.000Z',
    })
    batch.set(doc(bobDb, 'projects', PROJECT_ID, 'activity', 'act-status-1'), {
      taskId: 'task-alice',
      type: 'status',
      actorEmail: BOB_EMAIL,
      actorName: 'Bob',
      summary: 'WEB-1: Changed status from To do to Doing',
      mentions: [],
      createdAt: '2026-01-03T10:00:00.000Z',
    })
    await assertSucceeds(batch.commit())

    // Alice and Bob add comments
    await assertSucceeds(
      setDoc(doc(aliceDb, 'projects', PROJECT_ID, 'activity', 'cmt-alice'), {
        taskId: 'task-alice',
        type: 'comment',
        actorEmail: ALICE_EMAIL,
        actorName: 'Alice',
        summary: 'Please check @bob@example.com',
        mentions: [BOB_EMAIL],
        createdAt: '2026-01-03T11:00:00.000Z',
      }),
    )
    await assertSucceeds(
      setDoc(doc(bobDb, 'projects', PROJECT_ID, 'activity', 'cmt-bob'), {
        taskId: 'task-alice',
        type: 'comment',
        actorEmail: BOB_EMAIL,
        actorName: 'Bob',
        summary: 'On it',
        mentions: [],
        createdAt: '2026-01-03T11:05:00.000Z',
      }),
    )

    // Activity updates are forbidden for everyone
    await assertFails(
      updateDoc(doc(aliceDb, 'projects', PROJECT_ID, 'activity', 'cmt-bob'), { summary: 'Edited' }),
    )

    // Member B cannot delete Alice's comment; Alice (manager) can delete Bob's comment; Bob can delete own
    await assertFails(deleteDoc(doc(bobDb, 'projects', PROJECT_ID, 'activity', 'cmt-alice')))
    await assertSucceeds(deleteDoc(doc(bobDb, 'projects', PROJECT_ID, 'activity', 'act-status-1')))
    await assertSucceeds(deleteDoc(doc(aliceDb, 'projects', PROJECT_ID, 'activity', 'cmt-bob')))
  })

  it('allows invited Member B timer stop batch (timeEntry + activity + delete state/timer), week queries, and planner state', async () => {
    await seedSharedProjectWithTeam()

    const aliceDb = dbFor(ALICE_UID, ALICE_EMAIL)
    const bobDb = dbFor(BOB_UID, BOB_EMAIL)

    // Member B starts timer in users/{B}/state/timer
    await assertSucceeds(
      setDoc(doc(bobDb, 'users', BOB_UID, 'state', 'timer'), {
        projectId: PROJECT_ID,
        taskId: 'task-bob',
        taskCode: 'WEB-2',
        taskTitle: 'Task 2',
        startedAt: '2026-01-05T10:00:00.000Z',
      }),
    )

    // Member B stops timer in one batch: timeEntry + activity('time') + delete timer doc
    const stopBatch = writeBatch(bobDb)
    stopBatch.set(doc(bobDb, 'projects', PROJECT_ID, 'timeEntries', 'te-timer-b'), {
      projectId: PROJECT_ID,
      taskId: 'task-bob',
      taskCode: 'WEB-2',
      userEmail: BOB_EMAIL,
      date: '2026-01-05',
      minutes: 45,
      source: 'timer',
      createdAt: '2026-01-05T10:45:00.000Z',
    })
    stopBatch.set(doc(bobDb, 'projects', PROJECT_ID, 'activity', 'act-timer-b'), {
      projectId: PROJECT_ID,
      taskId: 'task-bob',
      type: 'time',
      actorEmail: BOB_EMAIL,
      actorName: 'Bob',
      summary: 'WEB-2: Logged 45m via timer',
      mentions: [],
      createdAt: '2026-01-05T10:45:00.000Z',
    })
    stopBatch.delete(doc(bobDb, 'users', BOB_UID, 'state', 'timer'))
    await assertSucceeds(stopBatch.commit())

    // Minutes > 1440 rejected
    await assertFails(
      setDoc(doc(bobDb, 'projects', PROJECT_ID, 'timeEntries', 'te-bad'), {
        projectId: PROJECT_ID,
        taskId: 'task-bob',
        taskCode: 'WEB-2',
        userEmail: BOB_EMAIL,
        date: '2026-01-05',
        minutes: 1441,
        source: 'manual',
        createdAt: '2026-01-05T11:00:00.000Z',
      }),
    )

    // Member B date-range query WITHOUT userEmail fails; query WITH userEmail succeeds; Manager date query succeeds
    await assertFails(
      getDocs(
        query(
          collection(bobDb, 'projects', PROJECT_ID, 'timeEntries'),
          where('date', '>=', '2026-01-01'),
          where('date', '<=', '2026-01-07'),
        ),
      ),
    )
    const bobTime = await assertSucceeds(
      getDocs(
        query(
          collection(bobDb, 'projects', PROJECT_ID, 'timeEntries'),
          where('userEmail', '==', BOB_EMAIL),
        ),
      ),
    )
    expect(bobTime.size).toBe(2)

    const aliceWeek = await assertSucceeds(
      getDocs(
        query(
          collection(aliceDb, 'projects', PROJECT_ID, 'timeEntries'),
          where('date', '>=', '2026-01-01'),
          where('date', '<=', '2026-01-07'),
        ),
      ),
    )
    expect(aliceWeek.size).toBe(3)

    // Member B saves planner state and planner settings under users/B/state/*
    await assertSucceeds(
      setDoc(doc(bobDb, 'users', BOB_UID, 'state', 'planner-2026-01-05'), {
        items: [{ projectId: PROJECT_ID, taskId: 'task-bob' }],
      }),
    )
    await assertSucceeds(
      setDoc(doc(bobDb, 'users', BOB_UID, 'state', 'planner-settings'), {
        dailyCapacityHours: 6,
      }),
    )

    // Member B can query bounded activity since lastSeenAt and manage users/B/state/inbox
    await assertSucceeds(
      setDoc(doc(bobDb, 'users', BOB_UID, 'state', 'inbox'), {
        lastSeenAt: '2026-01-01T00:00:00.000Z',
        dismissed: ['overdue:task-bob:2026-01-05'],
      }),
    )
    const bobInbox = await assertSucceeds(getDoc(doc(bobDb, 'users', BOB_UID, 'state', 'inbox')))
    expect(bobInbox.data()?.dismissed).toEqual(['overdue:task-bob:2026-01-05'])

    const recentAct = await assertSucceeds(
      getDocs(
        query(
          collection(bobDb, 'projects', PROJECT_ID, 'activity'),
          where('createdAt', '>', '2026-01-01T00:00:00.000Z'),
        ),
      ),
    )
    expect(recentAct.size).toBe(1)
  })
})
