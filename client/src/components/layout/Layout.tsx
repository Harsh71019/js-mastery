import { useLocalText } from '@/hooks/useLocalText'
import React, { useEffect, useLayoutEffect, useState } from 'react'
import { Outlet, useLocation, useNavigationType } from 'react-router-dom'
import { Aurora, ClickSpark } from '@/components/bits'
import { ErrorBoundary } from '@/components/ui/ErrorBoundary'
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
  const isProblemRoute = location.pathname.startsWith('/problem/')

  const auroraPreset = useAppearanceStore((s) => s.auroraPreset)
  const hydrateAppearance = useAppearanceStore((s) => s.hydrate)
  const auroraStops = getAuroraStops(auroraPreset)

  useEffect(() => {
    hydrateAppearance()
  }, [hydrateAppearance])

  useLayoutEffect(() => {
    if (navigationType === 'PUSH') window.scrollTo(0, 0)
  }, [location.pathname, navigationType])

  const hideSidebarCompletely = isProblemRoute && collapsed

  return (
    <ClickSpark
      sparkColor={['#4f8dff', '#9b7bff', '#2dd4a0']}
      sparkSize={8}
      sparkRadius={16}
      sparkCount={7}
      duration={360}
      shape="streak"
      glow={0.35}
      disabled={isProblemRoute}
      className="relative isolate min-h-dvh overflow-x-clip bg-surface text-foreground"
    >
      {/* Ambient WebGL2 Aurora sky backdrop — unmounted on problem workspace to keep coding GPU-free */}
      {!isProblemRoute && (
        <div
          className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[70vh] opacity-60 transition-opacity duration-500"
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
      )}

      <Navbar
        collapsed={collapsed}
        onToggleSidebar={() => save(collapsed ? 'expanded' : 'collapsed')}
        onOpenDrawer={() => setIsMobileDrawerOpen(true)}
      />

      <MobileDrawer
        isOpen={isMobileDrawerOpen}
        onClose={() => setIsMobileDrawerOpen(false)}
      />

      {!isProblemRoute && (
        <MobileTabBar
          moreOpen={isMobileDrawerOpen}
          onOpenDrawer={() => setIsMobileDrawerOpen(true)}
        />
      )}

      <div className="flex min-h-dvh w-full pt-(--app-header-height)">
        {!hideSidebarCompletely && (
          <Sidebar
            compact={collapsed}
            onToggleCompact={() => save(collapsed ? 'expanded' : 'collapsed')}
          />
        )}

        <main
          className={`min-w-0 flex-1 ml-[env(safe-area-inset-left)] mr-[env(safe-area-inset-right)] ${
            isProblemRoute
              ? 'pb-0'
              : 'pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:pb-6'
          }`}
        >
          <div key={location.pathname} className="motion-safe:page-transition">
            <ErrorBoundary resetKey={location.pathname}>
              <Outlet />
            </ErrorBoundary>
          </div>
        </main>
      </div>
    </ClickSpark>
  )
}
