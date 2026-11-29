import { RefreshCw, X } from 'lucide-react'
import { useRegisterSW } from 'virtual:pwa-register/react'

export function PwaUpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  if (!needRefresh) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-rise fixed bottom-20 left-1/2 z-[65] flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-[12.5px] text-ink shadow-lift lg:bottom-6"
    >
      <span className="min-w-0 flex-1 font-medium">New version available</span>
      <button
        type="button"
        onClick={() => void updateServiceWorker(true)}
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl bg-accent px-3 text-[12px] font-semibold text-white transition-colors hover:bg-accent-hover dark:text-[#15132e]"
      >
        <RefreshCw className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
        Reload
      </button>
      <button
        type="button"
        onClick={() => setNeedRefresh(false)}
        aria-label="Dismiss update"
        className="grid size-7 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-soft hover:text-ink"
      >
        <X className="size-3.5" strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  )
}
