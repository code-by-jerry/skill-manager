import { LogOut, Settings } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../store/auth-context'
import { AppSwitcher } from './AppSwitcher'
import { ThemeToggle } from './ThemeToggle'
import { UserAvatar } from './UserAvatar'

export function MobileHeader() {
  const { user, isFullUser, signOut } = useAuth()
  const firstName = user?.displayName?.trim().split(/\s+/)[0] || user?.email || ''

  return (
    <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-line/80 bg-canvas/88 px-4 py-2.5 backdrop-blur-lg lg:hidden">
      <div className="flex min-w-0 items-center gap-2">
        <AppSwitcher align="left" />

        <Link
          to={isFullUser ? '/' : '/projects'}
          className="flex min-w-0 shrink-0 items-center gap-2"
          aria-label={isFullUser ? 'Daily Jam — Workspace Hub' : 'Daily Jam — projects'}
        >
          <span className="grid size-8 place-items-center rounded-[10px] bg-accent text-[12px] font-semibold tracking-[-0.02em] text-white dark:text-[#15132e]">
            DJ
          </span>
          <span className="truncate text-[14.5px] font-semibold tracking-[-0.02em]">
            Daily Jam
          </span>
        </Link>
      </div>

      <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
        <ThemeToggle />
        <Link
          to="/settings"
          aria-label="Settings"
          className="grid size-8 shrink-0 place-items-center rounded-xl border border-line bg-surface text-ink-soft transition-colors hover:text-ink"
        >
          <Settings className="size-4" strokeWidth={1.9} aria-hidden="true" />
        </Link>

        {user ? (
          <div className="flex min-w-0 items-center gap-1.5 rounded-xl border border-line bg-surface py-0.5 pl-1 pr-1">
            <UserAvatar
              name={user.displayName}
              email={user.email}
              photoURL={user.photoURL}
              size="sm"
            />
            {firstName ? (
              <span className="hidden max-w-[10ch] truncate text-[12px] font-medium text-ink-soft sm:inline">
                {firstName}
              </span>
            ) : null}
            <button
              type="button"
              onClick={() => void signOut()}
              aria-label="Sign out"
              title="Sign out"
              className="grid size-7 shrink-0 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-soft hover:text-ink"
            >
              <LogOut className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>
    </header>
  )
}
