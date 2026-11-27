import { Book, Dumbbell, FileText, FolderKanban, GraduationCap, Play, StickyNote } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { BadgeTone } from '../components/ui/badge'
import type { ItemStatus, ItemType, Priority } from '../data/types'

export const itemTypeMeta: Record<ItemType, { label: string; icon: LucideIcon }> = {
  course: { label: 'Course', icon: GraduationCap },
  video: { label: 'Video', icon: Play },
  article: { label: 'Article', icon: FileText },
  book: { label: 'Book', icon: Book },
  practice: { label: 'Practice', icon: Dumbbell },
  project: { label: 'Project', icon: FolderKanban },
  note: { label: 'Note', icon: StickyNote },
}

export const statusMeta: Record<ItemStatus, { label: string; tone: BadgeTone }> = {
  'up-next': { label: 'Up next', tone: 'info' },
  'in-progress': { label: 'In progress', tone: 'warning' },
  completed: { label: 'Completed', tone: 'success' },
  archived: { label: 'Archived', tone: 'neutral' },
}

export const priorityMeta: Record<Priority, { label: string; tone: BadgeTone }> = {
  high: { label: 'High', tone: 'danger' },
  medium: { label: 'Medium', tone: 'warning' },
  low: { label: 'Low', tone: 'neutral' },
}

export function domainFromUrl(url?: string) {
  if (!url) return ''
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}
