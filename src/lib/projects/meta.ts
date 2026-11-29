import type { BadgeTone } from '../../components/ui/badge'
import type { Project, ProjectColor, ProjectTask, TaskPriority, TaskStatus } from '../../data/projects/types'

export const taskColumns: TaskStatus[] = ['todo', 'doing', 'blocked', 'done']

export const taskStatusMeta: Record<TaskStatus, { label: string; tone: BadgeTone }> = {
  todo: { label: 'To do', tone: 'neutral' },
  doing: { label: 'Doing', tone: 'warning' },
  blocked: { label: 'Blocked', tone: 'danger' },
  done: { label: 'Done', tone: 'success' },
}

export const taskPriorityMeta: Record<TaskPriority, { label: string; tone: BadgeTone }> = {
  low: { label: 'Low', tone: 'neutral' },
  medium: { label: 'Medium', tone: 'warning' },
  high: { label: 'High', tone: 'danger' },
}

export const projectColorStyles: Record<ProjectColor, { dot: string; soft: string; text: string }> = {
  accent: { dot: 'bg-accent', soft: 'bg-accent-soft', text: 'text-accent-ink' },
  info: { dot: 'bg-info', soft: 'bg-info-soft', text: 'text-info' },
  success: { dot: 'bg-success', soft: 'bg-success-soft', text: 'text-success' },
  warning: { dot: 'bg-warning', soft: 'bg-warning-soft', text: 'text-warning' },
}

export const projectStatusMeta: Record<Project['status'], { label: string; tone: BadgeTone }> = {
  active: { label: 'Active', tone: 'success' },
  paused: { label: 'Paused', tone: 'warning' },
  done: { label: 'Done', tone: 'neutral' },
}

export function isOverdue(dueDate: string | null) {
  if (!dueDate) return false
  return dueDate < new Date().toISOString().slice(0, 10)
}

export function taskDone(task: ProjectTask) {
  return task.status === 'done'
}

export function subtaskProgress(task: ProjectTask) {
  if (task.subtasks.length === 0) return null
  return {
    done: task.subtasks.filter((subtask) => subtask.done).length,
    total: task.subtasks.length,
  }
}

export function projectProgress(tasks: ProjectTask[]) {
  const total = tasks.length
  const done = tasks.filter((task) => task.status === 'done').length
  return { done, total, percent: total === 0 ? 0 : Math.round((done / total) * 100) }
}
