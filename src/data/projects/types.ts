export type ProjectStatus = 'active' | 'paused' | 'done'

export type ProjectColor = 'accent' | 'info' | 'success' | 'warning'

export interface Project {
  id: string
  name: string
  description: string
  status: ProjectStatus
  color: ProjectColor
  dueDate: string | null
  archived?: boolean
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
  /** Optional link to a Study milestone this task is practice for. */
  milestoneId?: string
}

export interface TaskDraft {
  projectId: string
  title: string
  notes: string
  status: TaskStatus
  priority: TaskPriority
  dueDate: string | null
  subtasks: Subtask[]
  /** Empty string means "no milestone". */
  milestoneId: string
}

export interface ProjectDraft {
  name: string
  description: string
  color?: ProjectColor
  status?: ProjectStatus
  dueDate: string | null
}

export interface ProjectData {
  projects: Project[]
  tasks: ProjectTask[]
}
