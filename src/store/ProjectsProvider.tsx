import { useCallback, useEffect, useMemo, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { TaskComposer } from '../components/projects/TaskComposer'
import { projectsApi } from '../data/projects/repository'
import type { Project, ProjectDraft, ProjectTask, TaskStatus } from '../data/projects/types'
import { toISODate } from '../lib/date'
import type {
  ProjectsContextValue,
  ProjectsStatus,
  TaskComposerState,
} from './projects-context'
import { ProjectsContext } from './projects-context'

const today = () => toISODate(new Date())

const closedComposer: TaskComposerState = {
  open: false,
  taskId: null,
  projectId: null,
  status: 'todo',
}

export function ProjectsProvider() {
  const [projects, setProjects] = useState<Project[]>([])
  const [tasks, setTasks] = useState<ProjectTask[]>([])
  const [status, setStatus] = useState<ProjectsStatus>('loading')
  const [composer, setComposer] = useState<TaskComposerState>(closedComposer)

  const load = useCallback(async () => {
    try {
      const data = await projectsApi.getData()
      setProjects(data.projects)
      setTasks(data.tasks)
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
    })
  }, [])

  const closeComposer = useCallback(() => {
    setComposer((current) => ({ ...current, open: false }))
  }, [])

  const saveTask = useCallback<ProjectsContextValue['saveTask']>((draft, taskId) => {
    const title = draft.title.trim()
    if (!title) return

    if (taskId) {
      setTasks((current) =>
        current.map((task) =>
          task.id === taskId
            ? {
                ...task,
                ...draft,
                title,
                notes: draft.notes.trim() || undefined,
                completedAt: draft.status === 'done' ? (task.completedAt ?? today()) : null,
              }
            : task,
        ),
      )
      return
    }

    const created: ProjectTask = {
      id: `task-${Date.now().toString(36)}`,
      ...draft,
      title,
      notes: draft.notes.trim() || undefined,
      createdAt: today(),
      completedAt: draft.status === 'done' ? today() : null,
    }

    setTasks((current) => [created, ...current])
  }, [])

  const moveTask = useCallback((taskId: string, next: TaskStatus) => {
    setTasks((current) =>
      current.map((task) =>
        task.id === taskId
          ? {
              ...task,
              status: next,
              completedAt: next === 'done' ? (task.completedAt ?? today()) : null,
            }
          : task,
      ),
    )
  }, [])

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

  return (
    <ProjectsContext.Provider value={value}>
      <Outlet />
      <TaskComposer />
    </ProjectsContext.Provider>
  )
}
