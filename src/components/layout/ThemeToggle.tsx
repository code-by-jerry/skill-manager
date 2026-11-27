import { Moon, Sun } from 'lucide-react'
import { cn } from '../../lib/cn'
import { useTheme } from '../../store/theme-context'

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggleTheme } = useTheme()
  const isDark = theme === 'dark'

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={toggleTheme}
      className={cn(
        'relative inline-flex h-8 w-[58px] shrink-0 items-center rounded-full border border-line bg-soft px-1 transition-colors duration-200 hover:border-line-strong',
        className,
      )}
    >
      <Sun
        className={cn(
          'absolute left-[9px] size-3.5 transition-opacity duration-200',
          isDark ? 'text-muted/70 opacity-100' : 'opacity-0',
        )}
        aria-hidden="true"
      />
      <Moon
        className={cn(
          'absolute right-[9px] size-3.5 transition-opacity duration-200',
          isDark ? 'opacity-0' : 'text-muted/70 opacity-100',
        )}
        aria-hidden="true"
      />
      <span
        className={cn(
          'relative z-10 grid size-6 place-items-center rounded-full bg-surface text-ink shadow-card transition-transform duration-300 ease-out',
          isDark ? 'translate-x-[26px]' : 'translate-x-0',
        )}
      >
        {isDark ? (
          <Moon className="size-3.5" aria-hidden="true" />
        ) : (
          <Sun className="size-3.5" aria-hidden="true" />
        )}
      </span>
    </button>
  )
}
