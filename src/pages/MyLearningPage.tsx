import { Info, Plus, SearchX, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import { LearningBoard } from '../components/learning/LearningBoard'
import { LearningList } from '../components/learning/LearningList'
import { LearningSkeleton } from '../components/learning/LearningSkeleton'
import { LearningToolbar } from '../components/learning/LearningToolbar'
import { Card } from '../components/ui/card'
import { EmptyState } from '../components/ui/empty-state'
import type { LearningItem, Skill } from '../data/types'
import {
  defaultFilters,
  filterLearningItems,
  hasActiveFilters,
  sortLearningItems,
  type LearningFilters,
  type LearningView,
} from '../lib/learning'
import { useComposer } from '../store/composer-context'
import { useStudy } from '../store/study-context'

const NO_SKILLS: Skill[] = []

function LearningError({ onRetry }: { onRetry: () => void }) {
  return (
    <Card className="mx-auto mt-8 max-w-md p-8 text-center sm:mt-16">
      <span className="mx-auto grid size-11 place-items-center rounded-2xl bg-danger-soft text-danger">
        <Info className="size-5" strokeWidth={1.9} aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-[16px] font-semibold tracking-[-0.01em]">
        Your board didn&apos;t load
      </h2>
      <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
        The mock data source stayed quiet. Nothing is lost — try once more.
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-5 inline-flex h-9 items-center justify-center rounded-xl bg-accent px-4 text-[13px] font-medium text-white transition-colors duration-200 hover:bg-accent-hover dark:text-[#15132e]"
      >
        Try again
      </button>
    </Card>
  )
}

export function MyLearningPage() {
  const { status, items, dashboard, reload } = useStudy()
  const { openComposer } = useComposer()
  const [view, setView] = useState<LearningView>('board')
  const [filters, setFilters] = useState<LearningFilters>(defaultFilters)

  const skills = dashboard?.skills ?? NO_SKILLS
  const skillNames = useMemo(
    () => new Map(skills.map((skill) => [skill.id, skill.name])),
    [skills],
  )

  const active = useMemo(() => items.filter((item) => item.status !== 'archived'), [items])
  const filtered = useMemo(
    () => sortLearningItems(filterLearningItems(active, filters, skillNames)),
    [active, filters, skillNames],
  )

  if (status === 'loading' && items.length === 0) return <LearningSkeleton />
  if (status === 'error' && items.length === 0) return <LearningError onRetry={reload} />

  const inMotion = active.filter((item) => item.status === 'in-progress').length
  const finished = active.filter((item) => item.status === 'completed').length
  const filteredActive = hasActiveFilters(filters)

  const summary =
    active.length === 0
      ? 'A blank board, which is a perfectly fine place to begin.'
      : `${active.length} items across ${skills.length} skills — ${inMotion} in motion, ${finished} finished.`

  const handleEdit = (item: LearningItem) => openComposer({ itemId: item.id })

  return (
    <div className="animate-rise">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
            Workspace
          </p>
          <h1 className="mt-2 text-[28px] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[32px]">
            My Learning
          </h1>
          <p className="mt-2 max-w-md text-[13px] leading-relaxed text-ink-soft">{summary}</p>
        </div>

        <button
          type="button"
          onClick={() => openComposer()}
          className="inline-flex h-[38px] items-center gap-2 rounded-xl bg-accent px-3.5 text-[12.5px] font-semibold text-white shadow-card transition-colors duration-200 hover:bg-accent-hover dark:text-[#15132e]"
        >
          <Plus className="size-4" strokeWidth={2.3} aria-hidden="true" />
          Add item
          <kbd className="ml-0.5 hidden rounded border border-white/25 px-1 text-[10px] font-medium text-white/80 sm:inline dark:border-[#15132e]/25 dark:text-[#15132e]/70">
            N
          </kbd>
        </button>
      </header>

      <div className="mt-6">
        <LearningToolbar
          filters={filters}
          onChange={setFilters}
          view={view}
          onViewChange={setView}
          skills={skills}
          shown={filtered.length}
          total={active.length}
        />
      </div>

      <div className="mt-4">
        {active.length === 0 ? (
          <Card>
            <EmptyState
              icon={Sparkles}
              title="Your board is empty — start small"
              description="Add one thing you want to learn. A title is all it takes; you can fill in the details later."
              action={
                <button
                  type="button"
                  onClick={() => openComposer()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-[12.5px] font-medium text-white transition-colors hover:bg-accent-hover dark:text-[#15132e]"
                >
                  <Plus className="size-3.5" strokeWidth={2.3} aria-hidden="true" />
                  Add your first item
                </button>
              }
            />
          </Card>
        ) : filtered.length === 0 ? (
          <Card>
            <EmptyState
              icon={SearchX}
              title="Nothing matches those filters"
              description="Try a shorter search, or loosen one of the filters — the item is probably still there."
              action={
                filteredActive ? (
                  <button
                    type="button"
                    onClick={() => setFilters(defaultFilters)}
                    className="inline-flex h-9 items-center rounded-xl border border-line px-3.5 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
                  >
                    Clear filters
                  </button>
                ) : undefined
              }
            />
          </Card>
        ) : view === 'board' ? (
          <LearningBoard items={filtered} skillNames={skillNames} onEdit={handleEdit} />
        ) : (
          <LearningList items={filtered} skillNames={skillNames} onEdit={handleEdit} />
        )}
      </div>

      {view === 'board' && filtered.length > 0 ? (
        <p className="mt-4 text-center text-[11px] text-muted">
          Drag a card to move it forward — or open its menu, which works from the keyboard too.
        </p>
      ) : null}
    </div>
  )
}
