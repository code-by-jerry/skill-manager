import { Archive, Bookmark, History, Settings } from 'lucide-react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
import { ComingSoonPage } from './pages/ComingSoonPage'
import { DashboardPage } from './pages/DashboardPage'
import { MyLearningPage } from './pages/MyLearningPage'
import { SkillDetailPage } from './pages/SkillDetailPage'
import { SkillsPage } from './pages/SkillsPage'
import { MoneyDailyPage } from './pages/money/MoneyDailyPage'
import { MoneyMonthlyPage } from './pages/money/MoneyMonthlyPage'
import { MoneyOverviewPage } from './pages/money/MoneyOverviewPage'
import { MoneyReportsPage } from './pages/money/MoneyReportsPage'
import { MoneyTransactionsPage } from './pages/money/MoneyTransactionsPage'
import { MoneyWeeklyPage } from './pages/money/MoneyWeeklyPage'
import { ProjectBoardPage } from './pages/projects/ProjectBoardPage'
import { ProjectsPage } from './pages/projects/ProjectsPage'
import { ComposerProvider } from './store/ComposerProvider'
import { MoneyProvider } from './store/MoneyProvider'
import { ProjectsProvider } from './store/ProjectsProvider'
import { StudyStoreProvider } from './store/StudyStoreProvider'
import { ThemeProvider } from './store/ThemeProvider'

export default function App() {
  return (
    <ThemeProvider>
      <StudyStoreProvider>
        <BrowserRouter>
          <ComposerProvider>
            <Routes>
              <Route element={<AppShell />}>
                <Route index element={<DashboardPage />} />

                <Route path="learning" element={<MyLearningPage />} />
                <Route path="skills" element={<SkillsPage />} />
                <Route path="skills/:id" element={<SkillDetailPage />} />
                <Route
                  path="bookmarks"
                  element={
                    <ComingSoonPage
                      title="Bookmarks"
                      description="The good stuff you saved, ready when you have fifteen spare minutes."
                      icon={Bookmark}
                      points={[
                        'Grid and list views with tag filters',
                        'Quick actions: open, move to Up Next, archive, remove',
                        'Your own note beside every saved resource',
                      ]}
                    />
                  }
                />
                <Route
                  path="archive"
                  element={
                    <ComingSoonPage
                      title="Archive"
                      description="A quiet shelf for everything you paused, with an easy way back."
                      icon={Archive}
                      points={[
                        'Archived items with the date they were shelved',
                        'Restore or delete permanently, with confirmation',
                        'Search across older material',
                      ]}
                    />
                  }
                />
                <Route
                  path="activity"
                  element={
                    <ComingSoonPage
                      title="Activity"
                      description="Your learning history, grouped by day — plus a monthly view of how consistent you've been."
                      icon={History}
                      points={[
                        'Day-grouped timeline of sessions and completions',
                        'Calendar month view with study intensity',
                        'A weekly review card that sums it up',
                      ]}
                    />
                  }
                />
                <Route
                  path="settings"
                  element={
                    <ComingSoonPage
                      title="Settings"
                      description="Appearance, daily and weekly goals, and export — the small levers that keep the habit easy."
                      icon={Settings}
                      points={[
                        'Theme toggle, mirrored from the sidebar',
                        'Daily study goal and weekly goal',
                        'Profile and data export placeholders',
                      ]}
                    />
                  }
                />

                <Route path="money" element={<MoneyProvider />}>
                  <Route index element={<MoneyOverviewPage />} />
                  <Route path="transactions" element={<MoneyTransactionsPage />} />
                  <Route path="daily" element={<MoneyDailyPage />} />
                  <Route path="weekly" element={<MoneyWeeklyPage />} />
                  <Route path="monthly" element={<MoneyMonthlyPage />} />
                  <Route path="reports" element={<MoneyReportsPage />} />
                </Route>

                <Route path="projects" element={<ProjectsProvider />}>
                  <Route index element={<ProjectsPage />} />
                  <Route path="board" element={<ProjectBoardPage />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </ComposerProvider>
        </BrowserRouter>
      </StudyStoreProvider>
    </ThemeProvider>
  )
}
