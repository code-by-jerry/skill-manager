import { useCallback, useEffect, useMemo, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { TaskComposer } from '../components/projects/TaskComposer'
import { ConfirmDialog } from '../components/ui/confirm-dialog'
import { moneyApi } from '../data/money/repository'
import type { MoneyEntry } from '../data/money/types'
import { projectsApi } from '../data/projects/repository'
import type { Project, ProjectDraft, ProjectTask, TaskStatus } from '../data/projects/types'
import { toISODate } from '../lib/date'
import type {
  ProjectsContextValue,
  ProjectsStatus,
  TaskComposerState,
} from './projects-context'
import { ProjectsContext } from './projects-context'
import { useStudy } from './study-context'

const today = () => toISODate(new Date())

const closedComposer: TaskComposerState = {
  open: false,
  taskId: null,
  projectId: null,
  status: 'todo',
  milestoneId: null,
  title: null,
}

export function ProjectsProvider() {
  const [projects, setProjects] = useState<Project[]>([])
  const [tasks, setTasks] = useState<ProjectTask[]>([])
  const [entries, setEntries] = useState<MoneyEntry[]>([])
  const [status, setStatus] = useState<ProjectsStatus>('loading')
  const [composer, setComposer] = useState<TaskComposerState>(closedComposer)
  const [milestonePrompt, setMilestonePrompt] = useState<{
    milestoneId: string
    taskTitle: string
  } | null>(null)
  const { milestones, toggleMilestone } = useStudy()

  const load = useCallback(async () => {
    try {
      const [data, moneyEntries] = await Promise.all([
        projectsApi.getData(),
        moneyApi.getEntries(),
      ])
      setProjects(data.projects)
      setTasks(data.tasks)
      setEntries(moneyEntries)
      setStatus('ready')
    } catch {
      setStatus('error')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (status !== 'ready') return
    void projectsApi.saveData({ projects, tasks })
  }, [projects, tasks, status])

  const reload = useCallback(() => {
    setStatus('loading')
    void load()
  }, [load])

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

      const previous = taskId ? tasks.find((entry) => entry.id === taskId) : undefined
      const milestoneId = draft.milestoneId.trim() || undefined
      const details = {
        ...draft,
        title,
        milestoneId,
        notes: draft.notes.trim() || undefined,
      }

      if (taskId) {
        setTasks((current) =>
          current.map((task) =>
            task.id === taskId
              ? {
                  ...task,
                  ...details,
                  completedAt: draft.status === 'done' ? (task.completedAt ?? today()) : null,
                }
              : task,
          ),
        )
      } else {
        const created: ProjectTask = {
          id: `task-${Date.now().toString(36)}`,
          ...details,
          createdAt: today(),
          completedAt: draft.status === 'done' ? today() : null,
        }

        setTasks((current) => [created, ...current])
      }

      if (draft.status === 'done' && previous?.status !== 'done') {
        promptForMilestone(milestoneId, title)
      }
    },
    [tasks, promptForMilestone],
  )

  const moveTask = useCallback(
    (taskId: string, next: TaskStatus) => {
      const task = tasks.find((entry) => entry.id === taskId)

      setTasks((current) =>
        current.map((entry) =>
          entry.id === taskId
            ? {
                ...entry,
                status: next,
                completedAt: next === 'done' ? (entry.completedAt ?? today()) : null,
              }
            : entry,
        ),
      )

      if (next === 'done' && task && task.status !== 'done') {
        promptForMilestone(task.milestoneId, task.title)
      }
    },
    [tasks, promptForMilestone],
  )

  const deleteTask = useCallback((taskId: string) => {
    setTasks((current) => current.filter((task) => task.id !== taskId))
  }, [])

  const toggleSubtask = useCallback((taskId: string, subtaskId: string) => {
    setTasks((current) =>
      current.map((task) =>
        task.id === taskId
          ? {
              ...task,
              subtasks: task.subtasks.map((subtask) =>
                subtask.id === subtaskId ? { ...subtask, done: !subtask.done } : subtask,
              ),
            }
          : task,
      ),
    )
  }, [])

  const addProject = useCallback((draft: ProjectDraft) => {
    const name = draft.name.trim()
    if (!name) return

    setProjects((current) => {
      const slug =
        name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '') || `project-${Date.now().toString(36)}`
      const taken = new Set(current.map((project) => project.id))
      let id = slug
      let suffix = 2
      while (taken.has(id)) {
        id = `${slug}-${suffix}`
        suffix += 1
      }

      const colors: Project['color'][] = ['accent', 'info', 'success', 'warning']

      return [
        ...current,
        {
          id,
          name,
          description: draft.description.trim() || 'No description yet.',
          status: 'active',
          color: colors[current.length % colors.length],
          dueDate: draft.dueDate,
          createdAt: today(),
        },
      ]
    })
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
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
  }, [openComposer])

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
      openComposer,
      closeComposer,
    ],
  )

  const promptMilestone = milestonePrompt
    ? milestones.find((milestone) => milestone.id === milestonePrompt.milestoneId)
    : null

  return (
    <ProjectsContext.Provider value={value}>
      <Outlet />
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
