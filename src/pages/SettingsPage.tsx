import { Cloud, Target, UserRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import { ThemeToggle } from '../components/layout/ThemeToggle'
import { Badge } from '../components/ui/badge'
import { Card, CardHeader } from '../components/ui/card'
import type { UserProfile, UserSettings } from '../data/types'
import { useAuth } from '../store/auth-context'
import { useComposer } from '../store/composer-context'
import { useStudy } from '../store/study-context'
import { useTheme } from '../store/theme-context'

const fieldClass =
  'mt-1.5 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2 text-[12.5px] text-ink transition-colors duration-200 focus:border-accent focus:bg-surface'

function initialsFor(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '·'
  return `${parts[0][0]}${parts[1]?.[0] ?? ''}`.toUpperCase()
}

function SettingsContent({
  profile,
  settings,
}: {
  profile: UserProfile
  settings: UserSettings
}) {
  const { updateSettings, updateProfile } = useStudy()
  const { notify } = useComposer()
  const { theme } = useTheme()

  const [weeklyGoal, setWeeklyGoal] = useState(String(settings.weeklyGoalHours))
  const [form, setForm] = useState({
    name: profile.name,
    role: profile.role,
    email: profile.email,
  })

  const goalValue = Number(weeklyGoal)
  const goalValid = Number.isFinite(goalValue) && goalValue >= 1 && goalValue <= 40
  const goalDirty = goalValid && goalValue !== settings.weeklyGoalHours

  const nameValid = form.name.trim().length > 0
  const profileDirty =
    form.name.trim() !== profile.name ||
    form.role !== profile.role ||
    form.email !== profile.email

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader
          title="Appearance"
          description={
            theme === 'dark'
              ? 'Dark mode is on. The choice is saved in this browser.'
              : 'Light mode is on. The choice is saved in this browser.'
          }
          action={<ThemeToggle />}
        />
        <p className="px-5 pb-5 pt-3 text-[12px] leading-relaxed text-muted">
          The toggle in the sidebar changes the same setting — this is just a second door to it.
        </p>
      </Card>

      <Card>
        <CardHeader
          title="Weekly study goal"
          description={`Currently ${settings.weeklyGoalHours}h per week. It drives the dashboard percentage and the goal line on the hours chart.`}
        />

        <form
          className="px-5 pb-5 pt-4"
          onSubmit={(event) => {
            event.preventDefault()
            if (!goalDirty) return
            updateSettings({ weeklyGoalHours: goalValue })
            notify(`Weekly goal set to ${goalValue}h.`)
          }}
        >
          <label htmlFor="weekly-goal" className="block text-[11.5px] font-medium text-ink-soft">
            Hours per week
          </label>
          <div className="flex items-center gap-2">
            <input
              id="weekly-goal"
              type="number"
              min={1}
              max={40}
              step={0.5}
              value={weeklyGoal}
              onChange={(event) => setWeeklyGoal(event.target.value)}
              className="mt-1.5 w-24 rounded-xl border border-line bg-canvas/60 px-3 py-2 text-[13px] tabular-nums text-ink transition-colors duration-200 focus:border-accent focus:bg-surface"
            />
            <button
              type="submit"
              disabled={!goalDirty}
              className="mt-1.5 h-9 rounded-xl bg-accent px-4 text-[12.5px] font-semibold text-white transition-all duration-200 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40 dark:text-[#15132e]"
            >
              Save goal
            </button>
          </div>
          {!goalValid ? (
            <p className="mt-2 text-[11px] font-medium text-danger">
              Pick something between 1 and 40 hours.
            </p>
          ) : null}
        </form>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader
          title="Profile"
          description="Shown in the sidebar and the dashboard greeting. Nothing leaves this browser."
        />

        <form
          className="grid gap-3.5 px-5 pb-5 pt-4 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault()
            if (!profileDirty || !nameValid) return
            updateProfile({
              name: form.name.trim(),
              role: form.role.trim(),
              email: form.email.trim(),
            })
            notify('Profile updated.')
          }}
        >
          <div className="flex items-center gap-3 sm:col-span-2">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-soft text-[13px] font-semibold text-accent-ink">
              {initialsFor(form.name)}
            </span>
            <p className="text-[11.5px] leading-relaxed text-muted">
              Your initials are worked out from the name — no upload needed.
            </p>
          </div>

          <div>
            <label htmlFor="profile-name" className="block text-[11.5px] font-medium text-ink-soft">
              Name
            </label>
            <input
              id="profile-name"
              value={form.name}
              onChange={(event) =>
                setForm((current) => ({ ...current, name: event.target.value }))
              }
              autoComplete="name"
              className={fieldClass}
            />
          </div>

          <div>
            <label htmlFor="profile-role" className="block text-[11.5px] font-medium text-ink-soft">
              Role line
            </label>
            <input
              id="profile-role"
              value={form.role}
              onChange={(event) =>
                setForm((current) => ({ ...current, role: event.target.value }))
              }
              placeholder="e.g. Frontend engineer · learning in public"
              className={fieldClass}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="profile-email" className="block text-[11.5px] font-medium text-ink-soft">
              Email
            </label>
            <input
              id="profile-email"
              type="email"
              value={form.email}
              onChange={(event) =>
                setForm((current) => ({ ...current, email: event.target.value }))
              }
              autoComplete="email"
              className={fieldClass}
            />
          </div>

          <div className="flex items-center gap-2 sm:col-span-2">
            {!nameValid ? (
              <p className="text-[11px] font-medium text-danger">A name is needed.</p>
            ) : null}
            <button
              type="submit"
              disabled={!profileDirty || !nameValid}
              className="ml-auto h-9 rounded-xl bg-accent px-4 text-[12.5px] font-semibold text-white transition-all duration-200 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40 dark:text-[#15132e]"
            >
              Save profile
            </button>
          </div>
        </form>
      </Card>
    </div>
  )
}

