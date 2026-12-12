import { ArrowLeft, LogOut, Settings, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { aiEnabled } from '../../lib/ai/client'
import { activeModuleForPath, modules } from '../../lib/modules'
import { useAuth } from '../../store/auth-context'
import { JamAiSheet } from '../ai/JamAiSheet'
import { AppSwitcher } from './AppSwitcher'
import { ThemeToggle } from './ThemeToggle'
import { UserAvatar } from './UserAvatar'

const TOP_LEVEL_PATHS = new Set(['/', '/projects', '/money', '/study'])

function titleForPath(pathname: string): string | null {
  if (pathname === '/settings') return 'Settings'
  if (pathname === '/share') return 'Save link'
  if (pathname.startsWith('/skills/')) return 'Skill'

  for (const mod of modules) {
    for (const item of mod.items) {
      if (item.to === pathname) return item.label
    }
  }
  return null
}

export function MobileHeader() {
  const { user, isFullUser, signOut } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [jamOpen, setJamOpen] = useState(false)
  const activeModule = activeModuleForPath(pathname)
  const isSubRoute = !TOP_LEVEL_PATHS.has(pathname)
  const routeTitle = isSubRoute ? titleForPath(pathname) : null
  const firstName = user?.displayName?.trim().split(/\s+/)[0] || user?.email || ''

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1)
      return
    }
    navigate(activeModule?.base ?? (isFullUser ? '/' : '/projects'))
  }

  return (
    <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-line/80 bg-canvas/88 px-4 py-2.5 backdrop-blur-lg lg:hidden">
      <div className="flex min-w-0 items-center gap-2">
        {isSubRoute ? (
          <button
            type="button"
            onClick={handleBack}
            aria-label="Go back"
            className="grid size-9 shrink-0 place-items-center rounded-xl border border-line bg-surface text-ink-soft transition-colors hover:bg-soft hover:text-ink active:scale-95"
          >
            <ArrowLeft className="size-4" strokeWidth={2} aria-hidden="true" />
          </button>
        ) : null}

        <AppSwitcher align="left" />

        {isSubRoute && routeTitle ? (
          <div className="min-w-0 leading-tight">
            {activeModule ? (
              <p className="truncate text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                {activeModule.label}
              </p>
            ) : null}
            <p className="truncate text-[14.5px] font-semibold tracking-[-0.02em] text-ink">
              {routeTitle}
            </p>
          </div>
        ) : (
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
        )}
      </div>

      <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
        {aiEnabled && isFullUser ? (
          <button
            type="button"
            onClick={() => setJamOpen(true)}
            aria-label="Open JamAI"
            className="grid size-8 shrink-0 place-items-center rounded-xl border border-line bg-surface text-accent transition-colors hover:bg-accent-soft active:scale-95"
          >
            <Sparkles className="size-4" strokeWidth={2} aria-hidden="true" />
          </button>
        ) : null}
        <ThemeToggle />
        <Link
          to="/settings"
          aria-label="Settings"
          className="grid size-8 shrink-0 place-items-center rounded-xl border border-line bg-surface text-ink-soft transition-colors hover:text-ink active:scale-95"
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
              className="grid size-7 shrink-0 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-soft hover:text-ink active:scale-95"
            >
              <LogOut className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>
      <JamAiSheet open={jamOpen} onClose={() => setJamOpen(false)} />
    </header>
  )
}
