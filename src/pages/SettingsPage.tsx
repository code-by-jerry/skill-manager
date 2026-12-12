import { Cloud, LogOut, Target, UserRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import { ThemeToggle } from '../components/layout/ThemeToggle'
import { UserAvatar } from '../components/layout/UserAvatar'
import { DataToolsSection } from '../components/settings/DataToolsSection'
import { WorkspaceAdminsSection } from '../components/settings/WorkspaceAdminsSection'
import { Badge } from '../components/ui/badge'
import { Card, CardHeader } from '../components/ui/card'
import type { UserProfile, UserSettings } from '../data/types'
import { useAuth } from '../store/auth-context'
import { useTheme } from '../store/theme-context'
import { useOptionalStudy, useStudy } from '../store/study-context'
import { useToast } from '../store/toast-context'

const fieldClass =
  'mt-1.5 w-full rounded-xl border border-line bg-canvas/60 px-3 py-2 text-[12.5px] text-ink transition-colors duration-200 focus:border-accent focus:bg-surface'

function SettingsContent({
  profile,
  settings,
  photoURL,
}: {
  profile: UserProfile
  settings: UserSettings
  photoURL?: string | null
}) {
  const { updateSettings } = useStudy()
  const { notify } = useToast()
  const { theme } = useTheme()

  const [weeklyGoal, setWeeklyGoal] = useState(String(settings.weeklyGoalHours))
  const [role, setRole] = useState(settings.role ?? '')

  const goalValue = Number(weeklyGoal)
  const goalValid = Number.isFinite(goalValue) && goalValue >= 1 && goalValue <= 40
  const goalDirty = goalValid && goalValue !== settings.weeklyGoalHours

  const roleDirty = role.trim() !== (settings.role ?? '').trim()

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
          description="Name and email come from your Google account. Add an optional role line saved to your settings."
        />

        <form
          className="grid gap-3.5 px-5 pb-5 pt-4 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault()
            if (!roleDirty) return
            updateSettings({ role: role.trim() })
            notify('Role updated.')
          }}
        >
          <div className="flex items-center gap-3 sm:col-span-2">
            <UserAvatar
              name={profile.name}
              email={profile.email}
              photoURL={photoURL}
              className="size-11 text-[13px]"
            />
            <div className="min-w-0">
              <p className="truncate text-[13.5px] font-medium text-ink">{profile.name}</p>
              <p className="truncate text-[11.5px] text-muted">{profile.email}</p>
            </div>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="profile-role" className="block text-[11.5px] font-medium text-ink-soft">
              Role line (optional)
            </label>
            <input
              id="profile-role"
              value={role}
              onChange={(event) => setRole(event.target.value)}
              placeholder="e.g. Frontend engineer · learning in public"
              className={fieldClass}
            />
          </div>

          <div className="flex items-center gap-2 sm:col-span-2">
            <button
              type="submit"
              disabled={!roleDirty}
              className="ml-auto h-9 rounded-xl bg-accent px-4 text-[12.5px] font-semibold text-white transition-all duration-200 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40 dark:text-[#15132e]"
            >
              Save role
            </button>
          </div>
        </form>
      </Card>
    </div>
  )
}

