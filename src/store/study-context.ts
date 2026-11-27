import { createContext, useContext } from 'react'
import type { DashboardData, WorkspaceCounts } from '../data/types'

export type LoadStatus = 'loading' | 'ready' | 'error'

export interface StudyContextValue {
  status: LoadStatus
  dashboard: DashboardData | null
  counts: WorkspaceCounts
  reload: () => void
  toggleFocusTask: (taskId: string) => void
}

export const StudyContext = createContext<StudyContextValue | null>(null)

export function useStudy() {
  const context = useContext(StudyContext)
  if (!context) throw new Error('useStudy must be used inside StudyStoreProvider')
  return context
}
