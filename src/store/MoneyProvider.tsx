import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { MoneyComposer } from '../components/money/MoneyComposer'
import { defaultMoneyWindowStart, moneyApi } from '../data/money/repository'
import type { MoneyEntry } from '../data/money/types'
import { useAuth } from './auth-context'
import { useComposer } from './composer-context'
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

function sortEntries(list: MoneyEntry[]): MoneyEntry[] {
  return [...list].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
}

function mergeEntries(older: MoneyEntry[], recent: MoneyEntry[]): MoneyEntry[] {
  if (older.length === 0) return recent
  const byId = new Map<string, MoneyEntry>()
  older.forEach((entry) => byId.set(entry.id, entry))
  recent.forEach((entry) => byId.set(entry.id, entry))
  return sortEntries([...byId.values()])
}

export function MoneyProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const { notify } = useComposer()
  const [windowStart] = useState(() => defaultMoneyWindowStart())
  const [recentEntries, setRecentEntries] = useState<MoneyEntry[]>([])
  const [olderEntries, setOlderEntries] = useState<MoneyEntry[]>([])
  const [status, setStatus] = useState<MoneyStatus>('loading')
  const [retryKey, setRetryKey] = useState(0)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [hasOlderEntries, setHasOlderEntries] = useState(true)
  const [olderError, setOlderError] = useState<string | null>(null)
  const [composer, setComposer] = useState<MoneyComposerState>(closedState)

  const uid = user?.uid ?? null

  useEffect(() => {
    if (!uid) return

    const unsubscribe = moneyApi.subscribe(
      (loaded) => {
        setRecentEntries(loaded)
        setStatus('ready')
      },
      () => {
        setStatus('error')
      },
      windowStart,
    )

    return unsubscribe
  }, [uid, windowStart, retryKey])

  const entries = useMemo(
    () => mergeEntries(olderEntries, recentEntries),
    [olderEntries, recentEntries],
  )

  const reload = useCallback(() => {
    setStatus('loading')
    setRetryKey((current) => current + 1)
  }, [])

  const loadOlderEntries = useCallback(async () => {
    if (loadingOlder || !hasOlderEntries) return

    const beforeDate = olderEntries.length > 0 ? olderEntries[0].date : windowStart
    setLoadingOlder(true)
    setOlderError(null)

    try {
      const result = await moneyApi.loadOlder(beforeDate)
      setOlderEntries((current) => mergeEntries(result.entries, current))
      setHasOlderEntries(result.hasMore)
    } catch {
      setOlderError('Could not load older entries. Try again.')
      notify('Could not load older entries.', 'error')
    } finally {
      setLoadingOlder(false)
    }
  }, [loadingOlder, hasOlderEntries, olderEntries, windowStart, notify])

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

  const addEntry = useCallback<MoneyContextValue['addEntry']>(
    (draft) => {
      const entry: MoneyEntry = {
        id: `mny-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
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

      if (entry.date >= windowStart) {
        setRecentEntries((current) => sortEntries([...current, entry]))
      } else {
        setOlderEntries((current) => sortEntries([...current, entry]))
      }

      void moneyApi.add(entry).catch(() => {
        if (entry.date >= windowStart) {
          setRecentEntries((current) => current.filter((item) => item.id !== entry.id))
        } else {
          setOlderEntries((current) => current.filter((item) => item.id !== entry.id))
        }
        notify('Could not save entry. Changes reverted.', 'error')
      })
    },
    [windowStart, notify],
  )

  const updateEntry = useCallback<MoneyContextValue['updateEntry']>(
    (entryId, draft) => {
      const previous = entries.find((item) => item.id === entryId)
      if (!previous) return

      const updated: MoneyEntry = {
        ...previous,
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

      const wasRecent = recentEntries.some((item) => item.id === entryId)
      const isRecent = updated.date >= windowStart

      if (isRecent) {
        setRecentEntries((current) =>
          sortEntries(
            current.some((item) => item.id === entryId)
              ? current.map((item) => (item.id === entryId ? updated : item))
              : [...current, updated],
          ),
        )
        if (!wasRecent) {
          setOlderEntries((current) => current.filter((item) => item.id !== entryId))
        }
      } else {
        setOlderEntries((current) =>
          sortEntries(
            current.some((item) => item.id === entryId)
              ? current.map((item) => (item.id === entryId ? updated : item))
              : [...current, updated],
          ),
        )
        if (wasRecent) {
          setRecentEntries((current) => current.filter((item) => item.id !== entryId))
        }
      }

      void moneyApi.update(updated).catch(() => {
        if (wasRecent) {
          setRecentEntries((current) =>
            sortEntries(
              current.some((item) => item.id === entryId)
                ? current.map((item) => (item.id === entryId ? previous : item))
                : [...current, previous],
            ),
          )
          setOlderEntries((current) => current.filter((item) => item.id !== entryId))
        } else {
          setOlderEntries((current) =>
            sortEntries(
              current.some((item) => item.id === entryId)
                ? current.map((item) => (item.id === entryId ? previous : item))
                : [...current, previous],
            ),
          )
          setRecentEntries((current) => current.filter((item) => item.id !== entryId))
        }
        notify('Could not update entry. Changes reverted.', 'error')
      })
    },
    [entries, recentEntries, windowStart, notify],
  )

  const deleteEntry = useCallback(
    (entryId: string) => {
      const previous = entries.find((item) => item.id === entryId)
      if (!previous) return
      const wasRecent = recentEntries.some((item) => item.id === entryId)

      setRecentEntries((current) => current.filter((entry) => entry.id !== entryId))
      setOlderEntries((current) => current.filter((entry) => entry.id !== entryId))

      void moneyApi.remove(entryId).catch(() => {
        if (wasRecent) {
          setRecentEntries((current) =>
            current.some((item) => item.id === entryId) ? current : sortEntries([...current, previous]),
          )
        } else {
          setOlderEntries((current) =>
            current.some((item) => item.id === entryId) ? current : sortEntries([...current, previous]),
          )
        }
        notify('Could not delete entry. Changes reverted.', 'error')
      })
    },
    [entries, recentEntries, notify],
  )

  // `N` adds an entry anywhere inside the Money module.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!pathname.startsWith('/money')) return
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
  }, [openComposer, pathname])

  const value = useMemo(
    () => ({
      status,
      entries,
      loadingOlder,
      hasOlderEntries,
      olderError,
      loadOlderEntries,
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
      loadingOlder,
      hasOlderEntries,
      olderError,
      loadOlderEntries,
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
      {children}
      <MoneyComposer />
    </MoneyContext.Provider>
  )
}
