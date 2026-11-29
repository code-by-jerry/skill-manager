import { AlertTriangle } from 'lucide-react'
import { useEffect } from 'react'
import { cn } from '../../lib/cn'

export function ConfirmDialog({
  title,
  description,
  confirmLabel = 'Delete',
  confirmTone = 'danger',
  cancelLabel = 'Keep it',
  onConfirm,
  onCancel,
}: {
  title: string
  description: string
  confirmLabel?: string
  confirmTone?: 'danger' | 'accent'
  cancelLabel?: string
  onConfirm: () => void
  onCancel: () => void
}) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCancel()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onCancel])

  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [])

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-description"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Cancel"
        onClick={onCancel}
        className="animate-fade absolute inset-0 cursor-default bg-ink/20 backdrop-blur-[2px]"
      />

      <div className="animate-rise relative w-full max-w-[380px] rounded-card border border-line bg-surface p-5 shadow-lift">
        <span className="grid size-10 place-items-center rounded-2xl bg-danger-soft text-danger">
          <AlertTriangle className="size-5" strokeWidth={1.9} aria-hidden="true" />
        </span>
        <h2 id="confirm-dialog-title" className="mt-3 text-[16px] font-semibold tracking-[-0.02em]">
          {title}
        </h2>
        <p
          id="confirm-dialog-description"
          className="mt-1.5 text-[12.5px] leading-relaxed text-ink-soft"
        >
          {description}
        </p>

        <div className="mt-5 flex items-center gap-2">
          <button
            type="button"
            autoFocus
            onClick={onCancel}
            className="h-9 rounded-xl border border-line px-3.5 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={cn(
              'ml-auto h-9 rounded-xl px-4 text-[12.5px] font-semibold text-white transition-opacity duration-200 hover:opacity-90',
              confirmTone === 'danger'
                ? 'bg-danger'
                : 'bg-accent dark:text-[#15132e]',
            )}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
