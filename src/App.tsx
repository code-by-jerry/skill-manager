import { Archive, Bookmark, History, Library, Settings, Sparkles } from 'lucide-react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
import { ComingSoonPage } from './pages/ComingSoonPage'
import { DashboardPage } from './pages/DashboardPage'
import { StudyStoreProvider } from './store/StudyStoreProvider'
import { ThemeProvider } from './store/ThemeProvider'

export default function App() {
  return (
    <ThemeProvider>
      <StudyStoreProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<AppShell />}>
              <Route index element={<DashboardPage />} />

              <Route
                path="learning"
                element={
                  <ComingSoonPage
                    title="My Learning"
                    description="A calm home for everything you're studying — board, list and the filters that keep it honest."
                    icon={Library}
                    points={[
                      'Kanban board with drag and drop between columns',
                      'List view and filters for type, skill and priority',
                      'Bookmark stars and quick status changes',
                    ]}
                  />
                }
              />
              <Route
                path="skills"
                element={
                  <ComingSoonPage
                    title="Skills"
                    description="See each skill as a level, not a to-do — with the hours and milestones behind it."
                    icon={Sparkles}
                    points={[
                      'Skill cards with progress rings and target goals',
                      'Detail page: hours over time and linked items',
                      'Milestone checklists and notes',
                    ]}
                  />
                }
              />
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

              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </StudyStoreProvider>
    </ThemeProvider>
  )
}
