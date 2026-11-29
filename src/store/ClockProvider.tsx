import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { parseISODate, toISODate } from '../lib/date'
import { ClockContext } from './clock-context'

function msUntilNextMidnight(from: Date): number {
  const nextMidnight = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 1, 0, 0, 1)
  return Math.max(1000, nextMidnight.getTime() - from.getTime())
}

export function ClockProvider({ children }: { children: ReactNode }) {
  const [today, setToday] = useState(() => toISODate(new Date()))

  useEffect(() => {
    const syncToday = () => {
      const latest = toISODate(new Date())
      setToday((current) => (current === latest ? current : latest))
    }

    const timeoutId = window.setTimeout(syncToday, msUntilNextMidnight(new Date()))

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncToday()
      }
    }

    window.addEventListener('focus', syncToday)
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      window.clearTimeout(timeoutId)
      window.removeEventListener('focus', syncToday)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [today])

  const value = useMemo(
    () => ({
      today,
      todayDate: parseISODate(today),
    }),
    [today],
  )

  return <ClockContext.Provider value={value}>{children}</ClockContext.Provider>
}
