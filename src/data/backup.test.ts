import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  parseJsonBackup,
  validateMoneySnapshot,
  validateProjectsSnapshot,
  validateStudySnapshot,
} from './backup'
import { learningItems, milestones as seedMilestones, skills as seedSkills } from './mock'
import { seedMoneyEntries } from './money/mock'
import { seedProjects, seedTasks } from './projects/mock'

describe('backup validation and demo detection', () => {
  it('validates complete and legacy JSON backups while rejecting malformed payloads', () => {
    const valid = parseJsonBackup(
      JSON.stringify({
        app: 'daily-jam',
        version: 1,
        exportedAt: '2026-11-29T00:00:00Z',
        data: {
          moneyEntries: [
            {
              id: 'm1',
              date: '2026-11-29',
              direction: 'out',
              kind: 'expense',
              method: 'upi',
              amount: 250,
              createdAt: '2026-11-29T00:00:00Z',
            },
          ],
          projects: [{ id: 'p1', name: 'Launch' }],
          tasks: [{ id: 't1', projectId: 'p1', title: 'Ship' }],
          learningItems: [],
          skills: [],
          milestones: [],
          goals: [],
          focusTasks: [],
          activityEvents: [],
        },
      }),
    )

    expect(valid.valid).toBe(true)
    expect(valid.payload?.data.moneyEntries[0].id).toBe('m1')
    expect(valid.payload?.data.loans).toEqual([])
    expect(valid.payload?.data.recurring).toEqual([])

    const invalidAmount = parseJsonBackup(
      JSON.stringify({
        data: {
          moneyEntries: [
            {
              id: 'm1',
              date: '2026-11-29',
              direction: 'out',
              kind: 'expense',
              method: 'upi',
              amount: -10,
              createdAt: '2026-11-29T00:00:00Z',
            },
          ],
          projects: [],
          tasks: [],
          learningItems: [],
          skills: [],
          milestones: [],
          goals: [],
          focusTasks: [],
          activityEvents: [],
        },
      }),
    )
    expect(invalidAmount.valid).toBe(false)

    expect(parseJsonBackup('not json').valid).toBe(false)
  })

  it('detects untouched Study demo snapshots and preserves custom IDs', () => {
    expect(validateStudySnapshot(null).present).toBe(false)

    const demoRaw = JSON.stringify({
      items: learningItems,
      skills: seedSkills,
      milestones: seedMilestones,
      goals: [],
      focus: [],
      activityEvents: [],
    })
    const demoPreview = validateStudySnapshot(demoRaw)
    expect(demoPreview.valid).toBe(true)
    expect(demoPreview.looksLikeUntouchedDemo).toBe(true)

    const customRaw = JSON.stringify({
      items: [{ id: 'custom-1', title: 'Custom item' }],
      skills: [{ id: 'skill-custom', name: 'Go' }],
      milestones: [],
    })
    const customPreview = validateStudySnapshot(customRaw)
    expect(customPreview.valid).toBe(true)
    expect(customPreview.looksLikeUntouchedDemo).toBe(false)
    expect(customPreview.data?.items[0].id).toBe('custom-1')
    expect(customPreview.data?.items[0].freeResource).toBe(false)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('detects untouched Money and Projects demo snapshots cleanly', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 10, 29, 12, 0, 0))
    const demoMoney = validateMoneySnapshot(JSON.stringify(seedMoneyEntries()))
    expect(demoMoney.valid).toBe(true)
    expect(demoMoney.looksLikeUntouchedDemo).toBe(true)

    const demoProjects = validateProjectsSnapshot(
      JSON.stringify({ projects: seedProjects, tasks: seedTasks }),
    )
    expect(demoProjects.valid).toBe(true)
    expect(demoProjects.looksLikeUntouchedDemo).toBe(true)

    const badProjects = validateProjectsSnapshot(JSON.stringify({ projects: 'bad' }))
    expect(badProjects.valid).toBe(false)
  })
})
