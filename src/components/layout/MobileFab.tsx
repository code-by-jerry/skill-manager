import { Plus } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { activeModuleForPath } from '../../lib/modules'
import { useAuth } from '../../store/auth-context'
import { useComposer } from '../../store/composer-context'
import { useMoney } from '../../store/money-context'
import { useProjects } from '../../store/projects-context'

function ProjectsOnlyFab() {
  const { pathname } = useLocation()
  const { composer, openComposer } = useProjects()

  if (!pathname.startsWith('/projects') || composer.open) return null

  return (
    <button
      type="button"
      onClick={() => openComposer()}
      aria-label="Add task"
      className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-20 inline-flex h-12 items-center gap-2 rounded-full bg-accent px-4 text-[13.5px] font-semibold text-white shadow-lift transition-transform duration-150 hover:bg-accent-hover active:scale-95 lg:hidden dark:text-canvas"
    >
      <Plus className="size-4.5" strokeWidth={2.3} aria-hidden="true" />
      <span>Add task</span>
    </button>
  )
}

function FullUserFab() {
  const { pathname } = useLocation()
  const activeModule = activeModuleForPath(pathname)
  const projects = useProjects()
  const money = useMoney()
  const studyComposer = useComposer()

  if (!activeModule) return null
  if (projects.composer.open || money.composer.open || studyComposer.isOpen) return null

  const action =
    activeModule.id === 'projects'
      ? { label: 'Add task', onClick: () => projects.openComposer() }
      : activeModule.id === 'money'
        ? { label: 'Add entry', onClick: () => money.openComposer() }
        : { label: 'Add item', onClick: () => studyComposer.openComposer() }

  return (
    <button
      type="button"
      onClick={action.onClick}
      aria-label={action.label}
      className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-20 inline-flex h-12 items-center gap-2 rounded-full bg-accent px-4 text-[13.5px] font-semibold text-white shadow-lift transition-transform duration-150 hover:bg-accent-hover active:scale-95 lg:hidden dark:text-canvas"
    >
      <Plus className="size-4.5" strokeWidth={2.3} aria-hidden="true" />
      <span>{action.label}</span>
    </button>
  )
}

export function MobileFab() {
  const { isFullUser } = useAuth()
  return isFullUser ? <FullUserFab /> : <ProjectsOnlyFab />
}
