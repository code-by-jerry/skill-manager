import { createContext, useContext } from 'react'

export interface ClockContextValue {
  /** Local date string 'YYYY-MM-DD' that refreshes at midnight and on tab focus. */
  today: string
  /** Local midnight Date corresponding to `today`. */
  todayDate: Date
}

export const ClockContext = createContext<ClockContextValue | null>(null)

export function useClock(): ClockContextValue {
  const context = useContext(ClockContext)
  if (!context) throw new Error('useClock must be used inside ClockProvider')
  return context
}
