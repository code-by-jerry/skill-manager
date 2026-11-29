export type ItemType =
  | 'course'
  | 'video'
  | 'article'
  | 'book'
  | 'practice'
  | 'project'
  | 'note'

export type ItemStatus = 'up-next' | 'in-progress' | 'completed' | 'archived'

export type Priority = 'low' | 'medium' | 'high'

export type SkillLevel = 'Beginner' | 'Intermediate' | 'Advanced'

export interface LearningItem {
  id: string
  title: string
  type: ItemType
  skillId: string
  status: ItemStatus
  /** 0 - 100 */
  progress: number
  sourceUrl?: string
  notes?: string
  priority: Priority
  dueDate: string | null
  estimatedMinutes: number
  timeSpentMinutes: number
  createdAt: string
  completedAt: string | null
  archivedAt: string | null
  bookmarked: boolean
  bookmarkedAt: string | null
  bookmarkNote?: string
}

export interface LearningItemDraft {
  title: string
  type: ItemType
  skillId: string
  status: ItemStatus
  priority: Priority
  estimatedMinutes: number
  dueDate: string | null
  sourceUrl: string
  notes: string
}

export interface Skill {
  id: string
  name: string
  level: SkillLevel
  /** 0 - 100, distance to the next level (or to the target goal). */
  progress: number
  hoursInvested: number
  itemsCompleted: number
  goal: string
  targetDate: string
}

export interface SkillDraft {
  name: string
  level: SkillLevel
  goal: string
  targetDate: string
}

export interface FocusTask {
  id: string
  itemId: string
  title: string
  skillId: string
  estimatedMinutes: number
  done: boolean
}

export interface DailyActivity {
  date: string
  minutes: number
}

export type ActivityType = 'completed' | 'started' | 'bookmarked' | 'studied'

export interface ActivityEvent {
  id: string
  date: string
  /** 24h time, e.g. "08:40" */
  at: string
  type: ActivityType
  itemId: string
  minutes: number
}

export interface Milestone {
  id: string
  skillId: string
  title: string
  done: boolean
  dueDate: string | null
}

export interface UserProfile {
  name: string
  firstName: string
  role: string
  initials: string
  email: string
}

export interface UserSettings {
  dailyGoalHours: number
  weeklyGoalHours: number
}

export interface DayStat {
  date: string
  label: string
  minutes: number
  isToday: boolean
  isFuture: boolean
}

export type HeatLevel = 0 | 1 | 2 | 3 | 4

export interface HeatCell {
  date: string
  minutes: number
  level: HeatLevel
  isToday: boolean
}

export interface Heatmap {
  weeks: HeatCell[][]
  totalMinutes: number
  monthLabels: Array<{ index: number; label: string }>
}

export interface DashboardStats {
  completedThisWeek: number
  completedDelta: number
  streakDays: number
  bestStreakDays: number
  hoursThisWeek: number
  inProgress: number
  todayMinutes: number
}

export interface WorkspaceCounts {
  learning: number
  bookmarks: number
  archived: number
}

export interface DashboardData {
  profile: UserProfile
  settings: UserSettings
  focus: FocusTask[]
  stats: DashboardStats
  week: DayStat[]
  heatmap: Heatmap
  continueLearning: LearningItem[]
  skills: Skill[]
  topSkills: Skill[]
  bookmarks: LearningItem[]
  counts: WorkspaceCounts
}
