import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { FirebaseConfigError } from './components/auth/FirebaseConfigError'
import { AppShell } from './components/layout/AppShell'
import { MoneyComposer } from './components/money/MoneyComposer'
import { PwaUpdatePrompt } from './components/pwa/PwaUpdatePrompt'
import { Card } from './components/ui/card'
import { ErrorBoundary } from './components/ui/error-boundary'
import { Skeleton } from './components/ui/skeleton'
import { firebaseReady, missingFirebaseEnvKeys } from './lib/firebase'
import { AuthProvider } from './store/AuthProvider'
import { useAuth } from './store/auth-context'
import { ClockProvider } from './store/ClockProvider'
import { ComposerProvider } from './store/ComposerProvider'
import { HomeProvider } from './store/HomeProvider'
import { MoneyProvider } from './store/MoneyProvider'
import { ProjectsProvider } from './store/ProjectsProvider'
import { StudyStoreProvider } from './store/StudyStoreProvider'
import { ThemeProvider } from './store/ThemeProvider'
import { ToastProvider } from './store/ToastProvider'

const LoginPage = lazy(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })))
const HomePage = lazy(() => import('./pages/HomePage').then((m) => ({ default: m.HomePage })))
const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
)
const MyLearningPage = lazy(() =>
  import('./pages/MyLearningPage').then((m) => ({ default: m.MyLearningPage })),
)
const SkillsPage = lazy(() => import('./pages/SkillsPage').then((m) => ({ default: m.SkillsPage })))
const SkillDetailPage = lazy(() =>
  import('./pages/SkillDetailPage').then((m) => ({ default: m.SkillDetailPage })),
)
const BookmarksPage = lazy(() =>
  import('./pages/BookmarksPage').then((m) => ({ default: m.BookmarksPage })),
)
const ArchivePage = lazy(() =>
  import('./pages/ArchivePage').then((m) => ({ default: m.ArchivePage })),
)
const ActivityPage = lazy(() =>
  import('./pages/ActivityPage').then((m) => ({ default: m.ActivityPage })),
)
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
)
const SharePage = lazy(() => import('./pages/SharePage').then((m) => ({ default: m.SharePage })))
const MoneyOverviewPage = lazy(() =>
  import('./pages/money/MoneyOverviewPage').then((m) => ({ default: m.MoneyOverviewPage })),
)
const MoneyTransactionsPage = lazy(() =>
  import('./pages/money/MoneyTransactionsPage').then((m) => ({ default: m.MoneyTransactionsPage })),
)
const MoneyDailyPage = lazy(() =>
  import('./pages/money/MoneyDailyPage').then((m) => ({ default: m.MoneyDailyPage })),
)
const MoneyWeeklyPage = lazy(() =>
  import('./pages/money/MoneyWeeklyPage').then((m) => ({ default: m.MoneyWeeklyPage })),
)
const MoneyMonthlyPage = lazy(() =>
  import('./pages/money/MoneyMonthlyPage').then((m) => ({ default: m.MoneyMonthlyPage })),
)
const MoneyLoansPage = lazy(() =>
  import('./pages/money/MoneyLoansPage').then((m) => ({ default: m.MoneyLoansPage })),
)
const MoneyAccountsPage = lazy(() =>
  import('./pages/money/MoneyAccountsPage').then((m) => ({ default: m.MoneyAccountsPage })),
)
const MoneyRecurringPage = lazy(() =>
  import('./pages/money/MoneyRecurringPage').then((m) => ({ default: m.MoneyRecurringPage })),
)
const MoneyReportsPage = lazy(() =>
  import('./pages/money/MoneyReportsPage').then((m) => ({ default: m.MoneyReportsPage })),
)
const ProjectsPage = lazy(() =>
  import('./pages/projects/ProjectsPage').then((m) => ({ default: m.ProjectsPage })),
)
const ProjectBoardPage = lazy(() =>
  import('./pages/projects/ProjectBoardPage').then((m) => ({ default: m.ProjectBoardPage })),
)
const MyTasksPage = lazy(() =>
  import('./pages/projects/MyTasksPage').then((m) => ({ default: m.MyTasksPage })),
)
const PlannerPage = lazy(() =>
  import('./pages/projects/PlannerPage').then((m) => ({ default: m.PlannerPage })),
)
const TimePage = lazy(() =>
  import('./pages/projects/TimePage').then((m) => ({ default: m.TimePage })),
)
const InboxPage = lazy(() =>
  import('./pages/projects/InboxPage').then((m) => ({ default: m.InboxPage })),
)
const WorkloadPage = lazy(() =>
  import('./pages/projects/WorkloadPage').then((m) => ({ default: m.WorkloadPage })),
)
const ReportsPage = lazy(() =>
  import('./pages/projects/ReportsPage').then((m) => ({ default: m.ReportsPage })),
)

