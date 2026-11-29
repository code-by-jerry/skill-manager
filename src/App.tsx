import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { FirebaseConfigError } from './components/auth/FirebaseConfigError'
import { AppShell } from './components/layout/AppShell'
import { MoneyComposer } from './components/money/MoneyComposer'
import { PwaUpdatePrompt } from './components/pwa/PwaUpdatePrompt'
import { Card } from './components/ui/card'
import { Skeleton } from './components/ui/skeleton'
import { firebaseReady, missingFirebaseEnvKeys } from './lib/firebase'
import { ActivityPage } from './pages/ActivityPage'
import { ArchivePage } from './pages/ArchivePage'
import { BookmarksPage } from './pages/BookmarksPage'
import { DashboardPage } from './pages/DashboardPage'
import { HomePage } from './pages/HomePage'
import { LoginPage } from './pages/LoginPage'
import { MyLearningPage } from './pages/MyLearningPage'
import { SettingsPage } from './pages/SettingsPage'
import { SharePage } from './pages/SharePage'
import { SkillDetailPage } from './pages/SkillDetailPage'
import { SkillsPage } from './pages/SkillsPage'
import { MoneyDailyPage } from './pages/money/MoneyDailyPage'
import { MoneyLoansPage } from './pages/money/MoneyLoansPage'
import { MoneyMonthlyPage } from './pages/money/MoneyMonthlyPage'
import { MoneyOverviewPage } from './pages/money/MoneyOverviewPage'
import { MoneyRecurringPage } from './pages/money/MoneyRecurringPage'
import { MoneyReportsPage } from './pages/money/MoneyReportsPage'
import { MoneyTransactionsPage } from './pages/money/MoneyTransactionsPage'
import { MoneyWeeklyPage } from './pages/money/MoneyWeeklyPage'
import { ProjectBoardPage } from './pages/projects/ProjectBoardPage'
import { ProjectsPage } from './pages/projects/ProjectsPage'
import { AuthProvider } from './store/AuthProvider'
import { useAuth } from './store/auth-context'
import { ComposerProvider } from './store/ComposerProvider'
import { HomeProvider } from './store/HomeProvider'
import { MoneyProvider } from './store/MoneyProvider'
import { ProjectsProvider } from './store/ProjectsProvider'
import { StudyStoreProvider } from './store/StudyStoreProvider'
import { ThemeProvider } from './store/ThemeProvider'
import { ToastProvider } from './store/ToastProvider'

function RequireAuth() {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="grid min-h-dvh place-items-center bg-canvas px-4">
        <Card className="w-full max-w-[360px] p-6" aria-busy="true" aria-label="Loading session">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-3 h-6 w-44" />
          <Skeleton className="mt-4 h-3 w-full" />
        </Card>
      </div>
    )
  }

  if (!user) {
    const from = `${location.pathname}${location.search}${location.hash}`
    return <Navigate to="/login" replace state={{ from }} />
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

export default function App() {
  return (
    <ThemeProvider>
      <PwaUpdatePrompt />
      {!firebaseReady ? (
        <FirebaseConfigError missingKeys={missingFirebaseEnvKeys} />
      ) : (
        <BrowserRouter>
          <AuthProvider>
            <Routes>
              <Route path="/login" element={<LoginPage />} />

              <Route element={<RequireAuth />}>
                <Route element={<AppShell />}>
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
                  <Route path="settings" element={<SettingsPage />} />
                  <Route path="share" element={<SharePage />} />

                  <Route path="money">
                    <Route index element={<MoneyOverviewPage />} />
                    <Route path="transactions" element={<MoneyTransactionsPage />} />
                    <Route path="daily" element={<MoneyDailyPage />} />
                    <Route path="weekly" element={<MoneyWeeklyPage />} />
                    <Route path="monthly" element={<MoneyMonthlyPage />} />
                    <Route path="loans" element={<MoneyLoansPage />} />
                    <Route path="recurring" element={<MoneyRecurringPage />} />
                    <Route path="reports" element={<MoneyReportsPage />} />
                  </Route>

                  <Route path="projects">
                    <Route index element={<ProjectsPage />} />
                    <Route path="board" element={<ProjectBoardPage />} />
                  </Route>

                  <Route path="*" element={<Navigate to="/" replace />} />
                </Route>
              </Route>
            </Routes>
          </AuthProvider>
        </BrowserRouter>
      )}
    </ThemeProvider>
  )
}
