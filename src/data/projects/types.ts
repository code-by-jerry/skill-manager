export type ProjectStatus = 'active' | 'paused' | 'done'

export type PresetProjectColor = 'accent' | 'info' | 'success' | 'warning'

export type ProjectColor = PresetProjectColor | (string & {})

export type TeamRole = 'manager' | 'member'

export interface TeamMember {
  email: string
  role: TeamRole
  name?: string
  capacityHoursPerWeek: number
}

export interface OrganizationMember {
  email: string
  name?: string
  defaultCapacityHours: number
}

export interface Organization {
  id: string
  name: string
  description?: string
  ownerEmail: string
  /** Admins assigned to manage this organization (includes ownerEmail). */
  adminEmails?: string[]
  members: OrganizationMember[]
  memberEmails: string[]
  createdAt: string
  updatedAt: string
}

export interface OrganizationDraft {
  name: string
  description?: string
  adminEmails?: string[]
}

export interface Project {
  id: string
  name: string
  description: string
  status: ProjectStatus
  color: ProjectColor
  dueDate: string | null
  archived?: boolean
  organizationId?: string
  key: string
  nextTaskNumber: number
  ownerUid: string
  ownerEmail: string
  team: TeamMember[]
  managers: string[]
  participants: string[]
  createdAt: string
  updatedAt: string
}

export type TaskStatus = 'todo' | 'doing' | 'blocked' | 'done'

export type TaskPriority = 'low' | 'medium' | 'high'

export type TaskDepartment =
  | 'engineering'
  | 'web'
  | 'mobile'
  | 'api'
  | 'design'
  | 'devops'
  | 'qa'
  | 'product'

export type TaskType =
  | 'feature'
  | 'bug'
  | 'api-integration'
  | 'ui-frontend'
  | 'mobile-build'
  | 'database'
  | 'devops-deploy'
  | 'ecommerce'
  | 'qa-testing'
  | 'code-review'
  | 'ui-ux-design'
  | 'client-meeting'
  | 'internal-meeting'
  | 'meeting'
  | 'demo-review'
  | 'standup-sync'
  | 'client-support'
  | 'planning-scope'
  | 'content-copy'
  | 'research'
  | 'maintenance'
  | 'docs'

export type TaskClosingStatus = 'completed' | 'verified' | 'handed-off' | 'cancelled'

export interface TaskDeliverable {
  label: string
  urlOrPath: string
}

export interface Subtask {
  id: string
  title: string
  done: boolean
}

export interface ProjectTask {
  id: string
  projectId: string
  code: string
  number: number
  title: string
  notes?: string
  status: TaskStatus
  priority: TaskPriority
  dueDate: string | null
  estimateMinutes?: number
  tags: string[]
  subtasks: Subtask[]
  assigneeEmail: string | null
  reportingToEmail?: string | null
  department?: TaskDepartment
  taskType?: TaskType
  closingStatus?: TaskClosingStatus
  closingNote?: string
  deliverables?: TaskDeliverable[]
  createdByEmail: string
  createdAt: string
  updatedAt: string
  completedAt: string | null
  /** Optional link to a Study milestone (owner-only private link). */
  milestoneId?: string
}

export type TaskActivityType =
  | 'created'
  | 'status'
  | 'assignee'
  | 'due'
  | 'priority'
  | 'estimate'
  | 'edited'
  | 'comment'
  | 'time'
  | 'team'
  | 'archived'

export interface TaskActivity {
  id: string
  projectId: string
  taskId: string | null
  type: TaskActivityType
  actorEmail: string
  actorName: string
  summary: string
  data?: { from?: string; to?: string }
  mentions: string[]
  createdAt: string
}

export interface ProjectTimeEntry {
  id: string
  projectId: string
  taskId: string
  taskCode: string
  userEmail: string
  date: string
  minutes: number
  note?: string
  source: 'timer' | 'manual'
  createdAt: string
}

export interface RunningTimerState {
  projectId: string
  taskId: string
  taskCode: string
  taskTitle: string
  startedAt: string
}

export interface PlannerItem {
  projectId: string
  taskId: string
}

export interface PlannerDayState {
  items: PlannerItem[]
}

export interface PlannerSettingsState {
  dailyCapacityHours: number
}

export interface InboxState {
  lastSeenAt: string
  dismissed: string[]
}

export interface TaskDraft {
  projectId: string
  title: string
  notes: string
  status: TaskStatus
  priority: TaskPriority
  dueDate: string | null
  estimateMinutes?: number
  tags?: string[]
  assigneeEmail?: string | null
  reportingToEmail?: string | null
  department?: TaskDepartment
  taskType?: TaskType
  closingStatus?: TaskClosingStatus
  closingNote?: string
  deliverables?: TaskDeliverable[]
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
  organizationId?: string
  key?: string
}

/** Supports older flat exports / legacy `users/{uid}/projects` migration shapes. */
export type LegacyProject = Omit<
  Project,
  | 'key'
  | 'nextTaskNumber'
  | 'ownerUid'
  | 'ownerEmail'
  | 'team'
  | 'managers'
  | 'participants'
  | 'updatedAt'
> &
  Partial<
    Pick<
      Project,
      | 'key'
      | 'nextTaskNumber'
      | 'ownerUid'
      | 'ownerEmail'
      | 'team'
      | 'managers'
      | 'participants'
      | 'updatedAt'
    >
  >

export type LegacyProjectTask = Omit<
  ProjectTask,
  'code' | 'number' | 'tags' | 'assigneeEmail' | 'createdByEmail' | 'updatedAt'
> &
  Partial<
    Pick<
      ProjectTask,
      'code' | 'number' | 'tags' | 'assigneeEmail' | 'createdByEmail' | 'updatedAt'
    >
  >

export interface ProjectData {
  projects: LegacyProject[]
  tasks: LegacyProjectTask[]
}
