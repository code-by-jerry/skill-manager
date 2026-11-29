import { createContext, useContext } from 'react'
import type {
  Project,
  ProjectDraft,
  ProjectTask,
  TaskDraft,
  TaskStatus,
} from '../data/projects/types'

export type ProjectsStatus = 'loading' | 'ready' | 'error'

export interface TaskComposerState {
  open: boolean
  taskId: string | null
  projectId: string | null
  status: TaskStatus
}

export interface ProjectsContextValue {
  status: ProjectsStatus
  projects: Project[]
  tasks: ProjectTask[]
  composer: TaskComposerState
  reload: () => void
  saveTask: (draft: TaskDraft, taskId?: string) => void
  moveTask: (taskId: string, status: TaskStatus) => void
  deleteTask: (taskId: string) => void
  toggleSubtask: (taskId: string, subtaskId: string) => void
  addProject: (draft: ProjectDraft) => void
  openComposer: (options?: { taskId?: string; projectId?: string; status?: TaskStatus }) => void
  closeComposer: () => void
}

export const ProjectsContext = createContext<ProjectsContextValue | null>(null)

export function useProjects() {
  const context = useContext(ProjectsContext)
  if (!context) throw new Error('useProjects must be used inside ProjectsProvider')
  return context
}
