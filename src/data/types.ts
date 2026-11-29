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
  /** No paywall — a link you could hand to anyone. */
  freeResource: boolean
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
  bookmarkNote?: string
  freeResource: boolean
}

/** The part of a skill the user owns — everything else is derived from items. */
export interface SkillRecord {
  id: string
  name: string
  level: SkillLevel
  /** What this skill should eventually be able to do. */
  goal: string
  targetDate: string
}

export interface Skill extends SkillRecord {
  /** 0 - 100, derived from linked items and milestones. */
  progress: number
  hoursInvested: number
  itemsCompleted: number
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

export interface MilestoneDraft {
  title: string
  dueDate: string | null
}

/** A role-level outcome that groups several skills, e.g. "Full-stack Developer". */
export interface StudyGoal {
  id: string
  title: string
  description: string
  targetDate: string
  skillIds: string[]
}

export interface StudyGoalDraft {
  title: string
  description: string
  targetDate: string
  skillIds: string[]
}

/** A goal joined with the live numbers it stands for. */
export interface GoalSummary {
  id: string
  title: string
  description: string
  targetDate: string
  skills: Skill[]
  /** Average of the member skills' derived progress. */
  progress: number
  milestonesDone: number
  milestonesTotal: number
  hoursInvested: number
  itemsCompleted: number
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
  role?: string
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
  goals: GoalSummary[]
  bookmarks: LearningItem[]
  counts: WorkspaceCounts
}
