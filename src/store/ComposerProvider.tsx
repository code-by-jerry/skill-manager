import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import type { ItemStatus } from '../data/types'
import { ItemComposer } from '../components/learning/ItemComposer'
import { ComposerContext, type ComposerOpenOptions } from './composer-context'
import { useToast } from './toast-context'

interface ComposerState {
  open: boolean
  itemId: string | null
  status: ItemStatus
  title: string | null
  sourceUrl: string | null
}

const closed: ComposerState = {
  open: false,
  itemId: null,
  status: 'up-next',
  title: null,
  sourceUrl: null,
}

export function ComposerProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const { notify } = useToast()
  const [state, setState] = useState<ComposerState>(closed)

  const openComposer = useCallback((options?: ComposerOpenOptions) => {
    setState({
      open: true,
      itemId: options?.itemId ?? null,
      status: options?.status ?? 'up-next',
      title: options?.title ?? null,
      sourceUrl: options?.sourceUrl ?? null,
    })
  }, [])

  const closeComposer = useCallback(() => {
    setState((current) => ({ ...current, open: false, title: null, sourceUrl: null }))
  }, [])

  // `N` opens this composer across the Study module; other modules own their own.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (pathname.startsWith('/money') || pathname.startsWith('/projects')) return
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

  return (
    <ComposerContext.Provider
      value={{
        isOpen: state.open,
        editingId: state.itemId,
        defaultStatus: state.status,
        prefillTitle: state.title,
        prefillSourceUrl: state.sourceUrl,
        openComposer,
        closeComposer,
        notify,
      }}
    >
      {children}
      <ItemComposer />
    </ComposerContext.Provider>
  )
}
