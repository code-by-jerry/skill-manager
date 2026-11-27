import { Bookmark, History, LayoutDashboard, Library, Sparkles } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { cn } from '../../lib/cn'

const items = [
  { to: '/', label: 'Home', icon: LayoutDashboard, end: true },
  { to: '/learning', label: 'Learning', icon: Library },
  { to: '/skills', label: 'Skills', icon: Sparkles },
  { to: '/bookmarks', label: 'Saved', icon: Bookmark },
  { to: '/activity', label: 'Activity', icon: History },
]

export function MobileNav() {
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg lg:hidden"
    >
      <ul className="mx-auto flex max-w-md items-stretch justify-between gap-1 px-2 py-1.5">
        {items.map((item) => (
          <li key={item.to} className="flex-1">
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
                    <item.icon className="size-[18px]" strokeWidth={isActive ? 2.1 : 1.9} aria-hidden="true" />
                  </span>
                  {item.label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
