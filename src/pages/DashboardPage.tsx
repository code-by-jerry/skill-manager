import { CalendarDays, Flame, Info } from 'lucide-react'
import { ActivityHeatmap } from '../components/dashboard/ActivityHeatmap'
import { BookmarkedList } from '../components/dashboard/BookmarkedList'
import { ContinueLearning } from '../components/dashboard/ContinueLearning'
import { DashboardSkeleton } from '../components/dashboard/DashboardSkeleton'
import { GoalsSection } from '../components/dashboard/GoalsSection'
import { SkillsSnapshot } from '../components/dashboard/SkillsSnapshot'
import { StatCards } from '../components/dashboard/StatCards'
import { TodaysFocus } from '../components/dashboard/TodaysFocus'
import { WeeklyHoursChart } from '../components/dashboard/WeeklyHoursChart'
import { Card } from '../components/ui/card'
import { formatLongDate, greetingFor } from '../lib/format'
import { useStudy } from '../store/study-context'

function DashboardError({ onRetry }: { onRetry: () => void }) {
  return (
    <Card className="mx-auto mt-8 max-w-md p-8 text-center sm:mt-16">
      <span className="mx-auto grid size-11 place-items-center rounded-2xl bg-danger-soft text-danger">
        <Info className="size-5" strokeWidth={1.9} aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-[16px] font-semibold tracking-[-0.01em]">
        We couldn&apos;t load your dashboard
      </h2>
      <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
        The mock data source didn&apos;t answer in time. Nothing is lost — give it another go.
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

export function DashboardPage() {
  const { status, dashboard, reload } = useStudy()

  if (!dashboard) {
    if (status === 'error') return <DashboardError onRetry={reload} />
    return <DashboardSkeleton />
  }

  const {
    profile,
    settings,
    focus,
    stats,
    week,
    heatmap,
    continueLearning,
    skills,
    topSkills,
    goals,
    bookmarks,
  } = dashboard

  const remainingTasks = focus.filter((task) => !task.done).length
  const hoursLeft = Math.max(settings.weeklyGoalHours - stats.hoursThisWeek, 0)

  const motivation =
    remainingTasks > 0
      ? `${remainingTasks} small ${remainingTasks === 1 ? 'step' : 'steps'} left today${
          hoursLeft > 0
            ? `, and ${hoursLeft.toFixed(1)}h to your weekly goal.`
            : ' — weekly goal already met.'
        }`
      : 'Everything for today is done. Rest counts as progress too.'

  return (
    <div className="animate-rise">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[12px] font-medium text-muted">
            <CalendarDays className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
            <span>{formatLongDate()}</span>
          </div>
          <h1 className="mt-2.5 text-[28px] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[34px]">
            {greetingFor()}, {profile.firstName}.
          </h1>
          <p className="mt-2 max-w-lg text-[13.5px] leading-relaxed text-ink-soft">{motivation}</p>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 shadow-card">
          <Flame className="size-3.5 text-warning" strokeWidth={2} aria-hidden="true" />
          <span className="text-[12px] font-medium text-ink-soft">{stats.streakDays}-day streak</span>
        </div>
      </header>

      <div className="mt-7 space-y-4 sm:mt-9 sm:space-y-5">
        <StatCards stats={stats} settings={settings} />

        <div className="grid gap-4 sm:gap-5 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <TodaysFocus tasks={focus} skills={skills} />
          </div>
          <WeeklyHoursChart
            week={week}
            dailyGoalHours={settings.dailyGoalHours}
            weeklyGoalHours={settings.weeklyGoalHours}
          />
        </div>

        <div className="grid gap-4 sm:gap-5 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <ContinueLearning items={continueLearning} skills={skills} />
          </div>
          <SkillsSnapshot skills={topSkills} />
        </div>

        <GoalsSection goals={goals} skills={skills} />

        <ActivityHeatmap heatmap={heatmap} />

        <BookmarkedList items={bookmarks} />
      </div>
    </div>
  )
}
