import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { TaskComposer } from '../components/projects/TaskComposer'
import { ConfirmDialog } from '../components/ui/confirm-dialog'
import { projectsApi } from '../data/projects/repository'
import type { Project, ProjectDraft, ProjectTask, TaskStatus } from '../data/projects/types'
import { useAuth } from './auth-context'
import { useComposer } from './composer-context'
import { useMoney } from './money-context'
import type {
  ProjectsContextValue,
  ProjectsStatus,
  TaskComposerState,
} from './projects-context'
import { ProjectsContext } from './projects-context'
import { useStudy } from './study-context'

const closedComposer: TaskComposerState = {
  open: false,
  taskId: null,
  projectId: null,
  status: 'todo',
  milestoneId: null,
  title: null,
}

export function ProjectsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const { entries } = useMoney()
  const { milestones, toggleMilestone } = useStudy()
  const { pathname } = useLocation()
  const { notify } = useComposer()

  const [projects, setProjects] = useState<Project[]>([])
  const [tasks, setTasks] = useState<ProjectTask[]>([])
  const [projectsStatus, setProjectsStatus] = useState<ProjectsStatus>('loading')
  const [tasksStatus, setTasksStatus] = useState<ProjectsStatus>('loading')
  const [retryKey, setRetryKey] = useState(0)
  const [composer, setComposer] = useState<TaskComposerState>(closedComposer)
  const [milestonePrompt, setMilestonePrompt] = useState<{
    milestoneId: string
    taskTitle: string
  } | null>(null)

  const uid = user?.uid ?? null

  useEffect(() => {
    if (!uid) return

    const unsubscribeProjects = projectsApi.projects.subscribe(
      (loaded) => {
        setProjects(loaded)
        setProjectsStatus('ready')
      },
      () => {
        setProjectsStatus('error')
      },
    )

    const unsubscribeTasks = projectsApi.tasks.subscribe(
      (loaded) => {
        setTasks(loaded)
        setTasksStatus('ready')
      },
      () => {
        setTasksStatus('error')
      },
    )

    return () => {
      unsubscribeProjects()
      unsubscribeTasks()
    }
  }, [uid, retryKey])

  const status: ProjectsStatus =
    projectsStatus === 'error' || tasksStatus === 'error'
      ? 'error'
      : projectsStatus === 'loading' || tasksStatus === 'loading'
        ? 'loading'
        : 'ready'

  const reload = useCallback(() => {
    setProjectsStatus('loading')
    setTasksStatus('loading')
    setRetryKey((current) => current + 1)
  }, [])

  const openComposer = useCallback<ProjectsContextValue['openComposer']>((options) => {
    setComposer({
      open: true,
      taskId: options?.taskId ?? null,
      projectId: options?.projectId ?? null,
      status: options?.status ?? 'todo',
      milestoneId: options?.milestoneId ?? null,
      title: options?.title ?? null,
    })
  }, [])

  const closeComposer = useCallback(() => {
    setComposer((current) => ({ ...current, open: false }))
  }, [])

  /** Only ask when the milestone exists and is still open. */
  const promptForMilestone = useCallback(
    (milestoneId: string | undefined, taskTitle: string) => {
      if (!milestoneId) return
      const milestone = milestones.find((entry) => entry.id === milestoneId)
      if (milestone && !milestone.done) {
        setMilestonePrompt({ milestoneId, taskTitle })
      }
    },
    [milestones],
  )

  const saveTask = useCallback<ProjectsContextValue['saveTask']>(
    (draft, taskId) => {
      const title = draft.title.trim()
      if (!title) return

      const nowIso = new Date().toISOString()
      const previous = taskId ? tasks.find((entry) => entry.id === taskId) : undefined
      const milestoneId = draft.milestoneId.trim() || undefined
      const details = {
        ...draft,
        title,
        milestoneId,
        notes: draft.notes.trim() || undefined,
      }

      if (taskId) {
        if (!previous) return
        const updated: ProjectTask = {
          ...previous,
          ...details,
          completedAt: draft.status === 'done' ? (previous.completedAt ?? nowIso) : null,
        }

        setTasks((current) => current.map((task) => (task.id === taskId ? updated : task)))

        void projectsApi.tasks.update(updated).catch(() => {
          setTasks((current) => current.map((task) => (task.id === taskId ? previous : task)))
          notify('Could not update task. Changes reverted.', 'error')
        })
      } else {
        const created: ProjectTask = {
          id: `task-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          ...details,
          createdAt: nowIso,
          completedAt: draft.status === 'done' ? nowIso : null,
        }

        setTasks((current) => [created, ...current])

        void projectsApi.tasks.add(created).catch(() => {
          setTasks((current) => current.filter((task) => task.id !== created.id))
          notify('Could not save task. Changes reverted.', 'error')
        })
      }

      if (draft.status === 'done' && previous?.status !== 'done') {
        promptForMilestone(milestoneId, title)
      }
    },
    [tasks, promptForMilestone, notify],
  )

  const moveTask = useCallback(
    (taskId: string, next: TaskStatus) => {
      const previous = tasks.find((entry) => entry.id === taskId)
      if (!previous || previous.status === next) return

      const updated: ProjectTask = {
        ...previous,
        status: next,
        completedAt: next === 'done' ? (previous.completedAt ?? new Date().toISOString()) : null,
      }

      setTasks((current) => current.map((entry) => (entry.id === taskId ? updated : entry)))

      void projectsApi.tasks.update(updated).catch(() => {
        setTasks((current) => current.map((entry) => (entry.id === taskId ? previous : entry)))
        notify('Could not move task. Changes reverted.', 'error')
      })

      if (next === 'done') {
        promptForMilestone(previous.milestoneId, previous.title)
      }
    },
    [tasks, promptForMilestone, notify],
  )

  const deleteTask = useCallback(
    (taskId: string) => {
      const previous = tasks.find((task) => task.id === taskId)
      if (!previous) return

      setTasks((current) => current.filter((task) => task.id !== taskId))

      void projectsApi.tasks.remove(taskId).catch(() => {
        setTasks((current) =>
          current.some((task) => task.id === taskId) ? current : [previous, ...current],
        )
        notify('Could not delete task. Changes reverted.', 'error')
      })
    },
    [tasks, notify],
  )

  const toggleSubtask = useCallback(
    (taskId: string, subtaskId: string) => {
      const previous = tasks.find((task) => task.id === taskId)
      if (!previous) return

      const updated: ProjectTask = {
        ...previous,
        subtasks: previous.subtasks.map((subtask) =>
          subtask.id === subtaskId ? { ...subtask, done: !subtask.done } : subtask,
        ),
      }

      setTasks((current) => current.map((task) => (task.id === taskId ? updated : task)))

      void projectsApi.tasks.update(updated).catch(() => {
        setTasks((current) => current.map((task) => (task.id === taskId ? previous : task)))
        notify('Could not update subtask. Changes reverted.', 'error')
      })
    },
    [tasks, notify],
  )

  const addProject = useCallback(
    (draft: ProjectDraft) => {
      const name = draft.name.trim()
      if (!name) return

      const slug =
        name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '') || `project-${Date.now().toString(36)}`
      const taken = new Set(projects.map((project) => project.id))
      let id = slug
      let suffix = 2
      while (taken.has(id)) {
        id = `${slug}-${suffix}`
        suffix += 1
      }

      const colors: Project['color'][] = ['accent', 'info', 'success', 'warning']
      const created: Project = {
        id,
        name,
        description: draft.description.trim() || 'No description yet.',
        status: draft.status ?? 'active',
        color: draft.color ?? colors[projects.length % colors.length],
        dueDate: draft.dueDate,
        archived: false,
        createdAt: new Date().toISOString(),
      }

      setProjects((current) => [...current, created])

      void projectsApi.projects.add(created).catch(() => {
        setProjects((current) => current.filter((project) => project.id !== created.id))
        notify('Could not create project. Changes reverted.', 'error')
      })
    },
    [projects, notify],
  )

  const updateProject = useCallback<ProjectsContextValue['updateProject']>(
    (projectId, draft) => {
      const previous = projects.find((project) => project.id === projectId)
      if (!previous) return

      const name = draft.name.trim()
      if (!name) return

      const updated: Project = {
        ...previous,
        name,
        description: draft.description.trim() || 'No description yet.',
        color: draft.color ?? previous.color,
        status: draft.status ?? previous.status,
        dueDate: draft.dueDate,
      }

      setProjects((current) =>
        current.map((project) => (project.id === projectId ? updated : project)),
      )

      void projectsApi.projects.update(updated).catch(() => {
        setProjects((current) =>
          current.map((project) => (project.id === projectId ? previous : project)),
        )
        notify('Could not update project. Changes reverted.', 'error')
      })
    },
    [projects, notify],
  )

  const setProjectArchived = useCallback(
    (projectId: string, archived: boolean) => {
      const previous = projects.find((project) => project.id === projectId)
      if (!previous || Boolean(previous.archived) === archived) return

      const updated: Project = { ...previous, archived }
      setProjects((current) =>
        current.map((project) => (project.id === projectId ? updated : project)),
      )

      void projectsApi.projects.update(updated).catch(() => {
        setProjects((current) =>
          current.map((project) => (project.id === projectId ? previous : project)),
        )
        notify(
          archived ? 'Could not archive project. Changes reverted.' : 'Could not restore project. Changes reverted.',
          'error',
        )
      })
    },
    [projects, notify],
  )

  const archiveProject = useCallback(
    (projectId: string) => setProjectArchived(projectId, true),
    [setProjectArchived],
  )

  const restoreProject = useCallback(
    (projectId: string) => setProjectArchived(projectId, false),
    [setProjectArchived],
  )

  const deleteProject = useCallback(
    (projectId: string) => {
      const previousProject = projects.find((project) => project.id === projectId)
      if (!previousProject) return
      const previousTasks = tasks.filter((task) => task.projectId === projectId)

      setProjects((current) => current.filter((project) => project.id !== projectId))
      setTasks((current) => current.filter((task) => task.projectId !== projectId))

      void projectsApi.projects.remove(projectId).catch(() => {
        setProjects((current) =>
          current.some((project) => project.id === projectId) ? current : [...current, previousProject],
        )
        setTasks((current) => {
          const existing = new Set(current.map((task) => task.id))
          const missing = previousTasks.filter((task) => !existing.has(task.id))
          return missing.length > 0 ? [...missing, ...current] : current
        })
        notify('Could not delete project. Changes reverted.', 'error')
      })
    },
    [projects, tasks, notify],
  )

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!pathname.startsWith('/projects')) return
      if (event.key.toLowerCase() !== 'n') return
      if (event.metaKey || event.ctrlKey || event.altKey) return

      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.isContentEditable ||
          target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return
      }

      event.preventDefault()
      openComposer()
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [openComposer, pathname])

  const value = useMemo(
    () => ({
      status,
      projects,
      tasks,
      entries,
      composer,
      reload,
      saveTask,
      moveTask,
      deleteTask,
      toggleSubtask,
      addProject,
      updateProject,
      archiveProject,
      restoreProject,
      deleteProject,
      openComposer,
      closeComposer,
    }),
    [
      status,
      projects,
      tasks,
      entries,
      composer,
      reload,
      saveTask,
      moveTask,
      deleteTask,
      toggleSubtask,
      addProject,
      updateProject,
      archiveProject,
      restoreProject,
      deleteProject,
      openComposer,
      closeComposer,
    ],
  )

  const promptMilestone = milestonePrompt
    ? milestones.find((milestone) => milestone.id === milestonePrompt.milestoneId)
    : null

  return (
    <ProjectsContext.Provider value={value}>
      {children}
      <TaskComposer />

      {milestonePrompt ? (
        <ConfirmDialog
          title="Task done — tick the milestone too?"
          description={`"${milestonePrompt.taskTitle}" is linked to the study milestone "${
            promptMilestone?.title ?? 'this milestone'
          }". Mark it complete in Study?`}
          confirmLabel="Mark milestone done"
          confirmTone="accent"
          cancelLabel="Not yet"
          onConfirm={() => {
            toggleMilestone(milestonePrompt.milestoneId)
            setMilestonePrompt(null)
          }}
          onCancel={() => setMilestonePrompt(null)}
        />
      ) : null}
    </ProjectsContext.Provider>
  )
}
