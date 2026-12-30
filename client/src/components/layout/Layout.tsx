import { useLocalText } from '@/hooks/useLocalText'
import React, { useEffect, useLayoutEffect, useState } from 'react'
import { Outlet, useLocation, useNavigationType } from 'react-router-dom'
import { PanelLeftOpen } from 'lucide-react'
import { Aurora, ClickSpark } from '@/components/bits'
import { getAuroraStops, useAppearanceStore } from '@/store/useAppearanceStore'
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

  const auroraPreset = useAppearanceStore((s) => s.auroraPreset)
  const hydrateAppearance = useAppearanceStore((s) => s.hydrate)
  const auroraStops = getAuroraStops(auroraPreset)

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
    <ClickSpark
      sparkColor={['#4f8dff', '#9b7bff', '#2dd4a0']}
      sparkSize={8}
      sparkRadius={16}
      sparkCount={7}
      duration={360}
      shape="streak"
      glow={0.35}
      className="relative isolate min-h-dvh overflow-x-clip bg-surface text-foreground"
    >
      {/* Ambient WebGL2 Aurora sky backdrop */}
      <div
        className={`pointer-events-none fixed inset-x-0 top-0 -z-10 h-[70vh] transition-opacity duration-500 ${
          isProblemRoute ? 'opacity-25' : 'opacity-60'
        }`}
        aria-hidden="true"
      >
        <Aurora
          colorStops={auroraStops}
          amplitude={0.9}
          blend={0.6}
          speed={0.5}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(to bottom, transparent 0%, color-mix(in srgb, var(--color-surface) 42%, transparent) 55%, var(--color-surface) 100%)',
          }}
        />
      </div>

      <Navbar
        collapsed={collapsed}
        onToggleSidebar={toggleSidebar}
        onOpenDrawer={() => setIsMobileDrawerOpen(true)}
      />

      {/* Floating reopen button when desktop sidebar is collapsed on non-problem pages */}
      {collapsed && !isProblemRoute && (
        <button
          type="button"
          onClick={toggleSidebar}
          title="Expand sidebar (⌘B)"
          aria-label="Expand sidebar"
          className="glass-card fixed left-3 top-4 z-40 hidden h-9 w-9 place-items-center rounded-full border border-line text-foreground-muted shadow-xl transition-colors hover:border-line-strong hover:text-foreground cursor-pointer active-press lg:grid"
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
            collapsed && !isProblemRoute ? 'lg:pl-11' : 'lg:pl-0'
          } ${
            isProblemRoute
              ? 'pb-[env(safe-area-inset-bottom)] lg:pb-0'
              : 'pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:pb-6'
          }`}
        >
          <div key={location.pathname} className="motion-safe:page-transition">
            <Outlet />
          </div>
        </main>
      </div>
    </ClickSpark>
  )
}
