import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { buildDashboard, studyApi, type StudyState } from '../data/repository'
import type {
  ActivityEvent,
  ActivityType,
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
const EMPTY_ACTIVITY: ActivityEvent[] = []

const today = () => toISODate(new Date())

function recordActivity(
  events: ActivityEvent[],
  type: ActivityType,
  itemId: string,
  minutes = 0,
): ActivityEvent[] {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  const event: ActivityEvent = {
    id: `ev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    date: toISODate(now),
    at: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
    type,
    itemId,
    minutes: Math.max(0, Math.round(minutes)),
  }
  return [event, ...events]
}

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
  const [status, setStatus] = useState<LoadStatus>('loading')

  const load = useCallback(async () => {
    try {
      const loaded = await studyApi.getState()
      setState(loaded)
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
      mutate((current) => {
        const target = current.focus.find((task) => task.id === taskId)
        if (!target) return current
        const nextDone = !target.done

        return {
          ...current,
          focus: current.focus.map((task) =>
            task.id === taskId ? { ...task, done: nextDone } : task,
          ),
          items:
            nextDone && target.estimatedMinutes > 0
              ? current.items.map((item) =>
                  item.id === target.itemId
                    ? { ...item, timeSpentMinutes: item.timeSpentMinutes + target.estimatedMinutes }
                    : item,
                )
              : current.items,
          activityEvents: nextDone
            ? recordActivity(
                current.activityEvents,
                'studied',
                target.itemId,
                target.estimatedMinutes,
              )
            : current.activityEvents,
        }
      })
    },
    [mutate],
  )

  const moveItem = useCallback(
    (itemId: string, next: ItemStatus) => {
      mutate((current) => {
        const target = current.items.find((item) => item.id === itemId)
        if (!target || target.status === next) return current

        const addedMinutes =
          next === 'completed'
            ? Math.max(target.estimatedMinutes - target.timeSpentMinutes, 0)
            : 0

        let activityEvents = current.activityEvents
        if (next === 'in-progress') {
          activityEvents = recordActivity(activityEvents, 'started', itemId, 0)
        } else if (next === 'completed') {
          activityEvents = recordActivity(activityEvents, 'completed', itemId, addedMinutes)
        }

        return {
          ...current,
          items: current.items.map((item) =>
            item.id === itemId
              ? {
                  ...item,
                  status: next,
                  progress: next === 'completed' ? 100 : item.progress,
                  timeSpentMinutes: item.timeSpentMinutes + addedMinutes,
                  completedAt: next === 'completed' ? (item.completedAt ?? today()) : null,
                  archivedAt: next === 'archived' ? today() : null,
                }
              : item,
          ),
          activityEvents,
        }
      })
    },
    [mutate],
  )

  const toggleBookmark = useCallback(
    (itemId: string) => {
      mutate((current) => {
        const target = current.items.find((item) => item.id === itemId)
        if (!target) return current
        const nextBookmarked = !target.bookmarked

        return {
          ...current,
          items: current.items.map((item) =>
            item.id === itemId
              ? {
                  ...item,
                  bookmarked: nextBookmarked,
                  bookmarkedAt: item.bookmarked ? null : today(),
                }
              : item,
          ),
          activityEvents: nextBookmarked
            ? recordActivity(current.activityEvents, 'bookmarked', itemId, 0)
            : current.activityEvents,
        }
      })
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
          const previous = current.items.find((item) => item.id === itemId)
          if (!previous) return current

          const statusChanged = previous.status !== draft.status
          const addedMinutes =
            statusChanged && draft.status === 'completed'
              ? Math.max(draft.estimatedMinutes - previous.timeSpentMinutes, 0)
              : 0

          let activityEvents = current.activityEvents
          if (statusChanged && draft.status === 'in-progress') {
            activityEvents = recordActivity(activityEvents, 'started', itemId, 0)
          } else if (statusChanged && draft.status === 'completed') {
            activityEvents = recordActivity(activityEvents, 'completed', itemId, addedMinutes)
          }

          return {
            ...current,
            items: current.items.map((item) =>
              item.id === itemId
                ? {
                    ...item,
                    ...details,
                    progress: draft.status === 'completed' ? 100 : item.progress,
                    timeSpentMinutes: item.timeSpentMinutes + addedMinutes,
                    completedAt:
                      draft.status === 'completed' ? (item.completedAt ?? today()) : null,
                    archivedAt:
                      draft.status === 'archived' ? (item.archivedAt ?? today()) : null,
                  }
                : item,
            ),
            activityEvents,
          }
        }

        const createdId = `item-${Date.now().toString(36)}`
        const initialMinutes =
          draft.status === 'completed' ? Math.max(draft.estimatedMinutes, 0) : 0

        let activityEvents = current.activityEvents
        if (draft.status === 'in-progress') {
          activityEvents = recordActivity(activityEvents, 'started', createdId, 0)
        } else if (draft.status === 'completed') {
          activityEvents = recordActivity(activityEvents, 'completed', createdId, initialMinutes)
        }

        const created: LearningItem = {
          id: createdId,
          ...details,
          progress: draft.status === 'completed' ? 100 : 0,
          timeSpentMinutes: initialMinutes,
          createdAt: today(),
          completedAt: draft.status === 'completed' ? today() : null,
          archivedAt: draft.status === 'archived' ? today() : null,
          bookmarked: false,
          bookmarkedAt: null,
        }

        return { ...current, items: [created, ...current.items], activityEvents }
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
      activity: state?.activityEvents ?? EMPTY_ACTIVITY,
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
