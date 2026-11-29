import { createContext, useContext } from 'react'
import type { ItemStatus } from '../data/types'

export type NoticeTone = 'default' | 'error'

export interface ComposerOpenOptions {
  itemId?: string
  status?: ItemStatus
  title?: string
  sourceUrl?: string
}

export interface ComposerContextValue {
  isOpen: boolean
  editingId: string | null
  defaultStatus: ItemStatus
  prefillTitle: string | null
  prefillSourceUrl: string | null
  openComposer: (options?: ComposerOpenOptions) => void
  closeComposer: () => void
  notify: (message: string, tone?: NoticeTone) => void
}

export const ComposerContext = createContext<ComposerContextValue | null>(null)

export function useComposer() {
  const context = useContext(ComposerContext)
  if (!context) throw new Error('useComposer must be used inside ComposerProvider')
  return context
}
