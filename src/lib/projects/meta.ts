import type { CSSProperties } from 'react'
import type { BadgeTone } from '../../components/ui/badge'
import type {
  PresetProjectColor,
  Project,
  ProjectTask,
  TaskClosingStatus,
  TaskDepartment,
  TaskPriority,
  TaskStatus,
  TaskType,
} from '../../data/projects/types'
import { addDays, parseISODate, startOfWeek, toISODate } from '../date'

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

export const taskDepartments: TaskDepartment[] = [
  'engineering',
  'web',
  'mobile',
  'api',
  'design',
  'devops',
  'qa',
  'product',
]

export const departmentMeta: Record<TaskDepartment, { label: string }> = {
  engineering: { label: 'Engineering / Dev' },
  web: { label: 'Web App' },
  mobile: { label: 'Mobile App' },
  api: { label: 'API / Backend' },
  design: { label: 'UI / UX Design' },
  devops: { label: 'DevOps & Cloud' },
  qa: { label: 'QA & Testing' },
  product: { label: 'Product / Ops' },
}

export const taskTypes: TaskType[] = [
  'feature',
  'bug',
  'api-integration',
  'ui-frontend',
  'mobile-build',
  'database',
  'devops-deploy',
  'ecommerce',
  'qa-testing',
  'code-review',
  'ui-ux-design',
  'client-meeting',
  'internal-meeting',
  'meeting',
  'demo-review',
  'standup-sync',
  'client-support',
  'planning-scope',
  'content-copy',
  'research',
  'maintenance',
  'docs',
]

export const taskTypeMeta: Record<TaskType, { label: string }> = {
  feature: { label: 'Feature' },
  bug: { label: 'Bug Fix' },
  'api-integration': { label: 'API Integration' },
  'ui-frontend': { label: 'UI / Frontend' },
  'mobile-build': { label: 'Mobile Build' },
  database: { label: 'Database / Schema' },
  'devops-deploy': { label: 'DevOps / Deploy' },
  ecommerce: { label: 'E-commerce / Shopify' },
  'qa-testing': { label: 'Testing / QA' },
  'code-review': { label: 'Code Review' },
  'ui-ux-design': { label: 'UI / UX Design' },
  'client-meeting': { label: 'Client Meeting' },
  'internal-meeting': { label: 'Internal Meeting' },
  meeting: { label: 'Meeting (General)' },
  'demo-review': { label: 'Demo / Review' },
  'standup-sync': { label: 'Standup / Sync' },
  'client-support': { label: 'Client Support' },
  'planning-scope': { label: 'Planning / Scoping' },
  'content-copy': { label: 'Content / Copy' },
  research: { label: 'Research / Spike' },
  maintenance: { label: 'Maintenance' },
  docs: { label: 'Documentation' },
}

export const taskClosingStatuses: TaskClosingStatus[] = [
  'completed',
  'verified',
  'handed-off',
  'cancelled',
]

export const closingStatusMeta: Record<TaskClosingStatus, { label: string; tone: BadgeTone }> = {
  completed: { label: 'Completed', tone: 'success' },
  verified: { label: 'Verified & Deployed', tone: 'accent' },
  'handed-off': { label: 'Handed Off', tone: 'info' },
  cancelled: { label: 'Cancelled / Closed', tone: 'neutral' },
}

export const projectColors: PresetProjectColor[] = ['accent', 'info', 'success', 'warning']

export const projectColorLabels: Record<PresetProjectColor, string> = {
  accent: 'Indigo',
  info: 'Blue',
  success: 'Green',
  warning: 'Amber',
}

export const projectColorStyles: Record<PresetProjectColor, { dot: string; soft: string; text: string }> = {
  accent: { dot: 'bg-accent', soft: 'bg-accent-soft', text: 'text-accent-ink' },
  info: { dot: 'bg-info', soft: 'bg-info-soft', text: 'text-info' },
  success: { dot: 'bg-success', soft: 'bg-success-soft', text: 'text-success' },
  warning: { dot: 'bg-warning', soft: 'bg-warning-soft', text: 'text-warning' },
}

export const presetProjectHex: Record<PresetProjectColor, string> = {
  accent: '#5b57d1',
  info: '#2b6a94',
  success: '#1c7350',
  warning: '#97620b',
}

export function isHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value.trim())
}

export function resolveProjectHex(color?: string): string {
  if (!color) return presetProjectHex.accent
  if (isHexColor(color)) return color.trim().toLowerCase()
  if (color in presetProjectHex) return presetProjectHex[color as PresetProjectColor]
  return presetProjectHex.accent
}

export interface ResolvedProjectColor {
  dot: string
  soft: string
  text: string
  dotStyle?: CSSProperties
  iconStyle?: CSSProperties
}

export function getProjectColor(color?: string): ResolvedProjectColor {
  if (color && color in projectColorStyles) {
    return projectColorStyles[color as PresetProjectColor]
  }
  const hex = resolveProjectHex(color)
  return {
    dot: '',
    soft: '',
    text: '',
    dotStyle: { backgroundColor: hex },
    iconStyle: { backgroundColor: `${hex}1f`, color: hex },
  }
}

export const projectStatusMeta: Record<Project['status'], { label: string; tone: BadgeTone }> = {
  active: { label: 'Active', tone: 'success' },
  paused: { label: 'Paused', tone: 'warning' },
  done: { label: 'Done', tone: 'neutral' },
}

export type TaskDueFilter = 'all' | 'today' | 'this-week' | 'overdue' | 'no-date'

export function isOverdue(dueDate: string | null, today = toISODate(new Date())) {
  if (!dueDate) return false
  return dueDate < today
}

export function matchesTaskDueFilter(
  task: Pick<ProjectTask, 'dueDate' | 'status'>,
  filter: TaskDueFilter,
  today: string,
): boolean {
  if (filter === 'all') return true
  if (filter === 'no-date') return task.dueDate === null
  if (!task.dueDate) return false
  if (filter === 'today') return task.dueDate === today
  if (filter === 'overdue') return task.status !== 'done' && task.dueDate < today

  // 'this-week': Monday through Sunday of `today`'s week
  const weekStart = startOfWeek(parseISODate(today))
  const weekStartKey = toISODate(weekStart)
  const weekEndKey = toISODate(addDays(weekStart, 6))
  return task.dueDate >= weekStartKey && task.dueDate <= weekEndKey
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
