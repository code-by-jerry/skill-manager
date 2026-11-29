import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { buildDashboard, studyApi, type StudyState } from '../data/repository'
import type {
  ActivityEvent,
  ItemStatus,
  LearningItem,
  LearningItemDraft,
  MilestoneDraft,
  SkillDraft,
  StudyGoalDraft,
  UserProfile,
  UserSettings,
} from '../data/types'
import { toISODate } from '../lib/date'
import { StudyContext, type LoadStatus } from './study-context'

const emptyCounts = { learning: 0, bookmarks: 0, archived: 0 }

const today = () => toISODate(new Date())

function slugify(value: string, fallback: string) {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || fallback
  )
}

function initialsFor(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '·'
  return `${parts[0][0]}${parts[1]?.[0] ?? ''}`.toUpperCase()
}

function uniqueId(base: string, taken: Set<string>) {
  let id = base
  let suffix = 2
  while (taken.has(id)) {
    id = `${base}-${suffix}`
    suffix += 1
  }
  return id
}

export function StudyStoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<StudyState | null>(null)
  const [activity, setActivity] = useState<ActivityEvent[]>([])
  const [status, setStatus] = useState<LoadStatus>('loading')

  const load = useCallback(async () => {
    try {
      const [loaded, loadedActivity] = await Promise.all([
        studyApi.getState(),
        studyApi.getActivity(),
      ])
      setState(loaded)
      setActivity(loadedActivity)
      setStatus('ready')
    } catch {
      setStatus('error')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  // Every edit is written straight back to the browser store.
  useEffect(() => {
    if (status !== 'ready' || !state) return
    void studyApi.saveState(state)
  }, [state, status])

  const reload = useCallback(() => {
    setStatus('loading')
    void load()
  }, [load])

  const dashboard = useMemo(() => (state ? buildDashboard(state) : null), [state])

  const mutate = useCallback((updater: (current: StudyState) => StudyState) => {
    setState((current) => (current ? updater(current) : current))
  }, [])

  const toggleFocusTask = useCallback(
    (taskId: string) => {
      mutate((current) => ({
        ...current,
        focus: current.focus.map((task) =>
          task.id === taskId ? { ...task, done: !task.done } : task,
        ),
      }))
    },
    [mutate],
  )

  const moveItem = useCallback(
    (itemId: string, next: ItemStatus) => {
      mutate((current) => ({
        ...current,
        items: current.items.map((item) => {
          if (item.id !== itemId || item.status === next) return item

          return {
            ...item,
            status: next,
            progress: next === 'completed' ? 100 : item.progress,
            completedAt: next === 'completed' ? (item.completedAt ?? today()) : null,
            archivedAt: next === 'archived' ? today() : null,
          }
        }),
      }))
    },
    [mutate],
  )

  const toggleBookmark = useCallback(
    (itemId: string) => {
      mutate((current) => ({
        ...current,
        items: current.items.map((item) =>
          item.id === itemId
            ? {
                ...item,
                bookmarked: !item.bookmarked,
                bookmarkedAt: item.bookmarked ? null : today(),
              }
            : item,
        ),
      }))
    },
    [mutate],
  )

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

  const saveItem = useCallback(
    (draft: LearningItemDraft, itemId?: string) => {
      const title = draft.title.trim()
      if (!title) return

      const details = {
        ...draft,
        title,
        sourceUrl: draft.sourceUrl.trim() || undefined,
        notes: draft.notes.trim() || undefined,
      }

      mutate((current) => {
        if (itemId) {
          return {
            ...current,
            items: current.items.map((item) => {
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
          }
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

        return { ...current, items: [created, ...current.items] }
      })
    },
    [mutate],
  )

  const toggleMilestone = useCallback(
    (milestoneId: string) => {
      mutate((current) => ({
        ...current,
        milestones: current.milestones.map((milestone) =>
          milestone.id === milestoneId ? { ...milestone, done: !milestone.done } : milestone,
        ),
      }))
    },
    [mutate],
  )

  const saveMilestone = useCallback(
    (skillId: string, draft: MilestoneDraft, milestoneId?: string) => {
      const title = draft.title.trim()
      if (!title) return

      mutate((current) => {
        if (milestoneId) {
          return {
            ...current,
            milestones: current.milestones.map((milestone) =>
              milestone.id === milestoneId
                ? { ...milestone, title, dueDate: draft.dueDate }
                : milestone,
            ),
          }
        }

        return {
          ...current,
          milestones: [
            ...current.milestones,
            {
              id: `ms-${Date.now().toString(36)}`,
              skillId,
              title,
              done: false,
              dueDate: draft.dueDate,
            },
          ],
        }
      })
    },
    [mutate],
  )

  const deleteMilestone = useCallback(
    (milestoneId: string) => {
      mutate((current) => ({
        ...current,
        milestones: current.milestones.filter((milestone) => milestone.id !== milestoneId),
      }))
    },
    [mutate],
  )

  const saveSkill = useCallback(
    (draft: SkillDraft, skillId?: string) => {
      const name = draft.name.trim()
      if (!name) return

      const details = {
        name,
        level: draft.level,
        goal: draft.goal.trim() || 'No goal set yet',
        targetDate: draft.targetDate,
      }

      mutate((current) => {
        if (skillId) {
          return {
            ...current,
            skills: current.skills.map((skill) =>
              skill.id === skillId ? { ...skill, ...details } : skill,
            ),
          }
        }

        const taken = new Set(current.skills.map((skill) => skill.id))
        const id = uniqueId(
          slugify(name, `skill-${Date.now().toString(36)}`),
          taken,
        )

        return { ...current, skills: [{ id, ...details }, ...current.skills] }
      })
    },
    [mutate],
  )

  const deleteSkill = useCallback(
    (skillId: string) => {
      mutate((current) => ({
        ...current,
        skills: current.skills.filter((skill) => skill.id !== skillId),
        milestones: current.milestones.filter((milestone) => milestone.skillId !== skillId),
        goals: current.goals.map((goal) => ({
          ...goal,
          skillIds: goal.skillIds.filter((id) => id !== skillId),
        })),
      }))
    },
    [mutate],
  )

  const deleteItem = useCallback(
    (itemId: string) => {
      mutate((current) => ({
        ...current,
        items: current.items.filter((item) => item.id !== itemId),
        focus: current.focus.filter((task) => task.itemId !== itemId),
      }))
    },
    [mutate],
  )

  const updateSettings = useCallback(
    (settings: Partial<UserSettings>) => {
      mutate((current) => ({
        ...current,
        settings: { ...current.settings, ...settings },
      }))
    },
    [mutate],
  )

  const updateProfile = useCallback(
    (profile: Partial<UserProfile>) => {
      mutate((current) => {
        const name = (profile.name ?? current.profile.name).trim() || current.profile.name

        return {
          ...current,
          profile: {
            ...current.profile,
            ...profile,
            name,
            firstName: name.split(/\s+/)[0] ?? name,
            initials: initialsFor(name),
          },
        }
      })
    },
    [mutate],
  )

  const saveGoal = useCallback(
    (draft: StudyGoalDraft, goalId?: string) => {
      const title = draft.title.trim()
      if (!title) return

      const details = {
        title,
        description: draft.description.trim(),
        targetDate: draft.targetDate,
        skillIds: draft.skillIds,
      }

      mutate((current) => {
        if (goalId) {
          return {
            ...current,
            goals: current.goals.map((goal) =>
              goal.id === goalId ? { ...goal, ...details } : goal,
            ),
          }
        }

        const taken = new Set(current.goals.map((goal) => goal.id))
        const id = uniqueId(slugify(title, `goal-${Date.now().toString(36)}`), taken)

        return { ...current, goals: [...current.goals, { id, ...details }] }
      })
    },
    [mutate],
  )

  const deleteGoal = useCallback(
    (goalId: string) => {
      mutate((current) => ({
        ...current,
        goals: current.goals.filter((goal) => goal.id !== goalId),
      }))
    },
    [mutate],
  )

  const value = useMemo(
    () => ({
      status,
      dashboard,
      items: state?.items ?? [],
      milestones: state?.milestones ?? [],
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
      saveSkill,
      deleteSkill,
      saveMilestone,
      deleteMilestone,
      deleteItem,
      updateSettings,
      updateProfile,
      saveGoal,
      deleteGoal,
    }),
    [
      status,
      dashboard,
      state,
      activity,
      reload,
      toggleFocusTask,
      moveItem,
      toggleBookmark,
      archiveItem,
      restoreItem,
      saveItem,
      toggleMilestone,
      saveSkill,
      deleteSkill,
      saveMilestone,
      deleteMilestone,
      deleteItem,
      updateSettings,
      updateProfile,
      saveGoal,
      deleteGoal,
    ],
  )

  return <StudyContext.Provider value={value}>{children}</StudyContext.Provider>
}
