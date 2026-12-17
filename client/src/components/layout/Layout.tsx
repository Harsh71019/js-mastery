import { useLocalText } from '@/hooks/useLocalText'
import React, { useLayoutEffect, useState } from 'react'
import { Outlet, useLocation, useNavigationType } from 'react-router-dom'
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

  useLayoutEffect(() => {
    if (navigationType === 'PUSH') window.scrollTo(0, 0)
  }, [location.pathname, navigationType])

  return (
    <div className="min-h-dvh bg-bg-primary">
      <Navbar
        collapsed={collapsed}
        onToggleSidebar={() => save(collapsed ? 'expanded' : 'collapsed')}
        onOpenDrawer={() => setIsMobileDrawerOpen(true)}
      />
      {!collapsed && <Sidebar />}
      <MobileDrawer
        isOpen={isMobileDrawerOpen}
        onClose={() => setIsMobileDrawerOpen(false)}
      />
      {!isProblemRoute && (
        <MobileTabBar onOpenDrawer={() => setIsMobileDrawerOpen(true)} />
      )}
      <main className={`${collapsed ? '' : 'lg:pl-60'} pt-(--app-header-height) ml-[env(safe-area-inset-left)] mr-[env(safe-area-inset-right)] ${isProblemRoute ? 'pb-0' : 'pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-0'}`}>
        <div key={location.pathname} className="motion-safe:page-transition">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
