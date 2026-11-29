import { useCallback, useEffect, useMemo, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { MoneyComposer } from '../components/money/MoneyComposer'
import { moneyApi } from '../data/money/repository'
import { projectsApi } from '../data/projects/repository'
import type { Project } from '../data/projects/types'
import type {
  MoneyComposerOptions,
  MoneyComposerState,
  MoneyContextValue,
  MoneyStatus,
} from './money-context'
import { MoneyContext } from './money-context'

const closedState: MoneyComposerState = {
  open: false,
  entryId: null,
  date: null,
  direction: null,
  kind: null,
}

export function MoneyProvider() {
  const [entries, setEntries] = useState<MoneyContextValue['entries']>([])
  const [projects, setProjects] = useState<Project[]>([])
  const [status, setStatus] = useState<MoneyStatus>('loading')
  const [composer, setComposer] = useState<MoneyComposerState>(closedState)

  const load = useCallback(async () => {
    try {
      const [loaded, projectData] = await Promise.all([
        moneyApi.getEntries(),
        projectsApi.getData(),
      ])
      setEntries(loaded)
      setProjects(projectData.projects)
      setStatus('ready')
    } catch {
      setStatus('error')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  // Every edit is written straight back to the browser store.
  useEffect(() => {
    if (status !== 'ready') return
    void moneyApi.saveEntries(entries)
  }, [entries, status])

  const reload = useCallback(() => {
    setStatus('loading')
    void load()
  }, [load])

  const openComposer = useCallback((options?: MoneyComposerOptions) => {
    setComposer({
      open: true,
      entryId: options?.entryId ?? null,
      date: options?.date ?? null,
      direction: options?.direction ?? null,
      kind: options?.kind ?? null,
    })
  }, [])

  const closeComposer = useCallback(() => {
    setComposer((current) => ({ ...current, open: false }))
  }, [])

  const addEntry = useCallback<MoneyContextValue['addEntry']>((draft) => {
    const entry = {
      id: `mny-${Date.now().toString(36)}`,
      date: draft.date,
      direction: draft.direction,
      kind: draft.kind,
      category: draft.kind === 'expense' ? draft.category : undefined,
      method: draft.method,
      amount: Math.max(1, Math.round(draft.amount)),
      note: draft.note.trim() || undefined,
      person: draft.person.trim() || undefined,
      projectId: draft.projectId || undefined,
      createdAt: new Date().toISOString(),
    }

    setEntries((current) =>
      [...current, entry].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)),
    )
  }, [])

  const updateEntry = useCallback<MoneyContextValue['updateEntry']>((entryId, draft) => {
    setEntries((current) =>
      current
        .map((entry) =>
          entry.id === entryId
            ? {
                ...entry,
                date: draft.date,
                direction: draft.direction,
                kind: draft.kind,
                category: draft.kind === 'expense' ? draft.category : undefined,
                method: draft.method,
                amount: Math.max(1, Math.round(draft.amount)),
                note: draft.note.trim() || undefined,
                person: draft.person.trim() || undefined,
                projectId: draft.projectId || undefined,
              }
            : entry,
        )
        .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)),
    )
  }, [])

  const deleteEntry = useCallback((entryId: string) => {
    setEntries((current) => current.filter((entry) => entry.id !== entryId))
  }, [])

  // `N` adds an entry anywhere inside the Money module.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'n') return
      if (event.metaKey || event.ctrlKey || event.altKey) return

      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.isContentEditable ||
          target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return
      }

      event.preventDefault()
      openComposer()
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [openComposer])

  const value = useMemo(
    () => ({
      status,
      entries,
      projects,
      reload,
      addEntry,
      updateEntry,
      deleteEntry,
      composer,
      openComposer,
      closeComposer,
    }),
    [
      status,
      entries,
      projects,
      reload,
      addEntry,
      updateEntry,
      deleteEntry,
      composer,
      openComposer,
      closeComposer,
    ],
  )

  return (
    <MoneyContext.Provider value={value}>
      <Outlet />
      <MoneyComposer />
    </MoneyContext.Provider>
  )
}