function AuthScreenSkeleton() {
  return (
    <div className="grid min-h-dvh place-items-center bg-canvas px-4">
      <Card className="w-full max-w-[360px] p-6" aria-busy="true" aria-label="Loading page">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="mt-3 h-6 w-44" />
        <Skeleton className="mt-4 h-3 w-full" />
      </Card>
    </div>
  )
}

function RequireAuth() {
  const { user, isFullUser, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return <AuthScreenSkeleton />
  }

  if (!user) {
    const from = `${location.pathname}${location.search}${location.hash}`
    return <Navigate to="/login" replace state={{ from }} />
  }

  if (!isFullUser) {
    return (
      <ToastProvider>
        <ProjectsProvider>
          <Outlet />
        </ProjectsProvider>
      </ToastProvider>
    )
  }

  return (
    <ToastProvider>
      <StudyStoreProvider>
        <ComposerProvider>
          <MoneyProvider>
            <ProjectsProvider>
              <Outlet />
              <MoneyComposer />
            </ProjectsProvider>
          </MoneyProvider>
        </ComposerProvider>
      </StudyStoreProvider>
    </ToastProvider>
  )
}

function RequireFullUser() {
  const { isFullUser } = useAuth()
  if (!isFullUser) {
    return <Navigate to="/projects" replace />
  }
  return <Outlet />
}

function FallbackRedirect() {
  const { isFullUser } = useAuth()
  return <Navigate to={isFullUser ? '/' : '/projects'} replace />
}

export default function App() {
  return (
    <ErrorBoundary variant="app">
      <ThemeProvider>
        <ClockProvider>
          <PwaUpdatePrompt />
          {!firebaseReady ? (
            <FirebaseConfigError missingKeys={missingFirebaseEnvKeys} />
          ) : (
            <BrowserRouter>
              <AuthProvider>
                <Routes>
                  <Route
                    path="/login"
                    element={
                      <Suspense fallback={<AuthScreenSkeleton />}>
                        <LoginPage />
                      </Suspense>
                    }
                  />

                  <Route element={<RequireAuth />}>
                    <Route element={<AppShell />}>
                      <Route element={<RequireFullUser />}>
                        <Route element={<HomeProvider />}>
                          <Route index element={<HomePage />} />
                        </Route>

                        <Route path="study" element={<DashboardPage />} />
                        <Route path="learning" element={<MyLearningPage />} />
                        <Route path="skills" element={<SkillsPage />} />
                        <Route path="skills/:id" element={<SkillDetailPage />} />
                        <Route path="bookmarks" element={<BookmarksPage />} />
                        <Route path="archive" element={<ArchivePage />} />
                        <Route path="activity" element={<ActivityPage />} />
                        <Route path="share" element={<SharePage />} />

                        <Route path="money">
                          <Route index element={<MoneyOverviewPage />} />
                          <Route path="transactions" element={<MoneyTransactionsPage />} />
                          <Route path="daily" element={<MoneyDailyPage />} />
                          <Route path="weekly" element={<MoneyWeeklyPage />} />
                          <Route path="monthly" element={<MoneyMonthlyPage />} />
                          <Route path="accounts" element={<MoneyAccountsPage />} />
                          <Route path="loans" element={<MoneyLoansPage />} />
                          <Route path="recurring" element={<MoneyRecurringPage />} />
                          <Route path="reports" element={<MoneyReportsPage />} />
                        </Route>
                      </Route>

                      <Route path="settings" element={<SettingsPage />} />

                      <Route path="projects">
                        <Route index element={<ProjectsPage />} />
                        <Route path="board" element={<ProjectBoardPage />} />
                        <Route path="tasks" element={<MyTasksPage />} />
                        <Route path="planner" element={<PlannerPage />} />
                        <Route path="time" element={<TimePage />} />
                        <Route path="inbox" element={<InboxPage />} />
                        <Route path="workload" element={<WorkloadPage />} />
                        <Route path="reports" element={<ReportsPage />} />
                      </Route>

                      <Route path="*" element={<FallbackRedirect />} />
                    </Route>
                  </Route>
                </Routes>
              </AuthProvider>
            </BrowserRouter>
          )}
        </ClockProvider>
      </ThemeProvider>
    </ErrorBoundary>
  )
}
