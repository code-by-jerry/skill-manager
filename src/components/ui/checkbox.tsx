import { Check } from 'lucide-react'
import { cn } from '../../lib/cn'

export function Checkbox({
  checked,
  onChange,
  label,
  className,
}: {
  checked: boolean
  onChange: () => void
  label: string
  className?: string
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={cn(
        'grid size-[22px] shrink-0 place-items-center rounded-[7px] border transition-all duration-200 ease-out',
        checked
          ? 'border-accent bg-accent text-white shadow-[0_2px_8px_-4px_var(--accent)] dark:text-[#15132e]'
          : 'border-line-strong bg-surface text-transparent hover:border-accent/60 hover:bg-accent-soft/50',
        className,
      )}
    >
      <Check
        className={cn(
          'size-3.5 transition-all duration-200',
          checked ? 'scale-100 opacity-100' : 'scale-50 opacity-0',
        )}
        strokeWidth={3.2}
        aria-hidden="true"
      />
    </button>
  )
}
