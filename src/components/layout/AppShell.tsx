import { Outlet } from 'react-router-dom'
import { MobileHeader } from './MobileHeader'
import { MobileNav } from './MobileNav'
import { Sidebar } from './Sidebar'

export function AppShell() {
  return (
    <div className="min-h-dvh">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:shadow-lift"
      >
        Skip to content
      </a>

      <Sidebar />

      <div className="lg:pl-[264px]">
        <MobileHeader />
        <main
          id="main"
          className="mx-auto w-full max-w-[1180px] px-4 pb-28 pt-6 sm:px-7 lg:px-10 lg:pb-16 lg:pt-10"
        >
          <Outlet />
        </main>
      </div>

      <MobileNav />
    </div>
  )
}
