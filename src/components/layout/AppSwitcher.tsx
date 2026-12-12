import { ArrowUpRight, Check, Home, LayoutGrid } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { cn } from '../../lib/cn'
import { activeModuleForPath, modules } from '../../lib/modules'
import { getProjectColor } from '../../lib/projects/meta'
import { useAuth } from '../../store/auth-context'
import { useProjects } from '../../store/projects-context'

export function AppSwitcher({
  align = 'left',
  className,
}: {
  align?: 'left' | 'right'
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const { pathname, search } = useLocation()
  const { isFullUser } = useAuth()
  const { projects, tasks } = useProjects()

  const activeModule = activeModuleForPath(pathname)
  const activeProjects = useMemo(
    () => projects.filter((project) => !project.archived),
    [projects],
  )
  const selectedProjectId = useMemo(
    () => new URLSearchParams(search).get('project'),
    [search],
  )

  const openCountByProject = useMemo(() => {
    const counts = new Map<string, number>()
    for (const task of tasks) {
      if (task.status === 'done') continue
      counts.set(task.projectId, (counts.get(task.projectId) ?? 0) + 1)
    }
    return counts
  }, [tasks])

  useEffect(() => {
    if (!open) return

    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <button
        type="button"
        aria-label="All workspaces and projects"
        title="All workspaces and projects"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className={cn(
          'grid size-9 shrink-0 place-items-center rounded-xl border border-line bg-surface text-ink-soft transition-colors duration-200 hover:bg-soft hover:text-ink',
          open && 'border-line-strong bg-soft text-ink',
        )}
      >
        <LayoutGrid className="size-4" strokeWidth={1.9} aria-hidden="true" />
      </button>

      {open ? (
        <div
          role="menu"
          aria-label="Workspace switcher"
          className={cn(
            'animate-fade absolute top-full z-50 mt-2 max-h-[min(75dvh,460px)] w-[min(296px,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-line bg-surface p-2 shadow-lift',
            align === 'right' ? 'right-0' : 'left-0',
          )}
        >
          {isFullUser ? (
            <>
              <Link
                to="/"
                role="menuitem"
                onClick={() => setOpen(false)}
                className={cn(
                  'flex items-center gap-2.5 rounded-xl px-2.5 py-2 transition-colors',
                  pathname === '/'
                    ? 'bg-accent-soft text-accent-ink'
                    : 'text-ink hover:bg-soft',
                )}
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-soft text-ink-soft">
                  <Home className="size-4" strokeWidth={1.9} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[12.5px] font-semibold leading-tight">
                    Workspace Hub
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] text-muted">
                    All workspaces &amp; projects
                  </span>
                </span>
                {pathname === '/' ? (
                  <Check className="size-3.5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                ) : null}
              </Link>

              <div className="my-2 border-t border-line/80" />

              <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                Workspaces
              </p>
              <div className="space-y-0.5">
                {modules.map((module) => {
                  const isCurrent = activeModule?.id === module.id
                  const Icon = module.icon
                  return (
                    <Link
                      key={module.id}
                      to={module.base}
                      role="menuitem"
                      onClick={() => setOpen(false)}
                      className={cn(
                        'flex items-center gap-2.5 rounded-xl px-2.5 py-2 transition-colors',
                        isCurrent
                          ? 'bg-soft text-ink'
                          : 'text-ink-soft hover:bg-soft/70 hover:text-ink',
                      )}
                    >
                      <span
                        className={cn(
                          'grid size-8 shrink-0 place-items-center rounded-lg',
                          isCurrent
                            ? 'bg-accent-soft text-accent-ink'
                            : 'bg-soft text-muted',
                        )}
                      >
                        <Icon className="size-4" strokeWidth={1.9} aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[12.5px] font-medium leading-tight">
                          {module.label}
                        </span>
                        <span className="mt-0.5 block truncate text-[10.5px] text-muted">
                          {module.tagline}
                        </span>
                      </span>
                      {isCurrent ? (
                        <Check
                          className="size-3.5 shrink-0 text-accent"
                          strokeWidth={2.2}
                          aria-hidden="true"
                        />
                      ) : null}
                    </Link>
                  )
                })}
              </div>

              <div className="my-2 border-t border-line/80" />
            </>
          ) : null}

          <div className="flex items-center justify-between px-2.5 pb-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
              Projects
            </p>
            <Link
              to="/projects"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="inline-flex items-center gap-0.5 text-[10.5px] font-medium text-muted transition-colors hover:text-accent-ink"
            >
              All
              <ArrowUpRight className="size-3" aria-hidden="true" />
            </Link>
          </div>

          {activeProjects.length === 0 ? (
            <Link
              to="/projects"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="block rounded-xl px-2.5 py-2 text-[12px] text-muted transition-colors hover:bg-soft hover:text-ink"
            >
              No active projects — open Projects
            </Link>
          ) : (
            <div className="space-y-0.5">
              {activeProjects.slice(0, 6).map((project) => {
                const color = getProjectColor(project.color)
                const openTasks = openCountByProject.get(project.id) ?? 0
                const isSelected =
                  pathname === '/projects/board' && selectedProjectId === project.id
                return (
                  <Link
                    key={project.id}
                    to={`/projects/board?project=${project.id}`}
                    role="menuitem"
                    onClick={() => setOpen(false)}
                    className={cn(
                      'flex items-center gap-2.5 rounded-xl px-2.5 py-2 transition-colors',
                      isSelected
                        ? 'bg-soft text-ink'
                        : 'text-ink-soft hover:bg-soft/70 hover:text-ink',
                    )}
                  >
                    <span
                      className={cn('size-2 shrink-0 rounded-full', color.dot)}
                      style={color.dotStyle}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium">
                      {project.name}
                    </span>
                    <span className="shrink-0 text-[10.5px] tabular-nums text-muted">
                      {openTasks === 0 ? 'Clear' : `${openTasks} open`}
                    </span>
                  </Link>
                )
              })}
              {activeProjects.length > 6 ? (
                <Link
                  to="/projects"
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="block rounded-xl px-2.5 py-1.5 text-[11px] font-medium text-accent-ink transition-colors hover:bg-soft"
                >
                  +{activeProjects.length - 6} more projects
                </Link>
              ) : null}
            </div>
          )}
        </div>
      ) : null}
    </div>
  )
}
