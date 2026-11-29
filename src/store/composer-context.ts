import { createContext, useContext } from 'react'
import type { ItemStatus } from '../data/types'

export type NoticeTone = 'default' | 'error'

export interface ComposerContextValue {
  isOpen: boolean
  editingId: string | null
  defaultStatus: ItemStatus
  openComposer: (options?: { itemId?: string; status?: ItemStatus }) => void
  closeComposer: () => void
  notify: (message: string, tone?: NoticeTone) => void
}

export const ComposerContext = createContext<ComposerContextValue | null>(null)

export function useComposer() {
  const context = useContext(ComposerContext)
  if (!context) throw new Error('useComposer must be used inside ComposerProvider')
  return context
}
