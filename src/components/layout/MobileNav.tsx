import { Check, Home, MoreHorizontal, Settings } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { cn } from '../../lib/cn'
import {
  activeModuleForPath,
  moduleById,
  moduleForPath,
  modules,
  type ModuleId,
} from '../../lib/modules'
import { isProjectManager } from '../../lib/projects/shared'
import { useAuth } from '../../store/auth-context'
import { useProjects } from '../../store/projects-context'
import { useOptionalStudy } from '../../store/study-context'
import { BottomSheet } from '../ui/BottomSheet'

const PRIMARY_MOBILE_ROUTES: Record<ModuleId, string[]> = {
  projects: ['/projects', '/projects/board', '/projects/tasks', '/projects/inbox'],
  money: ['/money', '/money/transactions', '/money/accounts', '/money/monthly'],
  study: ['/study', '/learning', '/skills', '/bookmarks'],
}

export function MobileNav() {
  const { pathname } = useLocation()
  const { user, isFullUser } = useAuth()
  const { projects, inboxUnreadCount } = useProjects()
  const study = useOptionalStudy()
  const [moreOpen, setMoreOpen] = useState(false)

  const activeModule = isFullUser ? activeModuleForPath(pathname) : moduleById('projects')
  const active = isFullUser ? moduleForPath(pathname) : moduleById('projects')
  const isManagerAnywhere = projects.some((p) => isProjectManager(p, user?.email, user?.uid))

  const visibleItems = useMemo(
    () => active.items.filter((item) => !item.managerOnly || isManagerAnywhere),
    [active.items, isManagerAnywhere],
  )

  const primarySet = useMemo(
    () => new Set(PRIMARY_MOBILE_ROUTES[active.id]),
    [active.id],
  )
  const primaryItems = useMemo(
    () => visibleItems.filter((item) => primarySet.has(item.to)),
    [visibleItems, primarySet],
  )
  const moreItems = useMemo(
    () => visibleItems.filter((item) => !primarySet.has(item.to)),
    [visibleItems, primarySet],
  )

  const badgeCounts: Record<'learning' | 'bookmarks' | 'archived' | 'inbox', number> = {
    learning: study?.counts.learning ?? 0,
    bookmarks: study?.counts.bookmarks ?? 0,
    archived: study?.counts.archived ?? 0,
    inbox: inboxUnreadCount,
  }

  const isOnMoreRoute = moreItems.some(
    (item) => pathname === item.to || (!item.end && pathname.startsWith(`${item.to}/`)),
  )

  if (isFullUser && activeModule === null) {
    const hubItems = [
      { to: '/', label: 'Hub', icon: Home, end: true },
      ...modules.map((module) => ({
        to: module.base,
        label: module.label,
        icon: module.icon,
        end: false,
      })),
      { to: '/settings', label: 'Settings', icon: Settings, end: true },
    ]

    return (
      <nav
        aria-label="Workspace navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/94 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg lg:hidden"
      >
        <ul className="mx-auto flex max-w-md items-stretch gap-1 px-2 py-1.5">
          {hubItems.map((item) => (
            <li key={item.to} className="min-w-0 flex-1">
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex flex-col items-center gap-1 rounded-xl px-1 py-1.5 text-[10px] font-medium transition-colors duration-200 active:scale-95',
                    isActive ? 'text-accent' : 'text-muted hover:text-ink-soft',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={cn(
                        'grid h-6 w-10 place-items-center rounded-full transition-colors duration-200',
                        isActive ? 'bg-accent-soft' : 'bg-transparent',
                      )}
                    >
                      <item.icon
                        className="size-[18px]"
                        strokeWidth={isActive ? 2.1 : 1.9}
                        aria-hidden="true"
                      />
                    </span>
                    <span className="truncate">{item.label}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    )
  }

  return (
    <>
      <nav
        aria-label={`${active.label} navigation`}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/94 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg lg:hidden"
      >
        <ul className="mx-auto flex max-w-md items-stretch gap-1 px-2 py-1.5">
          {primaryItems.map((item) => {
            const badgeCount = item.countKey ? badgeCounts[item.countKey] : 0
            return (
              <li key={item.to} className="min-w-0 flex-1">
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'flex flex-col items-center gap-1 rounded-xl px-1 py-1.5 text-[10px] font-medium transition-colors duration-200 active:scale-95',
                      isActive ? 'text-accent' : 'text-muted hover:text-ink-soft',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span
                        className={cn(
                          'relative grid h-6 w-10 place-items-center rounded-full transition-colors duration-200',
                          isActive ? 'bg-accent-soft' : 'bg-transparent',
                        )}
                      >
                        <item.icon
                          className="size-[18px]"
                          strokeWidth={isActive ? 2.1 : 1.9}
                          aria-hidden="true"
                        />
                        {badgeCount > 0 ? (
                          <span className="absolute right-1.5 top-0.5 grid min-w-3.5 place-items-center rounded-full bg-accent px-1 text-[8.5px] font-bold leading-tight text-white dark:text-canvas">
                            {badgeCount > 9 ? '9+' : badgeCount}
                          </span>
                        ) : null}
                      </span>
                      <span className="truncate">{item.label}</span>
                    </>
                  )}
                </NavLink>
              </li>
            )
          })}

          {moreItems.length > 0 ? (
            <li className="min-w-0 flex-1">
              <button
                type="button"
                onClick={() => setMoreOpen(true)}
                aria-expanded={moreOpen}
                aria-haspopup="dialog"
                className={cn(
                  'flex w-full flex-col items-center gap-1 rounded-xl px-1 py-1.5 text-[10px] font-medium transition-colors duration-200 active:scale-95',
                  isOnMoreRoute || moreOpen ? 'text-accent' : 'text-muted hover:text-ink-soft',
                )}
              >
                <span
                  className={cn(
                    'grid h-6 w-10 place-items-center rounded-full transition-colors duration-200',
                    isOnMoreRoute || moreOpen ? 'bg-accent-soft' : 'bg-transparent',
                  )}
                >
                  <MoreHorizontal
                    className="size-[18px]"
                    strokeWidth={isOnMoreRoute ? 2.1 : 1.9}
                    aria-hidden="true"
                  />
                </span>
                <span className="truncate">More</span>
              </button>
            </li>
          ) : null}
        </ul>
      </nav>

      <BottomSheet
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        subtitle={active.label}
        title="More sections"
      >
        <div className="space-y-1">
          {moreItems.map((item) => {
            const isCurrent =
              pathname === item.to || (!item.end && pathname.startsWith(`${item.to}/`))
            const count = item.countKey ? badgeCounts[item.countKey] : 0
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMoreOpen(false)}
                className={cn(
                  'flex min-h-12 items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium transition-colors active:scale-[0.99]',
                  isCurrent
                    ? 'bg-accent-soft text-accent-ink'
                    : 'text-ink-soft hover:bg-soft hover:text-ink',
                )}
              >
                <item.icon className="size-[18px] shrink-0" strokeWidth={1.9} aria-hidden="true" />
                <span className="flex-1">{item.label}</span>
                {count > 0 ? (
                  <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] tabular-nums text-muted">
                    {count}
                  </span>
                ) : null}
                {isCurrent ? (
                  <Check className="size-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                ) : null}
              </Link>
            )
          })}

          <div className="my-2 border-t border-line/80" />

          <Link
            to="/settings"
            onClick={() => setMoreOpen(false)}
            className={cn(
              'flex min-h-12 items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium transition-colors active:scale-[0.99]',
              pathname === '/settings'
                ? 'bg-accent-soft text-accent-ink'
                : 'text-ink-soft hover:bg-soft hover:text-ink',
            )}
          >
            <Settings className="size-[18px] shrink-0" strokeWidth={1.9} aria-hidden="true" />
            <span className="flex-1">Settings</span>
          </Link>
        </div>
      </BottomSheet>
    </>
  )
}
