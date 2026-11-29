import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
import { ActivityPage } from './pages/ActivityPage'
import { ArchivePage } from './pages/ArchivePage'
import { BookmarksPage } from './pages/BookmarksPage'
import { DashboardPage } from './pages/DashboardPage'
import { HomePage } from './pages/HomePage'
import { MyLearningPage } from './pages/MyLearningPage'
import { SettingsPage } from './pages/SettingsPage'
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
import { HomeProvider } from './store/HomeProvider'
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
