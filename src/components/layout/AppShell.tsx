import { Suspense } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { TimerBar } from '../projects/TimerBar'
import { ErrorBoundary } from '../ui/error-boundary'
import { Skeleton } from '../ui/skeleton'
import { MobileFab } from './MobileFab'
import { MobileHeader } from './MobileHeader'
import { MobileNav } from './MobileNav'
import { Sidebar } from './Sidebar'

function RouteSkeleton() {
  return (
    <div className="animate-fade" aria-busy="true" aria-label="Loading page">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="mt-3 h-8 w-52 max-w-full" />
      <Skeleton className="mt-3 h-3 w-72 max-w-full" />
      <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-28 rounded-card" />
        <Skeleton className="h-28 rounded-card" />
        <Skeleton className="h-28 rounded-card sm:col-span-2 lg:col-span-1" />
      </div>
    </div>
  )
}

export function AppShell() {
  const { pathname } = useLocation()

  return (
    <div className="min-h-dvh overflow-x-clip">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:shadow-lift"
      >
        Skip to content
      </a>

      <Sidebar />

      <div className="min-w-0 lg:pl-[264px]">
        <MobileHeader />
        <TimerBar />
        <main
          id="main"
          className="mx-auto w-full max-w-[1180px] min-w-0 px-4 pb-32 pt-6 sm:px-7 lg:px-10 lg:pb-16 lg:pt-10"
        >
          <ErrorBoundary key={pathname} variant="route">
            <Suspense fallback={<RouteSkeleton />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>

      <MobileFab />
      <MobileNav />
    </div>
  )
}
