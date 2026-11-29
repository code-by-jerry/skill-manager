import { Check, MoreHorizontal } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '../../lib/cn'

export interface MenuAction {
  label: string
  icon?: LucideIcon
  onSelect: () => void
  tone?: 'default' | 'danger'
  checked?: boolean
}

export function ActionMenu({
  label,
  actions,
  align = 'right',
  triggerClassName,
}: {
  label: string
  actions: MenuAction[]
  align?: 'left' | 'right'
  triggerClassName?: string
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return

    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className={cn(
          'grid size-7 place-items-center rounded-lg text-muted transition-colors duration-200 hover:bg-soft hover:text-ink',
          open && 'bg-soft text-ink',
          triggerClassName,
        )}
      >
        <MoreHorizontal className="size-4" strokeWidth={2} aria-hidden="true" />
      </button>

      {open ? (
        <div
          role="menu"
          aria-label={label}
          className={cn(
            'animate-fade absolute z-40 mt-1 w-48 rounded-xl border border-line bg-surface p-1 shadow-lift',
            align === 'right' ? 'right-0' : 'left-0',
          )}
        >
          {actions.map((action) => {
            const Icon = action.icon

            return (
              <button
                key={action.label}
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false)
                  action.onSelect()
                }}
                className={cn(
                  'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12.5px] font-medium transition-colors duration-150',
                  action.tone === 'danger'
                    ? 'text-danger hover:bg-danger-soft'
                    : 'text-ink-soft hover:bg-soft hover:text-ink',
                )}
              >
                {Icon ? <Icon className="size-3.5 shrink-0" strokeWidth={1.9} aria-hidden="true" /> : null}
                <span className="flex-1">{action.label}</span>
                {action.checked ? (
                  <Check className="size-3.5 text-accent" strokeWidth={2.4} aria-hidden="true" />
                ) : null}
              </button>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}
