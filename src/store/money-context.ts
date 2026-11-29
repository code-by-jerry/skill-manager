import { createContext, useContext } from 'react'
import type { MoneyDirection, MoneyEntry, MoneyEntryDraft, MoneyKind } from '../data/money/types'

export type MoneyStatus = 'loading' | 'ready' | 'error'

export interface MoneyComposerOptions {
  entryId?: string
  date?: string
  direction?: MoneyDirection
  kind?: MoneyKind
}

export interface MoneyComposerState {
  open: boolean
  entryId: string | null
  date: string | null
  direction: MoneyDirection | null
  kind: MoneyKind | null
}

export interface MoneyContextValue {
  status: MoneyStatus
  entries: MoneyEntry[]
  loadingOlder: boolean
  hasOlderEntries: boolean
  olderError: string | null
  loadOlderEntries: () => Promise<void>
  reload: () => void
  addEntry: (draft: MoneyEntryDraft) => void
  updateEntry: (entryId: string, draft: MoneyEntryDraft) => void
  deleteEntry: (entryId: string) => void
  composer: MoneyComposerState
  openComposer: (options?: MoneyComposerOptions) => void
  closeComposer: () => void
}

export const MoneyContext = createContext<MoneyContextValue | null>(null)

export function useMoney() {
  const context = useContext(MoneyContext)
  if (!context) throw new Error('useMoney must be used inside MoneyProvider')
  return context
}
