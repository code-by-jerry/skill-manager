import { useCallback, useMemo, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { toISODate } from '../lib/date'
import { HomeContext, type HomeStatus } from './home-context'
import { useMoney } from './money-context'
import { useProjects } from './projects-context'

/**
 * Home reads from MoneyProvider and ProjectsProvider so each Firestore
 * collection keeps a single shared listener across the app.
 */
export function HomeProvider() {
  const { status: moneyStatus, entries, loans, recurring, reload: reloadMoney } = useMoney()
  const { status: projectsStatus, projects, tasks, reload: reloadProjects } = useProjects()
  const [today] = useState(() => toISODate(new Date()))

  const status: HomeStatus =
    moneyStatus === 'error' || projectsStatus === 'error'
      ? 'error'
      : moneyStatus === 'loading' || projectsStatus === 'loading'
        ? 'loading'
        : 'ready'

  const reload = useCallback(() => {
    if (moneyStatus === 'error') reloadMoney()
    if (projectsStatus === 'error') reloadProjects()
  }, [moneyStatus, projectsStatus, reloadMoney, reloadProjects])

  const value = useMemo(
    () => ({ status, today, entries, loans, recurring, projects, tasks, reload }),
    [status, today, entries, loans, recurring, projects, tasks, reload],
  )

  return (
    <HomeContext.Provider value={value}>
      <Outlet />
    </HomeContext.Provider>
  )
}
