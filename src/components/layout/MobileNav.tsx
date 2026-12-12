import { Home } from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import { cn } from '../../lib/cn'
import { activeModuleForPath, moduleById, moduleForPath, modules } from '../../lib/modules'
import { isProjectManager } from '../../lib/projects/shared'
import { useAuth } from '../../store/auth-context'
import { useProjects } from '../../store/projects-context'

export function MobileNav() {
  const { pathname } = useLocation()
  const { user, isFullUser } = useAuth()
  const { projects, inboxUnreadCount } = useProjects()
  const activeModule = isFullUser ? activeModuleForPath(pathname) : moduleById('projects')
  const active = isFullUser ? moduleForPath(pathname) : moduleById('projects')
  const isManagerAnywhere = projects.some((p) => isProjectManager(p, user?.email, user?.uid))

  if (isFullUser && activeModule === null) {
    const hubItems = [
      { to: '/', label: 'Hub', icon: Home, end: true },
      ...modules.map((module) => ({
        to: module.base,
        label: module.label,
        icon: module.icon,
        end: false,
      })),
    ]

    return (
      <nav
        aria-label="Workspace navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg lg:hidden"
      >
        <ul className="mx-auto flex max-w-md items-stretch gap-1 px-2 py-1.5">
          {hubItems.map((item) => (
            <li key={item.to} className="min-w-0 flex-1">
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex flex-col items-center gap-1 rounded-xl px-1 py-1.5 text-[10px] font-medium transition-colors duration-200',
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
    <nav
      aria-label={`${active.label} navigation`}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg lg:hidden"
    >
      <ul className="no-scrollbar mx-auto flex max-w-md items-stretch gap-1 overflow-x-auto px-2 py-1.5">
        {active.items
          .filter((item) => !item.managerOnly || isManagerAnywhere)
          .map((item) => {
            const badgeCount = item.countKey === 'inbox' ? inboxUnreadCount : 0
            return (
              <li key={item.to} className="min-w-[66px] shrink-0">
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'flex flex-col items-center gap-1 rounded-xl px-1.5 py-1.5 text-[9.5px] font-medium transition-colors duration-200',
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
                      <span className="whitespace-nowrap">{item.label}</span>
                    </>
                  )}
                </NavLink>
              </li>
            )
          })}
      </ul>
    </nav>
  )
}