export function SettingsPage() {
  const { user, isFullUser, signOut } = useAuth()
  const study = useOptionalStudy()
  const { theme } = useTheme()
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

  if (!isFullUser) {
    const displayName = user?.displayName?.trim() || user?.email || 'Invited member'

    return (
      <div className="animate-rise">
        <header>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
            Workspace
          </p>
          <h1 className="mt-2 text-[28px] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[32px]">
            Settings
          </h1>
          <p className="mt-2 max-w-md text-[13px] leading-relaxed text-ink-soft">
            Appearance, account details, and cloud sync for shared projects.
          </p>
        </header>

        <div className="mt-7 grid gap-4 lg:grid-cols-2">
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
              title="Profile"
              description="Signed in as an invited project collaborator."
            />
            <div className="flex items-center gap-3 px-5 pb-5 pt-4">
              <UserAvatar
                name={displayName}
                email={user?.email}
                photoURL={user?.photoURL}
                className="size-11 text-[13px]"
              />
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-medium text-ink">{displayName}</p>
                <p className="truncate text-[11.5px] text-muted">{user?.email ?? ''}</p>
                <Badge tone="neutral" className="mt-1.5">
                  Projects access only
                </Badge>
              </div>
            </div>
          </Card>
        </div>

        <Card className="mt-4">
          <CardHeader
            title="Cloud sync"
            description="Shared projects sync with Cloud Firestore via your Google account."
            action={
              <Badge tone={online ? 'success' : 'warning'}>
                {online ? 'Online' : 'Offline'}
              </Badge>
            }
          />
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-5 pt-3 text-[12px] text-ink-soft">
            <div className="flex min-w-0 items-center gap-2.5">
              <Cloud className="size-3.5 shrink-0 text-muted" strokeWidth={1.9} aria-hidden="true" />
              <span className="truncate">
                Signed in as <span className="font-medium text-ink">{user?.email ?? 'Unknown'}</span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-[12px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
            >
              <LogOut className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
              Sign out
            </button>
          </div>
        </Card>

        <div className="mt-4 flex items-start gap-2.5 rounded-card border border-line bg-surface px-4 py-3 text-[11.5px] leading-relaxed text-muted shadow-card">
          <Target className="mt-px size-3.5 shrink-0" strokeWidth={1.9} aria-hidden="true" />
          <p>
            You have access to Projects shared with your Google account. Study, Money, and full-account
            data tools are available only to workspace owners.
          </p>
        </div>
      </div>
    )
  }

  const status = study?.status ?? 'loading'
  const dashboard = study?.dashboard ?? null
  const reload = study?.reload ?? (() => {})

  if (!dashboard) {
    if (status === 'error') {
      return (
        <Card className="mx-auto mt-8 max-w-md p-8 text-center sm:mt-16">
          <h2 className="text-[16px] font-semibold tracking-[-0.01em]">
            Settings didn&apos;t load
          </h2>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
            Could not reach your cloud settings. Try once more.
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
          Workspace
        </p>
        <h1 className="mt-2 text-[28px] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[32px]">
          Settings
        </h1>
        <p className="mt-2 max-w-md text-[13px] leading-relaxed text-ink-soft">
          Appearance, weekly study goal, account role, cloud sync, and data tools.
        </p>
      </header>

      <div className="mt-7">
        <SettingsContent
          profile={dashboard.profile}
          settings={dashboard.settings}
          photoURL={user?.photoURL}
        />
      </div>

      <Card className="mt-4">
        <CardHeader
          title="Cloud sync"
          description="Projects, Money and Study sync with Cloud Firestore via your Google account."
          action={
            <Badge tone={online ? 'success' : 'warning'}>
              {online ? 'Online' : 'Offline'}
            </Badge>
          }
        />
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-5 pt-3 text-[12px] text-ink-soft">
          <div className="flex min-w-0 items-center gap-2.5">
            <Cloud className="size-3.5 shrink-0 text-muted" strokeWidth={1.9} aria-hidden="true" />
            <span className="truncate">
              Signed in as <span className="font-medium text-ink">{user?.email ?? 'Unknown'}</span>
            </span>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-[12px] font-medium text-ink-soft transition-colors hover:bg-soft hover:text-ink"
          >
            <LogOut className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
            Sign out
          </button>
        </div>
      </Card>

      <WorkspaceAdminsSection />

      <DataToolsSection />

      <div className="mt-4 flex items-start gap-2.5 rounded-card border border-line bg-surface px-4 py-3 text-[11.5px] leading-relaxed text-muted shadow-card">
        <Target className="mt-px size-3.5 shrink-0" strokeWidth={1.9} aria-hidden="true" />
        <p>
          All workspace data syncs to Cloud Firestore under your account. Theme preference stays in{' '}
          <code className="rounded bg-soft px-1 py-px text-[10.5px]">loop-theme</code> in this
          browser.
        </p>
      </div>

      <p className="mt-3 flex items-center gap-1.5 px-1 text-[10.5px] text-muted">
        <UserRound className="size-3" strokeWidth={2} aria-hidden="true" />
        Name and email are read from Google Sign-In.
      </p>
    </div>
  )
}