export function SettingsPage() {
  const { status, dashboard, reload } = useStudy()
  const { user } = useAuth()
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  )

  useEffect(() => {
    const onOnline = () => setOnline(true)
    const onOffline = () => setOnline(false)

    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  if (!dashboard) {
    if (status === 'error') {
      return (
        <Card className="mx-auto mt-8 max-w-md p-8 text-center sm:mt-16">
          <h2 className="text-[16px] font-semibold tracking-[-0.01em]">
            Settings didn&apos;t load
          </h2>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
            Your saved preferences are stored in this browser. Try once more.
          </p>
          <button
            type="button"
            onClick={reload}
            className="mt-5 inline-flex h-9 items-center justify-center rounded-xl bg-accent px-4 text-[13px] font-medium text-white transition-colors duration-200 hover:bg-accent-hover dark:text-[#15132e]"
          >
            Try again
          </button>
        </Card>
      )
    }

    return (
      <div className="animate-fade">
        <div className="h-3 w-24 animate-pulse rounded bg-soft" />
        <div className="mt-3 h-8 w-36 animate-pulse rounded bg-soft" />
        <div className="mt-3 h-3 w-64 max-w-full animate-pulse rounded bg-soft" />
        <div className="mt-7 grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 2 }).map((_, index) => (
            <div key={index} className="h-40 animate-pulse rounded-card bg-soft" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="animate-rise">
      <header>
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
          Study
        </p>
        <h1 className="mt-2 text-[28px] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[32px]">
          Settings
        </h1>
        <p className="mt-2 max-w-md text-[13px] leading-relaxed text-ink-soft">
          Appearance, the goal that keeps the habit honest, and who the workspace belongs to.
        </p>
      </header>

      <div className="mt-7">
        <SettingsContent profile={dashboard.profile} settings={dashboard.settings} />
      </div>

      <Card className="mt-4">
        <CardHeader
          title="Cloud sync"
          description="Money and Projects sync with Cloud Firestore via your Google account."
          action={
            <Badge tone={online ? 'success' : 'warning'}>
              {online ? 'Online' : 'Offline'}
            </Badge>
          }
        />
        <div className="flex items-center gap-2.5 px-5 pb-5 pt-3 text-[12px] text-ink-soft">
          <Cloud className="size-3.5 shrink-0 text-muted" strokeWidth={1.9} aria-hidden="true" />
          <span className="truncate">
            Signed in as <span className="font-medium text-ink">{user?.email ?? 'Unknown'}</span>
          </span>
        </div>
      </Card>

      <div className="mt-4 flex items-start gap-2.5 rounded-card border border-line bg-surface px-4 py-3 text-[11.5px] leading-relaxed text-muted shadow-card">
        <Target className="mt-px size-3.5 shrink-0" strokeWidth={1.9} aria-hidden="true" />
        <p>
          Study items are still saved in this browser under{' '}
          <code className="rounded bg-soft px-1 py-px text-[10.5px]">loop-study-v1</code> until Part 2;
          Money and Projects sync to Firestore under your account.
        </p>
      </div>

      <p className="mt-3 flex items-center gap-1.5 px-1 text-[10.5px] text-muted">
        <UserRound className="size-3" strokeWidth={2} aria-hidden="true" />
        Profile details only change what this workspace shows.
      </p>
    </div>
  )
}
