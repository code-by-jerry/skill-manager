import { Navigate, useLocation } from 'react-router-dom'
import { ThemeToggle } from '../components/layout/ThemeToggle'
import { Card } from '../components/ui/card'
import { Skeleton } from '../components/ui/skeleton'
import { useAuth } from '../store/auth-context'

function GoogleMark() {
  return (
    <svg className="size-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  )
}

function redirectTarget(state: unknown): string {
  if (typeof state !== 'object' || state === null || !('from' in state)) return '/'
  const from = (state as { from?: unknown }).from
  if (typeof from !== 'string' || !from.startsWith('/') || from.startsWith('/login')) return '/'
  return from
}

export function LoginPage() {
  const { user, isFullUser, loading, signingIn, authError, signInWithGoogle } = useAuth()
  const location = useLocation()
  const rawDestination = redirectTarget(location.state)
  const destination =
    !isFullUser && rawDestination === '/' ? '/projects' : rawDestination

  if (!loading && user) {
    return <Navigate to={destination} replace />
  }

  return (
    <div className="relative flex min-h-dvh flex-col justify-between bg-canvas px-4 py-6 sm:px-6">
      <div className="mx-auto flex w-full max-w-[420px] items-center justify-between">
        <div className="inline-flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-[11px] bg-accent text-[13px] font-semibold tracking-[-0.02em] text-white shadow-card dark:text-[#15132e]">
            DJ
          </span>
          <span className="text-[15px] font-semibold tracking-[-0.02em] text-ink">Daily Jam</span>
        </div>
        <ThemeToggle />
      </div>

      <main className="mx-auto my-auto w-full max-w-[420px] py-8">
        <Card className="animate-rise p-6 sm:p-7">
          {loading ? (
            <div aria-busy="true" aria-label="Checking session">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="mt-3 h-7 w-48" />
              <Skeleton className="mt-2.5 h-3.5 w-full" />
              <Skeleton className="mt-6 h-11 w-full rounded-xl" />
            </div>
          ) : (
            <>
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
                Personal workspace
              </p>
              <h1 className="mt-2 text-[24px] font-semibold leading-[1.15] tracking-[-0.03em] text-ink">
                Sign in to Daily Jam
              </h1>
              <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">
                Study, money and projects in one calm place. Access is limited to allow-listed
                Google accounts.
              </p>

              {authError ? (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-[12.5px] leading-relaxed text-danger"
                >
                  {authError}
                </div>
              ) : null}

              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                disabled={signingIn}
                className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-line bg-surface px-4 text-[13.5px] font-semibold text-ink shadow-card transition-all duration-200 hover:border-line-strong hover:bg-soft/60 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <GoogleMark />
                <span>{signingIn ? 'Opening Google sign-in…' : 'Continue with Google'}</span>
              </button>
            </>
          )}
        </Card>
      </main>

      <p className="mx-auto w-full max-w-[420px] text-center text-[11px] text-muted">
        Google sign-in only · your browser data stays intact
      </p>
    </div>
  )
}
