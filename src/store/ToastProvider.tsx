import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AlertCircle, Check } from 'lucide-react'
import { cn } from '../lib/cn'
import { ToastContext, type ToastTone } from './toast-context'

export function ToastProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<{ message: string; tone: ToastTone } | null>(null)
  const timerRef = useRef<number | null>(null)

  const notify = useCallback((message: string, tone: ToastTone = 'default') => {
    setNotice({ message, tone })
    if (timerRef.current) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => setNotice(null), 2800)
  }, [])

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current)
    },
    [],
  )

  const value = useMemo(() => ({ notify }), [notify])

  return (
    <ToastContext.Provider value={value}>
      {children}

      {notice ? (
        <div
          role={notice.tone === 'error' ? 'alert' : 'status'}
          className={cn(
            'animate-rise fixed bottom-20 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2.5 text-[12px] font-medium shadow-lift lg:bottom-6',
            notice.tone === 'error' ? 'bg-danger text-white' : 'bg-ink text-canvas',
          )}
        >
          {notice.tone === 'error' ? (
            <AlertCircle className="size-3.5 shrink-0" strokeWidth={2.4} aria-hidden="true" />
          ) : (
            <Check className="size-3.5 shrink-0" strokeWidth={2.6} aria-hidden="true" />
          )}
          {notice.message}
        </div>
      ) : null}
    </ToastContext.Provider>
  )
}
