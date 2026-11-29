import type { ItemStatus, ItemType, LearningItem, Priority } from '../data/types'

export type LearningView = 'board' | 'list'

export interface LearningFilters {
  query: string
  type: ItemType | 'all'
  skillId: string | 'all'
  priority: Priority | 'all'
}

export const defaultFilters: LearningFilters = {
  query: '',
  type: 'all',
  skillId: 'all',
  priority: 'all',
}

export const boardColumns: Array<{
  status: Extract<ItemStatus, 'up-next' | 'in-progress' | 'completed'>
  label: string
  dot: string
  empty: string
}> = [
  {
    status: 'up-next',
    label: 'Up next',
    dot: 'bg-info',
    empty: 'Nothing queued. Add something small you can start this week.',
  },
  {
    status: 'in-progress',
    label: 'In progress',
    dot: 'bg-warning',
    empty: 'Drag a card here when you actually start it.',
  },
  {
    status: 'completed',
    label: 'Completed',
    dot: 'bg-success',
    empty: 'Finished items land here. No rush.',
  },
]

export function hasActiveFilters(filters: LearningFilters) {
  return (
    filters.query.trim() !== '' ||
    filters.type !== 'all' ||
    filters.skillId !== 'all' ||
    filters.priority !== 'all'
  )
}

export function filterLearningItems(
  items: LearningItem[],
  filters: LearningFilters,
  skillNames: Map<string, string>,
) {
  const query = filters.query.trim().toLowerCase()

  return items.filter((item) => {
    if (filters.type !== 'all' && item.type !== filters.type) return false
    if (filters.skillId !== 'all' && item.skillId !== filters.skillId) return false
    if (filters.priority !== 'all' && item.priority !== filters.priority) return false
    if (!query) return true

    const haystack = `${item.title} ${item.notes ?? ''} ${
      skillNames.get(item.skillId) ?? ''
    }`.toLowerCase()

    return haystack.includes(query)
  })
}

const statusRank: Record<ItemStatus, number> = {
  'in-progress': 0,
  'up-next': 1,
  completed: 2,
  archived: 3,
}

const priorityRank: Record<Priority, number> = { high: 0, medium: 1, low: 2 }

export function sortLearningItems(items: LearningItem[]) {
  return [...items].sort((a, b) => {
    const byStatus = statusRank[a.status] - statusRank[b.status]
    if (byStatus !== 0) return byStatus

    const byPriority = priorityRank[a.priority] - priorityRank[b.priority]
    if (byPriority !== 0) return byPriority

    if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate)
    if (a.dueDate) return -1
    if (b.dueDate) return 1

    return b.createdAt.localeCompare(a.createdAt)
  })
}
