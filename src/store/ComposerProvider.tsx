import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Check } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import type { ItemStatus } from '../data/types'
import { ItemComposer } from '../components/learning/ItemComposer'
import { ComposerContext } from './composer-context'

interface ComposerState {
  open: boolean
  itemId: string | null
  status: ItemStatus
}

const closed: ComposerState = { open: false, itemId: null, status: 'up-next' }

export function ComposerProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const [state, setState] = useState<ComposerState>(closed)
  const [notice, setNotice] = useState<string | null>(null)
  const noticeTimer = useRef<number | null>(null)

  const openComposer = useCallback((options?: { itemId?: string; status?: ItemStatus }) => {
    setState({
      open: true,
      itemId: options?.itemId ?? null,
      status: options?.status ?? 'up-next',
    })
  }, [])

  const closeComposer = useCallback(() => {
    setState((current) => ({ ...current, open: false }))
  }, [])

  const notify = useCallback((message: string) => {
    setNotice(message)
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current)
    noticeTimer.current = window.setTimeout(() => setNotice(null), 2800)
  }, [])

  useEffect(
    () => () => {
      if (noticeTimer.current) window.clearTimeout(noticeTimer.current)
    },
    [],
  )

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
        openComposer,
        closeComposer,
        notify,
      }}
    >
      {children}
      <ItemComposer />

      {notice ? (
        <div
          role="status"
          className="animate-rise fixed bottom-20 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-[12px] font-medium text-canvas shadow-lift lg:bottom-6"
        >
          <Check className="size-3.5" strokeWidth={2.6} aria-hidden="true" />
          {notice}
        </div>
      ) : null}
    </ComposerContext.Provider>
  )
}
