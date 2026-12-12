import { Home, LogOut, Settings, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { aiEnabled } from '../../lib/ai/client'
import { cn } from '../../lib/cn'
import { activeModuleForPath, moduleById, modules } from '../../lib/modules'
import { isProjectManager } from '../../lib/projects/shared'
import { useAuth } from '../../store/auth-context'
import { useProjects } from '../../store/projects-context'
import { useOptionalStudy } from '../../store/study-context'
import { JamAiSheet } from '../ai/JamAiSheet'
import { Skeleton } from '../ui/skeleton'
import { AppSwitcher } from './AppSwitcher'
import { ThemeToggle } from './ThemeToggle'
import { UserAvatar } from './UserAvatar'

const navLinkClass = (isActive: boolean) =>
  cn(
    'group flex items-center gap-3 rounded-xl border px-3 py-2.5 text-[13.5px] font-medium transition-all duration-200',
    isActive
      ? 'border-line bg-surface text-ink shadow-card'
      : 'border-transparent text-ink-soft hover:bg-surface/70 hover:text-ink',
  )

export function Sidebar() {
  const study = useOptionalStudy()
  const { projects, inboxUnreadCount } = useProjects()
  const { user, isFullUser, signOut } = useAuth()
  const [jamOpen, setJamOpen] = useState(false)
  const { pathname } = useLocation()
  const activeModule = isFullUser ? activeModuleForPath(pathname) : moduleById('projects')
  const profile = study?.dashboard?.profile
  const isManagerAnywhere = projects.some((p) => isProjectManager(p, user?.email, user?.uid))
  const unread = {
    learning: study?.counts.learning ?? 0,
    bookmarks: study?.counts.bookmarks ?? 0,
    archived: study?.counts.archived ?? 0,
    inbox: inboxUnreadCount,
  }
  const displayName = user?.displayName || profile?.name || user?.email || 'Account'
  const secondaryLine = user?.email || profile?.role || ''

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col border-r border-line bg-canvas lg:flex">
      <div className="px-5 pb-4 pt-6">
        <div className="flex items-center justify-between gap-2">
          <Link
            to={isFullUser ? '/' : '/projects'}
            className="inline-flex min-w-0 items-center gap-2.5 rounded-xl transition-opacity hover:opacity-90"
            aria-label={isFullUser ? 'Daily Jam — Workspace Hub' : 'Daily Jam — projects'}
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-[11px] bg-accent text-[13px] font-semibold tracking-[-0.02em] text-white shadow-card dark:text-[#15132e]">
              DJ
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[15px] font-semibold tracking-[-0.02em]">
                Daily Jam
              </span>
              <span className="block truncate text-[11px] text-muted">
                {activeModule ? activeModule.tagline : 'Workspace Hub'}
              </span>
            </span>
          </Link>

          <AppSwitcher align="left" />
        </div>

        {isFullUser ? (
          <div className="mt-5">
            <Link
              to="/"
              aria-current={pathname === '/' ? 'page' : undefined}
              className={navLinkClass(pathname === '/')}
            >
              <Home
                className={cn(
                  'size-[17px] transition-colors duration-200',
                  pathname === '/' ? 'text-accent' : 'text-muted',
                )}
                strokeWidth={1.9}
                aria-hidden="true"
              />
              <span>Workspace Hub</span>
            </Link>
          </div>
        ) : null}
      </div>

      <div className="flex-1 overflow-y-auto px-3">
        {activeModule ? (
          <>
            <p className="px-3 pb-2 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted/80">
              {activeModule.label}
            </p>
            <nav className="space-y-0.5" aria-label={`${activeModule.label} navigation`}>
              {activeModule.items
                .filter((item) => !item.managerOnly || isManagerAnywhere)
                .map((item) => {
                  const count = item.countKey ? unread[item.countKey] : 0

                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      className={({ isActive }) => navLinkClass(isActive)}
                    >
                      {({ isActive }) => (
                        <>
                          <item.icon
                            className={cn(
                              'size-[17px] transition-colors duration-200',
                              isActive ? 'text-accent' : 'text-muted group-hover:text-ink-soft',
                            )}
                            strokeWidth={1.9}
                            aria-hidden="true"
                          />
                          <span className="flex-1">{item.label}</span>
                          {count > 0 ? (
                            <span
                              className={cn(
                                'text-[11px] tabular-nums transition-colors',
                                isActive ? 'text-ink-soft' : 'text-muted/80',
                              )}
                            >
                              {count}
                            </span>
                          ) : null}
                        </>
                      )}
                    </NavLink>
                  )
                })}
            </nav>
          </>
        ) : (
          <>
            <p className="px-3 pb-2 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted/80">
              Workspaces
            </p>
            <nav className="space-y-0.5" aria-label="Workspaces navigation">
              {modules.map((module) => (
                <NavLink
                  key={module.id}
                  to={module.base}
                  className={({ isActive }) => navLinkClass(isActive)}
                >
                  {({ isActive }) => (
                    <>
                      <module.icon
                        className={cn(
                          'size-[17px] transition-colors duration-200',
                          isActive ? 'text-accent' : 'text-muted group-hover:text-ink-soft',
                        )}
                        strokeWidth={1.9}
                        aria-hidden="true"
                      />
                      <span className="flex-1">{module.label}</span>
                    </>
                  )}
                </NavLink>
              ))}
            </nav>
          </>
        )}
      </div>

      <div className="px-3 pb-4 pt-2">
        {aiEnabled && isFullUser ? (
          <button
            type="button"
            onClick={() => setJamOpen(true)}
            className="mb-1.5 flex w-full items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2.5 text-[13.5px] font-medium text-ink transition-colors duration-200 hover:border-line-strong hover:bg-soft/60"
          >
            <Sparkles className="size-[17px] text-accent" strokeWidth={1.9} aria-hidden="true" />
            <span className="flex-1 text-left">JamAI</span>
            <span className="rounded-md bg-accent-soft px-1.5 py-0.5 text-[10px] font-semibold text-accent-ink">
              Beta
            </span>
          </button>
        ) : null}

        <NavLink to="/settings" className={({ isActive }) => navLinkClass(isActive)}>
          {({ isActive }) => (
            <>
              <Settings
                className={cn('size-[17px]', isActive ? 'text-accent' : 'text-muted')}
                strokeWidth={1.9}
                aria-hidden="true"
              />
              <span>Settings</span>
            </>
          )}
        </NavLink>

        <div className="mt-2 flex items-center justify-between rounded-xl px-3 py-2">
          <span className="text-[12.5px] font-medium text-ink-soft">Appearance</span>
          <ThemeToggle />
        </div>

        <div className="mt-3 flex items-center gap-2.5 rounded-xl border border-line bg-surface px-2.5 py-2 shadow-card">
          {user || profile ? (
            <>
              <UserAvatar
                name={user?.displayName ?? profile?.name}
                email={user?.email}
                photoURL={user?.photoURL}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12.5px] font-medium leading-tight">{displayName}</p>
                {secondaryLine ? (
                  <p className="mt-0.5 truncate text-[10.5px] leading-tight text-muted">
                    {secondaryLine}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => void signOut()}
                aria-label="Sign out"
                title="Sign out"
                className="grid size-7 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-soft hover:text-ink"
              >
                <LogOut className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
              </button>
            </>
          ) : (
            <>
              <Skeleton className="size-8 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="mt-1.5 h-2.5 w-32" />
              </div>
            </>
          )}
        </div>
      </div>
      <JamAiSheet open={jamOpen} onClose={() => setJamOpen(false)} />
    </aside>
  )
}
