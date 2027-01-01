'use client'
import { useEffect } from 'react'
import { Wrench } from 'lucide-react'
import Logo from './Logo'
import ProfilePicker from './ProfilePicker'
import Navbar from './Navbar'
import Petals from './Petals'
import Footer from './Footer'
import Maintenance from './Maintenance'
import Banner from './Banner'
import ContextMenu from './ContextMenu'
import MemeToast from './MemeToast'
import { useAuth } from './AuthProvider'
import { watchAppearance } from '../lib/theme'

function Splash() {
  return (
    <div className="relative z-10 flex min-h-screen items-center justify-center">
      <span className="h-9 w-9 animate-spin rounded-full border-4 border-blossom-500 border-t-transparent modern:hidden" />
      <Logo size={72} title="Loading" className="splash-mark hidden modern:block" />
    </div>
  )
}

export default function AppShell({ children }) {
  const { maintenance, maintenanceReady, authReady, isAdmin, needsProfile, profileLoading, famHint } = useAuth()
  useEffect(watchAppearance, [])

  // Wait (max ~1.5 s, usually instant thanks to the cache) so visitors never see the site flash before the maintenance page.
  if (!maintenanceReady) return <Splash />
  if (maintenance.enabled && !authReady) return <Splash />
  if (maintenance.enabled && !isAdmin) return (<><Petals /><Maintenance /></>)

  // Family accounts: nobody sees the site until a profile is picked ("Who's watching?")
  if (!authReady && famHint) return <Splash />
  if (profileLoading) return <Splash />
  if (needsProfile) return (<><Petals /><ProfilePicker /></>)

  return (
    <>
      <Banner />
      <Navbar />
      <main className="relative z-10 min-h-[70vh]" style={{ paddingTop: 'calc(var(--banner-h, 0px) + var(--nav-h, 3.5rem))' }}>{children}</main>
      <Footer />
      <ContextMenu />
      <MemeToast />
      {maintenance.enabled ? (
        <div className="glass fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium text-amber-300 shadow-xl">
          <Wrench size={13} /> Maintenance mode is ON — only admins can see the site
        </div>
      ) : null}
    </>
  )
}
