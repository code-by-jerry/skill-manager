import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { studyApi, withItems } from '../data/repository'
import type {
  ActivityEvent,
  DashboardData,
  ItemStatus,
  LearningItem,
  LearningItemDraft,
  Milestone,
  Skill,
  SkillDraft,
} from '../data/types'
import { toISODate } from '../lib/date'
import { StudyContext, type LoadStatus } from './study-context'

const emptyCounts = { learning: 0, bookmarks: 0, archived: 0 }

const today = () => toISODate(new Date())

export function StudyStoreProvider({ children }: { children: ReactNode }) {
  const [base, setBase] = useState<DashboardData | null>(null)
  const [items, setItems] = useState<LearningItem[]>([])
  const [milestones, setMilestones] = useState<Milestone[]>([])
  const [activity, setActivity] = useState<ActivityEvent[]>([])
  const [status, setStatus] = useState<LoadStatus>('loading')

  const load = useCallback(async () => {
    try {
      const [dashboard, loadedItems, loadedMilestones, loadedActivity] = await Promise.all([
        studyApi.getDashboard(),
        studyApi.getItems(),
        studyApi.getMilestones(),
        studyApi.getActivity(),
      ])
      setBase(dashboard)
      setItems(loadedItems)
      setMilestones(loadedMilestones)
      setActivity(loadedActivity)
      setStatus('ready')
    } catch {
      setStatus('error')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const reload = useCallback(() => {
    setStatus('loading')
    void load()
  }, [load])

  const dashboard = useMemo(() => (base ? withItems(base, items) : null), [base, items])

  const toggleFocusTask = useCallback((taskId: string) => {
    setBase((current) => {
      if (!current) return current
      return {
        ...current,
        focus: current.focus.map((task) =>
          task.id === taskId ? { ...task, done: !task.done } : task,
        ),
      }
    })
  }, [])

  const moveItem = useCallback((itemId: string, next: ItemStatus) => {
    setItems((current) =>
      current.map((item) => {
        if (item.id !== itemId || item.status === next) return item

        return {
          ...item,
          status: next,
          progress: next === 'completed' ? 100 : item.progress,
          completedAt: next === 'completed' ? (item.completedAt ?? today()) : null,
          archivedAt: next === 'archived' ? today() : null,
        }
      }),
    )
  }, [])

  const toggleBookmark = useCallback((itemId: string) => {
    setItems((current) =>
      current.map((item) =>
        item.id === itemId
          ? {
              ...item,
              bookmarked: !item.bookmarked,
              bookmarkedAt: item.bookmarked ? null : today(),
            }
          : item,
      ),
    )
  }, [])

  const archiveItem = useCallback(
    (itemId: string) => {
      moveItem(itemId, 'archived')
    },
    [moveItem],
  )

  const restoreItem = useCallback(
    (itemId: string) => {
      moveItem(itemId, 'up-next')
    },
    [moveItem],
  )

  const saveItem = useCallback((draft: LearningItemDraft, itemId?: string) => {    const title = draft.title.trim()
    if (!title) return

    const details = {
      ...draft,
      title,
      sourceUrl: draft.sourceUrl.trim() || undefined,
      notes: draft.notes.trim() || undefined,
    }

    if (itemId) {
      setItems((current) =>
        current.map((item) => {
          if (item.id !== itemId) return item

          return {
            ...item,
            ...details,
            progress: draft.status === 'completed' ? 100 : item.progress,
            completedAt:
              draft.status === 'completed' ? (item.completedAt ?? today()) : null,
            archivedAt:
              draft.status === 'archived' ? (item.archivedAt ?? today()) : null,
          }
        }),
      )
      return
    }

    const created: LearningItem = {
      id: `item-${Date.now().toString(36)}`,
      ...details,
      progress: draft.status === 'completed' ? 100 : 0,
      timeSpentMinutes: 0,
      createdAt: today(),
      completedAt: draft.status === 'completed' ? today() : null,
      archivedAt: draft.status === 'archived' ? today() : null,
      bookmarked: false,
      bookmarkedAt: null,
    }

    setItems((current) => [created, ...current])
  }, [])

  const toggleMilestone = useCallback((milestoneId: string) => {
    setMilestones((current) =>
      current.map((milestone) =>
        milestone.id === milestoneId ? { ...milestone, done: !milestone.done } : milestone,
      ),
    )
  }, [])

  const addSkill = useCallback((draft: SkillDraft) => {
    const name = draft.name.trim()
    if (!name) return

    setBase((current) => {
      if (!current) return current

      const slug =
        name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '') || `skill-${Date.now().toString(36)}`
      const taken = new Set(current.skills.map((skill) => skill.id))
      let id = slug
      let suffix = 2
      while (taken.has(id)) {
        id = `${slug}-${suffix}`
        suffix += 1
      }

      const skill: Skill = {
        id,
        name,
        level: draft.level,
        progress: 0,
        hoursInvested: 0,
        itemsCompleted: 0,
        goal: draft.goal.trim() || 'No goal set yet',
        targetDate: draft.targetDate,
      }

      return { ...current, skills: [skill, ...current.skills] }
    })
  }, [])

  const value = useMemo(
    () => ({
      status,
      dashboard,
      items,
      milestones,
      activity,
      counts: dashboard?.counts ?? emptyCounts,
      reload,
      toggleFocusTask,
      moveItem,
      toggleBookmark,
      archiveItem,
      restoreItem,
      saveItem,
      toggleMilestone,
      addSkill,
    }),
    [
      status,
      dashboard,
      items,
      milestones,
      activity,
      reload,
      toggleFocusTask,
      moveItem,
      toggleBookmark,
      archiveItem,
      restoreItem,
      saveItem,
      toggleMilestone,
      addSkill,
    ],
  )

  return <StudyContext.Provider value={value}>{children}</StudyContext.Provider>
}
