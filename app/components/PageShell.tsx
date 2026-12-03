'use client'

import { Sidebar } from './Sidebar'
import { BottomNav } from './BottomNav'

interface PageShellProps {
  children: React.ReactNode
}

export function PageShell({ children }: PageShellProps) {
  return (
    <div className="flex h-screen overflow-hidden bg-[#F5F2EE]">
      <Sidebar />
      <main id="main-content" className="flex-1 flex flex-col overflow-hidden pb-16 md:pb-0">
        {children}
      </main>
      <BottomNav />
    </div>
  )
}
