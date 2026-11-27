import { Settings } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ThemeToggle } from './ThemeToggle'

export function MobileHeader() {
  return (
    <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-line/80 bg-canvas/85 px-4 py-3 backdrop-blur-lg lg:hidden">
      <Link to="/" className="flex items-center gap-2" aria-label="Loop — dashboard">
        <span className="grid size-8 place-items-center rounded-[10px] bg-accent text-[13px] font-semibold text-white dark:text-[#15132e]">
          L
        </span>
        <span className="text-[14.5px] font-semibold tracking-[-0.02em]">Loop</span>
      </Link>

      <div className="flex items-center gap-2">
        <ThemeToggle />
        <Link
          to="/settings"
          aria-label="Settings"
          className="grid size-8 place-items-center rounded-xl border border-line bg-surface text-ink-soft transition-colors hover:text-ink"
        >
          <Settings className="size-4" strokeWidth={1.9} aria-hidden="true" />
        </Link>
      </div>
    </header>
  )
}
