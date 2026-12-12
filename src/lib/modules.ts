import {
  Archive,
  BarChart3,
  Bookmark,
  Calendar,
  CalendarCheck2,
  CalendarDays,
  CalendarRange,
  CheckSquare,
  Clock,
  FolderKanban,
  Gauge,
  GraduationCap,
  History,
  Inbox,
  Landmark,
  LayoutDashboard,
  Library,
  ListChecks,
  ReceiptIndianRupee,
  Repeat,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export type ModuleId = 'study' | 'money' | 'projects'

export interface ModuleNavItem {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
  countKey?: 'learning' | 'bookmarks' | 'archived' | 'inbox'
  managerOnly?: boolean
}

export interface WorkspaceModule {
  id: ModuleId
  label: string
  tagline: string
  icon: LucideIcon
  /** Landing route — also the active check for the module. */
  base: string
  items: ModuleNavItem[]
}

const projectsModule: WorkspaceModule = {
  id: 'projects',
  label: 'Projects',
  tagline: 'Projects & tasks',
  icon: FolderKanban,
  base: '/projects',
  items: [
    { to: '/projects', label: 'Projects', icon: FolderKanban, end: true },
    { to: '/projects/board', label: 'Board', icon: ListChecks },
    { to: '/projects/tasks', label: 'My Tasks', icon: CheckSquare },
    { to: '/projects/planner', label: 'Planner', icon: CalendarCheck2 },
    { to: '/projects/time', label: 'Time', icon: Clock },
    { to: '/projects/inbox', label: 'Inbox', icon: Inbox, countKey: 'inbox' },
    { to: '/projects/workload', label: 'Workload', icon: Gauge, managerOnly: true },
    { to: '/projects/reports', label: 'Reports', icon: BarChart3 },
  ],
}

const moneyModule: WorkspaceModule = {
  id: 'money',
  label: 'Money',
  tagline: 'Daily account book',
  icon: Wallet,
  base: '/money',
  items: [
    { to: '/money', label: 'Overview', icon: Wallet, end: true },
    { to: '/money/transactions', label: 'Transactions', icon: ReceiptIndianRupee },
    { to: '/money/accounts', label: 'Accounts', icon: Landmark },
    { to: '/money/daily', label: 'Daily', icon: CalendarDays },
    { to: '/money/weekly', label: 'Weekly', icon: CalendarRange },
    { to: '/money/monthly', label: 'Monthly', icon: Calendar },
    { to: '/money/loans', label: 'Loans', icon: Landmark },
    { to: '/money/recurring', label: 'Recurring', icon: Repeat },
    { to: '/money/reports', label: 'Reports', icon: TrendingUp },
  ],
}

const studyModule: WorkspaceModule = {
  id: 'study',
  label: 'Study',
  tagline: 'Study & upskilling',
  icon: GraduationCap,
  base: '/study',
  items: [
    { to: '/study', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/learning', label: 'My Learning', icon: Library, countKey: 'learning' },
    { to: '/skills', label: 'Skills', icon: Sparkles },
    { to: '/bookmarks', label: 'Bookmarks', icon: Bookmark, countKey: 'bookmarks' },
    { to: '/archive', label: 'Archive', icon: Archive, countKey: 'archived' },
    { to: '/activity', label: 'Activity', icon: History },
  ],
}

export const modules: WorkspaceModule[] = [projectsModule, moneyModule, studyModule]

export function moduleById(id: ModuleId): WorkspaceModule {
  return modules.find((module) => module.id === id) ?? projectsModule
}

export function activeModuleForPath(pathname: string): WorkspaceModule | null {
  if (pathname === '/money' || pathname.startsWith('/money/')) return moneyModule
  if (
    pathname === '/study' ||
    pathname.startsWith('/study/') ||
    pathname === '/learning' ||
    pathname === '/skills' ||
    pathname.startsWith('/skills/') ||
    pathname === '/bookmarks' ||
    pathname === '/archive' ||
    pathname === '/activity' ||
    pathname === '/share'
  ) {
    return studyModule
  }
  if (pathname === '/projects' || pathname.startsWith('/projects/')) return projectsModule
  return null
}

export function moduleForPath(pathname: string): WorkspaceModule {
  return activeModuleForPath(pathname) ?? modules[0]
}
