import { ArrowLeft, Settings } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { cn } from '../../lib/cn'
import { activeModuleForPath, modules } from '../../lib/modules'
import { useAuth } from '../../store/auth-context'
import { AppSwitcher } from './AppSwitcher'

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
  const { isFullUser } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const activeModule = activeModuleForPath(pathname)
  const isSubRoute = !TOP_LEVEL_PATHS.has(pathname)
  const routeTitle = isSubRoute ? titleForPath(pathname) : null

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1)
      return
    }
    navigate(activeModule?.base ?? (isFullUser ? '/' : '/projects'))
  }

  return (
    <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-line/80 bg-canvas/88 px-4 py-2.5 backdrop-blur-lg lg:hidden">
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
            <p className="truncate text-[15px] font-semibold tracking-[-0.02em] text-ink">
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
            <span className="truncate text-[15px] font-semibold tracking-[-0.02em]">
              Daily Jam
            </span>
          </Link>
        )}
      </div>

      <Link
        to="/settings"
        aria-label="Settings"
        aria-current={pathname === '/settings' ? 'page' : undefined}
        className={cn(
          'grid size-9 shrink-0 place-items-center rounded-xl border transition-colors active:scale-95',
          pathname === '/settings'
            ? 'border-accent/40 bg-accent-soft text-accent-ink'
            : 'border-line bg-surface text-ink-soft hover:text-ink',
        )}
      >
        <Settings className="size-4" strokeWidth={1.9} aria-hidden="true" />
      </Link>
    </header>
  )
}
