import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { studyApi } from '../data/repository'
import type { DashboardData } from '../data/types'
import { StudyContext, type LoadStatus } from './study-context'

const emptyCounts = { learning: 0, bookmarks: 0, archived: 0 }

export function StudyStoreProvider({ children }: { children: ReactNode }) {
  const [dashboard, setDashboard] = useState<DashboardData | null>(null)
  const [status, setStatus] = useState<LoadStatus>('loading')

  const load = useCallback(async () => {
    try {
      const data = await studyApi.getDashboard()
      setDashboard(data)
      setStatus('ready')
    } catch {
      setStatus('error')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const reload = useCallback(() => {
    setStatus('loading')
    void load()
  }, [load])

  const toggleFocusTask = useCallback((taskId: string) => {
    setDashboard((current) => {
      if (!current) return current
      return {
        ...current,
        focus: current.focus.map((task) =>
          task.id === taskId ? { ...task, done: !task.done } : task,
        ),
      }
    })
  }, [])

  const value = useMemo(
    () => ({
      status,
      dashboard,
      counts: dashboard?.counts ?? emptyCounts,
      reload,
      toggleFocusTask,
    }),
    [status, dashboard, reload, toggleFocusTask],
  )

  return <StudyContext.Provider value={value}>{children}</StudyContext.Provider>
}
