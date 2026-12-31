'use client'

import { useState } from 'react'
import Sidebar from './Sidebar'
import Topbar from './Topbar'
import { NAV_CONFIGS, buildStudentNavSections } from './nav-configs'
import type { UserInfo } from './types'

type Props = {
  user: UserInfo
  pageTitle?: string
  breadcrumb?: { label: string; href?: string }[]
  /** Set when the viewer's role doesn't match the content they're looking
   *  at, e.g. a parent browsing a linked child's student-view screens still
   *  authenticates as 'parent', but the sidebar needs the student nav with
   *  this studentId baked into each href, not the one-link parent nav.
   *  Built HERE (client-side) rather than passed down as a prop, since
   *  NavItem.icon is a component reference — Server Components can't hand
   *  those across the server/client boundary as serialized props. */
  studentPortalId?: string
  children: React.ReactNode
}

export default function DashboardShell({ user, pageTitle, breadcrumb, studentPortalId, children }: Props) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const nav = studentPortalId ? buildStudentNavSections(studentPortalId) : NAV_CONFIGS[user.role] ?? []

  return (
    <div className="glass-ui font-sans">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-neutral-950/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <Sidebar
        nav={nav}
        user={user}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="lg:pl-[17.5rem] flex flex-col min-h-screen">
        <Topbar
          user={user}
          pageTitle={pageTitle}
          breadcrumb={breadcrumb}
          onMenuClick={() => setSidebarOpen(true)}
        />
        <main className="app-text flex-1 p-4 sm:p-6 space-y-6">
          {children}
        </main>
        <footer className="px-6 py-4 text-right">
          <span className="text-[12px] text-neutral-800">
            © {new Date().getFullYear()} JE Academy · Karachi, Pakistan
          </span>
        </footer>
      </div>
    </div>
  )
}
