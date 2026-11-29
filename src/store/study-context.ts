import { createContext, useContext } from 'react'
import type {
  ActivityEvent,
  DashboardData,
  ItemStatus,
  LearningItem,
  LearningItemDraft,
  Milestone,
  SkillDraft,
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
  addSkill: (draft: SkillDraft) => void
}

export const StudyContext = createContext<StudyContextValue | null>(null)

export function useStudy() {
  const context = useContext(StudyContext)
  if (!context) throw new Error('useStudy must be used inside StudyStoreProvider')
  return context
}
