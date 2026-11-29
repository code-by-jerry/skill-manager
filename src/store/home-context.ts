import { createContext, useContext } from 'react'
import type { Loan, MoneyEntry, RecurringEntry } from '../data/money/types'
import type { Project, ProjectTask } from '../data/projects/types'

export type HomeStatus = 'loading' | 'ready' | 'error'

export interface HomeContextValue {
  status: HomeStatus
  /** 'YYYY-MM-DD' for the day the data was loaded. */
  today: string
  entries: MoneyEntry[]
  loans: Loan[]
  recurring: RecurringEntry[]
  projects: Project[]
  tasks: ProjectTask[]
  reload: () => void
}

export const HomeContext = createContext<HomeContextValue | null>(null)

export function useHome() {
  const context = useContext(HomeContext)
  if (!context) throw new Error('useHome must be used inside HomeProvider')
  return context
}
