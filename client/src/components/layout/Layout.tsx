import { useLocalText } from '@/hooks/useLocalText'
import React, { useEffect, useLayoutEffect, useState } from 'react'
import { Outlet, useLocation, useNavigationType } from 'react-router-dom'
import { PanelLeftOpen } from 'lucide-react'
import { useAppearanceStore } from '@/store/useAppearanceStore'
import { Navbar } from './Navbar'
import { Sidebar } from './Sidebar'
import { MobileTabBar } from './MobileTabBar'
import { MobileDrawer } from './MobileDrawer'

export const Layout = (): React.JSX.Element => {
  const { value, save } = useLocalText('js-trainer-sidebar')
  const collapsed = value === 'collapsed'
  const location = useLocation()
  const navigationType = useNavigationType()
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false)
  const isProblemRoute =
    location.pathname.startsWith('/problem/') ||
    location.pathname.startsWith('/mock-interview/')

  const hydrateAppearance = useAppearanceStore((s) => s.hydrate)

  const toggleSidebar = (): void => save(collapsed ? 'expanded' : 'collapsed')

  useEffect(() => {
    hydrateAppearance()
  }, [hydrateAppearance])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        save(collapsed ? 'expanded' : 'collapsed')
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [collapsed, save])

  useLayoutEffect(() => {
    if (navigationType === 'PUSH') window.scrollTo(0, 0)
  }, [location.pathname, navigationType])

  return (
    <div
      className="min-h-dvh overflow-x-clip bg-surface text-foreground"
      style={
        {
          '--app-header-height': 'calc(3.25rem + env(safe-area-inset-top))',
        } as React.CSSProperties
      }
    >
      <Navbar
        collapsed={collapsed}
        onToggleSidebar={toggleSidebar}
        onOpenDrawer={() => setIsMobileDrawerOpen(true)}
      />

      {/* Reopen button when desktop sidebar is collapsed on non-problem pages */}
      {collapsed && !isProblemRoute && (
        <button
          type="button"
          onClick={toggleSidebar}
          title="Expand sidebar (⌘B)"
          aria-label="Expand sidebar"
          className="fixed left-3 top-3 z-40 hidden h-9 w-9 place-items-center rounded-lg border border-line bg-surface-elevated text-foreground-muted transition-colors hover:border-line-strong hover:text-foreground cursor-pointer lg:grid"
        >
          <PanelLeftOpen size={15} />
        </button>
      )}

      <MobileDrawer
        isOpen={isMobileDrawerOpen}
        onClose={() => setIsMobileDrawerOpen(false)}
      />

      {!isProblemRoute && (
        <MobileTabBar onOpenDrawer={() => setIsMobileDrawerOpen(true)} />
      )}

      <div
        className={`flex min-h-dvh w-full pt-(--app-header-height) ${
          isProblemRoute ? '' : 'lg:pt-0'
        }`}
      >
        {!collapsed && (
          <Sidebar hasTopBar={isProblemRoute} onCollapse={toggleSidebar} />
        )}

        <main
          className={`min-w-0 flex-1 pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] ${
            collapsed && !isProblemRoute ? 'lg:pl-12' : 'lg:pl-0'
          } ${
            isProblemRoute
              ? 'pb-[env(safe-area-inset-bottom)] lg:pb-0'
              : 'pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-6'
          }`}
        >
          <div key={location.pathname}>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
