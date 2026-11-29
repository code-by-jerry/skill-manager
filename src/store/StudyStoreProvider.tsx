import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { buildDashboard, defaultStudySettings, studyApi } from '../data/repository'
import type {
  ActivityEvent,
  ActivityType,
  FocusTask,
  ItemStatus,
  LearningItem,
  LearningItemDraft,
  Milestone,
  MilestoneDraft,
  SkillDraft,
  SkillRecord,
  StudyGoal,
  StudyGoalDraft,
  UserProfile,
  UserSettings,
} from '../data/types'
import { toISODate } from '../lib/date'
import { useAuth } from './auth-context'
import { useClock } from './clock-context'
import { StudyContext, type LoadStatus } from './study-context'
import { useToast } from './toast-context'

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

function createActivityEvent(
  type: ActivityType,
  itemId: string,
  minutes = 0,
): ActivityEvent {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return {
    id: `ev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    date: toISODate(now),
    at: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
    type,
    itemId,
    minutes: Math.max(0, Math.round(minutes)),
  }
}

export function StudyStoreProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const { notify } = useToast()

  const [items, setItems] = useState<LearningItem[]>([])
  const [skills, setSkills] = useState<SkillRecord[]>([])
  const [milestones, setMilestones] = useState<Milestone[]>([])
  const [goals, setGoals] = useState<StudyGoal[]>([])
  const [focus, setFocus] = useState<FocusTask[]>([])
  const [activityEvents, setActivityEvents] = useState<ActivityEvent[]>([])
  const [settings, setSettings] = useState<UserSettings>(defaultStudySettings)

  const [itemsStatus, setItemsStatus] = useState<LoadStatus>('loading')
  const [skillsStatus, setSkillsStatus] = useState<LoadStatus>('loading')
  const [milestonesStatus, setMilestonesStatus] = useState<LoadStatus>('loading')
  const [goalsStatus, setGoalsStatus] = useState<LoadStatus>('loading')
  const [focusStatus, setFocusStatus] = useState<LoadStatus>('loading')
  const [activityStatus, setActivityStatus] = useState<LoadStatus>('loading')
  const [settingsStatus, setSettingsStatus] = useState<LoadStatus>('loading')
  const [retryKey, setRetryKey] = useState(0)

  const uid = user?.uid ?? null

  useEffect(() => {
    if (!uid) return

    const unsubscribers = [
      studyApi.items.subscribe(
        (loaded) => {
          setItems(loaded)
          setItemsStatus('ready')
        },
        () => setItemsStatus('error'),
      ),
      studyApi.skills.subscribe(
        (loaded) => {
          setSkills(loaded)
          setSkillsStatus('ready')
        },
        () => setSkillsStatus('error'),
      ),
      studyApi.milestones.subscribe(
        (loaded) => {
          setMilestones(loaded)
          setMilestonesStatus('ready')
        },
        () => setMilestonesStatus('error'),
      ),
      studyApi.goals.subscribe(
        (loaded) => {
          setGoals(loaded)
          setGoalsStatus('ready')
        },
        () => setGoalsStatus('error'),
      ),
      studyApi.focus.subscribe(
        (loaded) => {
          setFocus(loaded)
          setFocusStatus('ready')
        },
        () => setFocusStatus('error'),
      ),
      studyApi.activity.subscribe(
        (loaded) => {
          setActivityEvents(loaded)
          setActivityStatus('ready')
        },
        () => setActivityStatus('error'),
      ),
      studyApi.settings.subscribe(
        (loaded) => {
          setSettings(loaded)
          setSettingsStatus('ready')
        },
        () => setSettingsStatus('error'),
      ),
    ]

    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe())
    }
  }, [uid, retryKey])

  const statuses = [
    itemsStatus,
    skillsStatus,
    milestonesStatus,
    goalsStatus,
    focusStatus,
    activityStatus,
    settingsStatus,
  ]

  const status: LoadStatus = statuses.includes('error')
    ? 'error'
    : statuses.includes('loading')
      ? 'loading'
      : 'ready'

  const reload = useCallback(() => {
    setItemsStatus('loading')
    setSkillsStatus('loading')
    setMilestonesStatus('loading')
    setGoalsStatus('loading')
    setFocusStatus('loading')
    setActivityStatus('loading')
    setSettingsStatus('loading')
    setRetryKey((current) => current + 1)
  }, [])

  const profile = useMemo<UserProfile>(() => {
    const rawName = user?.displayName?.trim() || user?.email?.split('@')[0] || 'there'
    const firstName = rawName.split(/\s+/)[0] || rawName
    return {
      name: rawName,
      firstName,
      role: settings.role ?? '',
      initials: initialsFor(rawName),
      email: user?.email ?? '',
    }
  }, [user, settings.role])

  const { todayDate } = useClock()
  const dashboard = useMemo(
    () =>
      status === 'ready'
        ? buildDashboard(
            {
              items,
              skills,
              milestones,
              goals,
              focus,
              activityEvents,
              profile,
              settings,
            },
            todayDate,
          )
        : null,
    [status, items, skills, milestones, goals, focus, activityEvents, profile, settings, todayDate],
  )

  const toggleFocusTask = useCallback(
    (taskId: string) => {
      const previousTask = focus.find((task) => task.id === taskId)
      if (!previousTask) return

      const nextDone = !previousTask.done
      const updatedTask: FocusTask = { ...previousTask, done: nextDone }
      const previousItem =
        nextDone && previousTask.estimatedMinutes > 0
          ? items.find((item) => item.id === previousTask.itemId)
          : undefined
      const updatedItem = previousItem
        ? {
            ...previousItem,
            timeSpentMinutes: previousItem.timeSpentMinutes + previousTask.estimatedMinutes,
          }
        : undefined
      const event = nextDone
        ? createActivityEvent('studied', previousTask.itemId, previousTask.estimatedMinutes)
        : null

      setFocus((current) => current.map((task) => (task.id === taskId ? updatedTask : task)))
      if (updatedItem) {
        setItems((current) =>
          current.map((item) => (item.id === updatedItem.id ? updatedItem : item)),
        )
      }
      if (event) {
        setActivityEvents((current) => [event, ...current])
      }

      const writes: Array<Promise<void>> = [studyApi.focus.update(updatedTask)]
      if (updatedItem) writes.push(studyApi.items.update(updatedItem))
      if (event) writes.push(studyApi.activity.add(event))

      void Promise.all(writes).catch(() => {
        setFocus((current) => current.map((task) => (task.id === taskId ? previousTask : task)))
        if (previousItem) {
          setItems((current) =>
            current.map((item) => (item.id === previousItem.id ? previousItem : item)),
          )
        }
        if (event) {
          setActivityEvents((current) => current.filter((entry) => entry.id !== event.id))
        }
        notify('Could not update focus task. Changes reverted.', 'error')
      })
    },
    [focus, items, notify],
  )

  const moveItem = useCallback(
    (itemId: string, next: ItemStatus) => {
      const previous = items.find((item) => item.id === itemId)
      if (!previous || previous.status === next) return

      const addedMinutes =
        next === 'completed'
          ? Math.max(previous.estimatedMinutes - previous.timeSpentMinutes, 0)
          : 0

      const updated: LearningItem = {
        ...previous,
        status: next,
        progress: next === 'completed' ? 100 : previous.progress,
        timeSpentMinutes: previous.timeSpentMinutes + addedMinutes,
        completedAt: next === 'completed' ? (previous.completedAt ?? today()) : null,
        archivedAt: next === 'archived' ? today() : null,
      }

      const event =
        next === 'in-progress'
          ? createActivityEvent('started', itemId, 0)
          : next === 'completed'
            ? createActivityEvent('completed', itemId, addedMinutes)
            : null

      setItems((current) => current.map((item) => (item.id === itemId ? updated : item)))
      if (event) setActivityEvents((current) => [event, ...current])

      const writes: Array<Promise<void>> = [studyApi.items.update(updated)]
      if (event) writes.push(studyApi.activity.add(event))

      void Promise.all(writes).catch(() => {
        setItems((current) => current.map((item) => (item.id === itemId ? previous : item)))
        if (event) {
          setActivityEvents((current) => current.filter((entry) => entry.id !== event.id))
        }
        notify('Could not move item. Changes reverted.', 'error')
      })
    },
    [items, notify],
  )

  const toggleBookmark = useCallback(
    (itemId: string) => {
      const previous = items.find((item) => item.id === itemId)
      if (!previous) return

      const nextBookmarked = !previous.bookmarked
      const updated: LearningItem = {
        ...previous,
        bookmarked: nextBookmarked,
        bookmarkedAt: nextBookmarked ? today() : null,
      }
      const event = nextBookmarked ? createActivityEvent('bookmarked', itemId, 0) : null

      setItems((current) => current.map((item) => (item.id === itemId ? updated : item)))
      if (event) setActivityEvents((current) => [event, ...current])

      const writes: Array<Promise<void>> = [studyApi.items.update(updated)]
      if (event) writes.push(studyApi.activity.add(event))

      void Promise.all(writes).catch(() => {
        setItems((current) => current.map((item) => (item.id === itemId ? previous : item)))
        if (event) {
          setActivityEvents((current) => current.filter((entry) => entry.id !== event.id))
        }
        notify('Could not update bookmark. Changes reverted.', 'error')
      })
    },
    [items, notify],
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
        bookmarkNote: draft.bookmarkNote?.trim() || undefined,
      }

      if (itemId) {
        const previous = items.find((item) => item.id === itemId)
        if (!previous) return

        const statusChanged = previous.status !== draft.status
        const addedMinutes =
          statusChanged && draft.status === 'completed'
            ? Math.max(draft.estimatedMinutes - previous.timeSpentMinutes, 0)
            : 0

        const updated: LearningItem = {
          ...previous,
          ...details,
          progress: draft.status === 'completed' ? 100 : previous.progress,
          timeSpentMinutes: previous.timeSpentMinutes + addedMinutes,
          completedAt:
            draft.status === 'completed' ? (previous.completedAt ?? today()) : null,
          archivedAt:
            draft.status === 'archived' ? (previous.archivedAt ?? today()) : null,
        }

        const event =
          statusChanged && draft.status === 'in-progress'
            ? createActivityEvent('started', itemId, 0)
            : statusChanged && draft.status === 'completed'
              ? createActivityEvent('completed', itemId, addedMinutes)
              : null

        setItems((current) => current.map((item) => (item.id === itemId ? updated : item)))
        if (event) setActivityEvents((current) => [event, ...current])

        const writes: Array<Promise<void>> = [studyApi.items.update(updated)]
        if (event) writes.push(studyApi.activity.add(event))

        void Promise.all(writes).catch(() => {
          setItems((current) => current.map((item) => (item.id === itemId ? previous : item)))
          if (event) {
            setActivityEvents((current) => current.filter((entry) => entry.id !== event.id))
          }
          notify('Could not update item. Changes reverted.', 'error')
        })
        return
      }

      const createdId = `item-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
      const initialMinutes =
        draft.status === 'completed' ? Math.max(draft.estimatedMinutes, 0) : 0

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

      const event =
        draft.status === 'in-progress'
          ? createActivityEvent('started', createdId, 0)
          : draft.status === 'completed'
            ? createActivityEvent('completed', createdId, initialMinutes)
            : null

      setItems((current) => [created, ...current])
      if (event) setActivityEvents((current) => [event, ...current])

      const writes: Array<Promise<void>> = [studyApi.items.add(created)]
      if (event) writes.push(studyApi.activity.add(event))

      void Promise.all(writes).catch(() => {
        setItems((current) => current.filter((item) => item.id !== created.id))
        if (event) {
          setActivityEvents((current) => current.filter((entry) => entry.id !== event.id))
        }
        notify('Could not save item. Changes reverted.', 'error')
      })
    },
    [items, notify],
  )

  const deleteItem = useCallback(
    (itemId: string) => {
      const previousItem = items.find((item) => item.id === itemId)
      if (!previousItem) return
      const previousFocus = focus.filter((task) => task.itemId === itemId)

      setItems((current) => current.filter((item) => item.id !== itemId))
      setFocus((current) => current.filter((task) => task.itemId !== itemId))

      void studyApi.items.remove(itemId).catch(() => {
        setItems((current) =>
          current.some((item) => item.id === itemId) ? current : [previousItem, ...current],
        )
        if (previousFocus.length > 0) {
          setFocus((current) => {
            const existing = new Set(current.map((task) => task.id))
            const missing = previousFocus.filter((task) => !existing.has(task.id))
            return missing.length > 0 ? [...current, ...missing] : current
          })
        }
        notify('Could not delete item. Changes reverted.', 'error')
      })
    },
    [items, focus, notify],
  )

  const toggleMilestone = useCallback(
    (milestoneId: string) => {
      const previous = milestones.find((milestone) => milestone.id === milestoneId)
      if (!previous) return
      const updated: Milestone = { ...previous, done: !previous.done }

      setMilestones((current) =>
        current.map((milestone) => (milestone.id === milestoneId ? updated : milestone)),
      )

      void studyApi.milestones.update(updated).catch(() => {
        setMilestones((current) =>
          current.map((milestone) => (milestone.id === milestoneId ? previous : milestone)),
        )
        notify('Could not update milestone. Changes reverted.', 'error')
      })
    },
    [milestones, notify],
  )

  const saveMilestone = useCallback(
    (skillId: string, draft: MilestoneDraft, milestoneId?: string) => {
      const title = draft.title.trim()
      if (!title) return

      if (milestoneId) {
        const previous = milestones.find((milestone) => milestone.id === milestoneId)
        if (!previous) return
        const updated: Milestone = { ...previous, title, dueDate: draft.dueDate }

        setMilestones((current) =>
          current.map((milestone) => (milestone.id === milestoneId ? updated : milestone)),
        )

        void studyApi.milestones.update(updated).catch(() => {
          setMilestones((current) =>
            current.map((milestone) => (milestone.id === milestoneId ? previous : milestone)),
          )
          notify('Could not update milestone. Changes reverted.', 'error')
        })
        return
      }

      const created: Milestone = {
        id: `ms-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        skillId,
        title,
        done: false,
        dueDate: draft.dueDate,
      }

      setMilestones((current) => [...current, created])

      void studyApi.milestones.add(created).catch(() => {
        setMilestones((current) => current.filter((milestone) => milestone.id !== created.id))
        notify('Could not save milestone. Changes reverted.', 'error')
      })
    },
    [milestones, notify],
  )

  const deleteMilestone = useCallback(
    (milestoneId: string) => {
      const previous = milestones.find((milestone) => milestone.id === milestoneId)
      if (!previous) return

      setMilestones((current) => current.filter((milestone) => milestone.id !== milestoneId))

      void studyApi.milestones.remove(milestoneId).catch(() => {
        setMilestones((current) =>
          current.some((milestone) => milestone.id === milestoneId) ? current : [...current, previous],
        )
        notify('Could not delete milestone. Changes reverted.', 'error')
      })
    },
    [milestones, notify],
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

      if (skillId) {
        const previous = skills.find((skill) => skill.id === skillId)
        if (!previous) return
        const updated: SkillRecord = { ...previous, ...details }

        setSkills((current) => current.map((skill) => (skill.id === skillId ? updated : skill)))

        void studyApi.skills.update(updated).catch(() => {
          setSkills((current) =>
            current.map((skill) => (skill.id === skillId ? previous : skill)),
          )
          notify('Could not update skill. Changes reverted.', 'error')
        })
        return
      }

      const taken = new Set(skills.map((skill) => skill.id))
      const id = uniqueId(slugify(name, `skill-${Date.now().toString(36)}`), taken)
      const created: SkillRecord = { id, ...details }

      setSkills((current) => [created, ...current])

      void studyApi.skills.add(created).catch(() => {
        setSkills((current) => current.filter((skill) => skill.id !== created.id))
        notify('Could not save skill. Changes reverted.', 'error')
      })
    },
    [skills, notify],
  )

  const deleteSkill = useCallback(
    (skillId: string) => {
      const previousSkill = skills.find((skill) => skill.id === skillId)
      if (!previousSkill) return
      const previousMilestones = milestones.filter((milestone) => milestone.skillId === skillId)
      const previousGoals = goals

      setSkills((current) => current.filter((skill) => skill.id !== skillId))
      setMilestones((current) => current.filter((milestone) => milestone.skillId !== skillId))
      setGoals((current) =>
        current.map((goal) => ({
          ...goal,
          skillIds: goal.skillIds.filter((id) => id !== skillId),
        })),
      )

      void studyApi.skills.remove(skillId).catch(() => {
        setSkills((current) =>
          current.some((skill) => skill.id === skillId) ? current : [previousSkill, ...current],
        )
        if (previousMilestones.length > 0) {
          setMilestones((current) => {
            const existing = new Set(current.map((entry) => entry.id))
            const missing = previousMilestones.filter((entry) => !existing.has(entry.id))
            return missing.length > 0 ? [...current, ...missing] : current
          })
        }
        setGoals(previousGoals)
        notify('Could not delete skill. Changes reverted.', 'error')
      })
    },
    [skills, milestones, goals, notify],
  )

  const updateSettings = useCallback(
    (patch: Partial<UserSettings>) => {
      const previous = settings
      const next: UserSettings = { ...settings, ...patch }

      setSettings(next)

      void studyApi.settings.save(next).catch(() => {
        setSettings(previous)
        notify('Could not save settings. Changes reverted.', 'error')
      })
    },
    [settings, notify],
  )

  const updateProfile = useCallback(
    (patch: Partial<UserProfile>) => {
      if (patch.role !== undefined) {
        updateSettings({ role: patch.role })
      }
    },
    [updateSettings],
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

      if (goalId) {
        const previous = goals.find((goal) => goal.id === goalId)
        if (!previous) return
        const updated: StudyGoal = { ...previous, ...details }

        setGoals((current) => current.map((goal) => (goal.id === goalId ? updated : goal)))

        void studyApi.goals.update(updated).catch(() => {
          setGoals((current) => current.map((goal) => (goal.id === goalId ? previous : goal)))
          notify('Could not update goal. Changes reverted.', 'error')
        })
        return
      }

      const taken = new Set(goals.map((goal) => goal.id))
      const id = uniqueId(slugify(title, `goal-${Date.now().toString(36)}`), taken)
      const created: StudyGoal = { id, ...details }

      setGoals((current) => [...current, created])

      void studyApi.goals.add(created).catch(() => {
        setGoals((current) => current.filter((goal) => goal.id !== created.id))
        notify('Could not save goal. Changes reverted.', 'error')
      })
    },
    [goals, notify],
  )

  const deleteGoal = useCallback(
    (goalId: string) => {
      const previous = goals.find((goal) => goal.id === goalId)
      if (!previous) return

      setGoals((current) => current.filter((goal) => goal.id !== goalId))

      void studyApi.goals.remove(goalId).catch(() => {
        setGoals((current) =>
          current.some((goal) => goal.id === goalId) ? current : [...current, previous],
        )
        notify('Could not delete goal. Changes reverted.', 'error')
      })
    },
    [goals, notify],
  )

  const value = useMemo(
    () => ({
      status,
      dashboard,
      items,
      milestones,
      activity: activityEvents,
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
      items,
      milestones,
      activityEvents,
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
