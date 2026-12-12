import { Plus, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { aiEnabled } from '../../lib/ai/client'
import { activeModuleForPath } from '../../lib/modules'
import { useAuth } from '../../store/auth-context'
import { useComposer } from '../../store/composer-context'
import { useMoney } from '../../store/money-context'
import { useProjects } from '../../store/projects-context'
import { JamAiSheet } from '../ai/JamAiSheet'

function ProjectsOnlyFab() {
  const { pathname } = useLocation()
  const { composer, openComposer } = useProjects()

  if (!pathname.startsWith('/projects') || composer.open) return null

  return (
    <button
      type="button"
      onClick={() => openComposer()}
      aria-label="Add task"
      title="Add task"
      className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-20 grid size-12 place-items-center rounded-full bg-accent text-white shadow-lift transition-transform duration-150 hover:bg-accent-hover active:scale-95 lg:hidden dark:text-canvas"
    >
      <Plus className="size-5" strokeWidth={2.3} aria-hidden="true" />
    </button>
  )
}

function FullUserFab() {
  const { pathname } = useLocation()
  const activeModule = activeModuleForPath(pathname)
  const projects = useProjects()
  const money = useMoney()
  const studyComposer = useComposer()
  const [jamOpen, setJamOpen] = useState(false)

  const composerOpen =
    projects.composer.open || money.composer.open || studyComposer.isOpen

  const addAction =
    activeModule?.id === 'projects'
      ? { label: 'Add task', onClick: () => projects.openComposer() }
      : activeModule?.id === 'money'
        ? { label: 'Add entry', onClick: () => money.openComposer() }
        : activeModule?.id === 'study'
          ? { label: 'Add item', onClick: () => studyComposer.openComposer() }
          : null

  return (
    <>
      {aiEnabled && !composerOpen && !jamOpen ? (
        <button
          type="button"
          onClick={() => setJamOpen(true)}
          aria-label="Open JamAI"
          className="fixed bottom-6 right-6 z-20 hidden h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-[13px] font-semibold text-ink shadow-lift transition-all duration-150 hover:border-line-strong hover:bg-soft active:scale-95 lg:inline-flex"
        >
          <Sparkles className="size-4 text-accent" strokeWidth={2} aria-hidden="true" />
          <span>JamAI</span>
        </button>
      ) : null}

      {aiEnabled && !composerOpen && !jamOpen ? (
        <button
          type="button"
          onClick={() => setJamOpen(true)}
          aria-label="Open JamAI"
          title="Open JamAI"
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-4 z-20 grid size-12 place-items-center rounded-full border border-line bg-surface text-accent shadow-lift transition-transform duration-150 hover:bg-soft active:scale-95 lg:hidden"
        >
          <Sparkles className="size-5 text-accent" strokeWidth={2} aria-hidden="true" />
        </button>
      ) : null}

      {!composerOpen && !jamOpen && addAction ? (
        <button
          type="button"
          onClick={addAction.onClick}
          aria-label={addAction.label}
          title={addAction.label}
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-20 grid size-12 place-items-center rounded-full bg-accent text-white shadow-lift transition-transform duration-150 hover:bg-accent-hover active:scale-95 lg:hidden dark:text-canvas"
        >
          <Plus className="size-5" strokeWidth={2.3} aria-hidden="true" />
        </button>
      ) : null}

      <JamAiSheet open={jamOpen} onClose={() => setJamOpen(false)} />
    </>
  )
}

export function MobileFab() {
  const { isFullUser } = useAuth()
  return isFullUser ? <FullUserFab /> : <ProjectsOnlyFab />
}
