import { createContext, useContext } from 'react'
import type { MoneyEntry } from '../data/money/types'
import type {
  InboxState,
  Organization,
  OrganizationDraft,
  OrganizationMember,
  Project,
  ProjectDraft,
  ProjectTask,
  RunningTimerState,
  TaskClosingStatus,
  TaskDeliverable,
  TaskDraft,
  TaskStatus,
  TeamMember,
} from '../data/projects/types'
import type { InboxItem } from '../lib/projects/reports-utils'

export type ProjectsStatus = 'loading' | 'ready' | 'error'

export interface KnownDirectoryUser {
  email: string
  name?: string
  roleLabel: string
  defaultCapacityHours: number
  orgIds: string[]
}

export interface TaskComposerState {
  open: boolean
  taskId: string | null
  projectId: string | null
  status: TaskStatus
  assigneeEmail: string | null
  milestoneId: string | null
  title: string | null
}

export interface ProjectsContextValue {
  status: ProjectsStatus
  projects: Project[]
  organizations: Organization[]
  selectedOrgId: string
  setSelectedOrgId: (orgId: string) => void
  meMode: boolean
  setMeMode: (enabled: boolean) => void
  knownUsers: KnownDirectoryUser[]
  tasks: ProjectTask[]
  /** Read-only money entries, so projects can show linked spend. */
  entries: MoneyEntry[]
  runningTimer: RunningTimerState | null
  timerBusy: boolean
  inboxItems: InboxItem[]
  inboxUnreadCount: number
  inboxState: InboxState
  composer: TaskComposerState
  reload: () => void
  saveTask: (draft: TaskDraft, taskId?: string) => Promise<boolean>
  moveTask: (
    taskId: string,
    status: TaskStatus,
    closing?: {
      closingStatus: TaskClosingStatus
      closingNote: string
      deliverables?: TaskDeliverable[]
    },
  ) => void
  deleteTask: (taskId: string) => void
  toggleSubtask: (taskId: string, subtaskId: string) => void
  addProject: (draft: ProjectDraft) => void
  updateProject: (projectId: string, draft: ProjectDraft) => void
  updateProjectTeam: (projectId: string, team: TeamMember[]) => Promise<boolean>
  addOrganization: (draft: OrganizationDraft) => Promise<Organization | null>
  updateOrganization: (orgId: string, draft: OrganizationDraft) => Promise<boolean>
  updateOrganizationMembers: (orgId: string, members: OrganizationMember[]) => Promise<boolean>
  updateOrganizationAdmins: (orgId: string, adminEmails: string[]) => Promise<boolean>
  deleteOrganization: (orgId: string) => Promise<boolean>
  archiveProject: (projectId: string) => void
  restoreProject: (projectId: string) => void
  deleteProject: (projectId: string) => void
  startTaskTimer: (task: ProjectTask) => Promise<void>
  stopActiveTimer: () => Promise<void>
  discardActiveTimer: () => Promise<void>
  dismissInboxItem: (itemId: string) => void
  markAllInboxRead: () => void
  openComposer: (options?: {
    taskId?: string
    projectId?: string
    status?: TaskStatus
    assigneeEmail?: string | null
    /** Prefills for "create task from milestone". */
    milestoneId?: string
    title?: string
  }) => void
  closeComposer: () => void
}

export const ProjectsContext = createContext<ProjectsContextValue | null>(null)

export function useProjects() {
  const context = useContext(ProjectsContext)
  if (!context) throw new Error('useProjects must be used inside ProjectsProvider')
  return context
}
