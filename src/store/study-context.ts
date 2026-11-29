import { createContext, useContext } from 'react'
import type {
  ActivityEvent,
  DashboardData,
  ItemStatus,
  LearningItem,
  LearningItemDraft,
  Milestone,
  MilestoneDraft,
  SkillDraft,
  StudyGoalDraft,
  UserProfile,
  UserSettings,
  WorkspaceCounts,
} from '../data/types'

export type LoadStatus = 'loading' | 'ready' | 'error'

export interface StudyContextValue {
  status: LoadStatus
  dashboard: DashboardData | null
  items: LearningItem[]
  milestones: Milestone[]
  activity: ActivityEvent[]
  counts: WorkspaceCounts
  reload: () => void
  toggleFocusTask: (taskId: string) => void
  /** Move an item between board columns (and to / from the archive). */
  moveItem: (itemId: string, status: ItemStatus) => void
  toggleBookmark: (itemId: string) => void
  archiveItem: (itemId: string) => void
  restoreItem: (itemId: string) => void
  /** Create a new item, or update an existing one when `itemId` is passed. */
  saveItem: (draft: LearningItemDraft, itemId?: string) => void
  toggleMilestone: (milestoneId: string) => void
  /** Create a skill, or update its name, level, goal and target date. */
  saveSkill: (draft: SkillDraft, skillId?: string) => void
  /** Removes the skill, its milestones and its place in any goal. */
  deleteSkill: (skillId: string) => void
  saveMilestone: (skillId: string, draft: MilestoneDraft, milestoneId?: string) => void
  deleteMilestone: (milestoneId: string) => void
  /** Removes an item for good (archive uses `archiveItem` instead). */
  deleteItem: (itemId: string) => void
  updateSettings: (settings: Partial<UserSettings>) => void
  updateProfile: (profile: Partial<UserProfile>) => void
  /** Create a role-level goal, or update the existing one. */
  saveGoal: (draft: StudyGoalDraft, goalId?: string) => void
  deleteGoal: (goalId: string) => void
}

export const StudyContext = createContext<StudyContextValue | null>(null)

export function useOptionalStudy() {
  return useContext(StudyContext)
}

export function useStudy() {
  const context = useContext(StudyContext)
  if (!context) throw new Error('useStudy must be used inside StudyStoreProvider')
  return context
}
