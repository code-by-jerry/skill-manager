import { X } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { useDialogFocus } from '../../lib/useDialogFocus'
import { ModalPortal } from './modal-portal'

function BottomSheetPanel({
  onClose,
  title,
  subtitle,
  children,
  footer,
  className,
}: {
  onClose: () => void
  title: string
  subtitle?: string
  children: ReactNode
  footer?: ReactNode
  className?: string
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  useDialogFocus(panelRef, true, onClose)

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bottom-sheet-title"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close"
        onClick={onClose}
        className="animate-fade absolute inset-0 cursor-default bg-ink/25 backdrop-blur-[2px]"
      />

      <div
        ref={panelRef}
        tabIndex={-1}
        className={cn(
          'animate-sheet-up relative flex max-h-[88dvh] w-full flex-col rounded-t-[22px] border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] shadow-lift sm:max-w-md sm:rounded-2xl sm:border sm:pb-0',
          className,
        )}
      >
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-line-strong sm:hidden"
        />

        <header className="flex items-start justify-between gap-3 border-b border-line/70 px-5 py-3.5">
          <div className="min-w-0">
            {subtitle ? (
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">
                {subtitle}
              </p>
            ) : null}
            <h2
              id="bottom-sheet-title"
              className="mt-0.5 truncate text-[16px] font-semibold tracking-[-0.02em] text-ink"
            >
              {title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-9 shrink-0 place-items-center rounded-xl text-muted transition-colors hover:bg-soft hover:text-ink active:scale-95"
          >
            <X className="size-4" strokeWidth={2} aria-hidden="true" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">{children}</div>

        {footer ? <footer className="border-t border-line/70 px-5 py-3">{footer}</footer> : null}
      </div>
    </div>
    </ModalPortal>
  )
}

export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  className,
}: {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  children: ReactNode
  footer?: ReactNode
  className?: string
}) {
  if (!open) return null

  return (
    <BottomSheetPanel
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      footer={footer}
      className={className}
    >
      {children}
    </BottomSheetPanel>
  )
}
