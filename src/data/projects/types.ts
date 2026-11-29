export type ProjectStatus = 'active' | 'paused' | 'done'

export type ProjectColor = 'accent' | 'info' | 'success' | 'warning'

export interface Project {
  id: string
  name: string
  description: string
  status: ProjectStatus
  color: ProjectColor
  dueDate: string | null
  createdAt: string
}

export type TaskStatus = 'todo' | 'doing' | 'blocked' | 'done'

export type TaskPriority = 'low' | 'medium' | 'high'

export interface Subtask {
  id: string
  title: string
  done: boolean
}

export interface ProjectTask {
  id: string
  projectId: string
  title: string
  notes?: string
  status: TaskStatus
  priority: TaskPriority
  dueDate: string | null
  createdAt: string
  completedAt: string | null
  subtasks: Subtask[]
}

export interface TaskDraft {
  projectId: string
  title: string
  notes: string
  status: TaskStatus
  priority: TaskPriority
  dueDate: string | null
  subtasks: Subtask[]
}

export interface ProjectDraft {
  name: string
  description: string
  dueDate: string | null
}

export interface ProjectData {
  projects: Project[]
  tasks: ProjectTask[]
}
