import { LayoutGrid, List, Search, X } from 'lucide-react'
import type { Skill } from '../../data/types'
import { cn } from '../../lib/cn'
import { itemTypeMeta, priorityMeta } from '../../lib/item-meta'
import {
  hasActiveFilters,
  type LearningFilters,
  type LearningView,
} from '../../lib/learning'
import { FilterSelect } from '../ui/filter-select'

const typeOptions = [
  { value: 'all', label: 'All types' },
  ...Object.entries(itemTypeMeta).map(([value, meta]) => ({ value, label: meta.label })),
]

const priorityOptions = [
  { value: 'all', label: 'All priorities' },
  ...Object.entries(priorityMeta).map(([value, meta]) => ({ value, label: meta.label })),
]

const views: Array<{ value: LearningView; label: string; icon: typeof LayoutGrid }> = [
  { value: 'board', label: 'Board', icon: LayoutGrid },
  { value: 'list', label: 'List', icon: List },
]

export function LearningToolbar({
  filters,
  onChange,
  view,
  onViewChange,
  skills,
  shown,
  total,
}: {
  filters: LearningFilters
  onChange: (filters: LearningFilters) => void
  view: LearningView
  onViewChange: (view: LearningView) => void
  skills: Skill[]
  shown: number
  total: number
}) {
  const filtered = hasActiveFilters(filters)

  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted"
            strokeWidth={2}
            aria-hidden="true"
          />
          <input
            type="text"
            role="searchbox"
            value={filters.query}
            onChange={(event) => onChange({ ...filters, query: event.target.value })}
            placeholder="Search titles, notes and skills…"
            aria-label="Search learning items"
            className="h-9 w-full rounded-xl border border-line bg-surface pl-9 pr-9 text-[12.5px] text-ink transition-colors duration-200 placeholder:text-muted/80 focus:border-accent"
          />
          {filters.query ? (
            <button
              type="button"
              onClick={() => onChange({ ...filters, query: '' })}
              aria-label="Clear search"
              className="absolute right-1.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-muted transition-colors hover:bg-soft hover:text-ink"
            >
              <X className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-0.5 rounded-xl border border-line bg-surface p-0.5">
          {views.map((option) => {
            const Icon = option.icon
            const active = view === option.value

            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => onViewChange(option.value)}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-[9px] px-2 text-[12px] font-medium transition-colors duration-200',
                  active ? 'bg-soft text-ink' : 'text-muted hover:text-ink',
                )}
              >
                <Icon className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
                <span className="hidden sm:inline">{option.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-0.5 no-scrollbar">
        <FilterSelect
          label="Filter by type"
          value={filters.type}
          onChange={(value) => onChange({ ...filters, type: value as LearningFilters['type'] })}
          options={typeOptions}
        />

        <FilterSelect
          label="Filter by skill"
          value={filters.skillId}
          onChange={(value) => onChange({ ...filters, skillId: value as LearningFilters['skillId'] })}
          options={[
            { value: 'all', label: 'All skills' },
            ...skills.map((skill) => ({ value: skill.id, label: skill.name })),
          ]}
        />

        <FilterSelect
          label="Filter by priority"
          value={filters.priority}
          onChange={(value) =>
            onChange({ ...filters, priority: value as LearningFilters['priority'] })
          }
          options={priorityOptions}
        />

        {filtered ? (
          <button
            type="button"
            onClick={() =>
              onChange({ query: '', type: 'all', skillId: 'all', priority: 'all' })
            }
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl px-2.5 text-[11.5px] font-medium text-muted transition-colors hover:bg-soft hover:text-ink"
          >
            <X className="size-3" strokeWidth={2.4} aria-hidden="true" />
            Clear
          </button>
        ) : null}

        <p className="ml-auto shrink-0 pl-2 text-[11.5px] tabular-nums text-muted" aria-live="polite">
          {shown === total ? `${total} items` : `${shown} of ${total}`}
        </p>
      </div>
    </div>
  )
}
