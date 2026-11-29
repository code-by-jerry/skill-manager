import { useCallback, useEffect, useMemo, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { moneyApi } from '../data/money/repository'
import type { MoneyEntry } from '../data/money/types'
import { projectsApi } from '../data/projects/repository'
import type { Project, ProjectTask } from '../data/projects/types'
import { toISODate } from '../lib/date'
import { HomeContext, type HomeStatus } from './home-context'

/**
 * Home reads money and project data without owning it — both modules keep
 * their own providers and remain the only writers.
 */
export function HomeProvider() {
  const [entries, setEntries] = useState<MoneyEntry[]>([])
  const [projects, setProjects] = useState<Project[]>([])
  const [tasks, setTasks] = useState<ProjectTask[]>([])
  const [today, setToday] = useState('')
  const [status, setStatus] = useState<HomeStatus>('loading')

  const load = useCallback(async () => {
    try {
      const [moneyEntries, projectData] = await Promise.all([
        moneyApi.getEntries(),
        projectsApi.getData(),
      ])
      setEntries(moneyEntries)
      setProjects(projectData.projects)
      setTasks(projectData.tasks)
      setToday(toISODate(new Date()))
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

  const value = useMemo(
    () => ({ status, today, entries, projects, tasks, reload }),
    [status, today, entries, projects, tasks, reload],
  )

  return (
    <HomeContext.Provider value={value}>
      <Outlet />
    </HomeContext.Provider>
  )
}
