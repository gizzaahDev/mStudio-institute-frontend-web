'use client'

import { Navbar } from '@/components/layout/navbar'
import { TeacherIdentityWelcome } from '@/components/layout/teacher-identity-welcome'
import { AppFooter } from '@/components/layout/app-footer'
import { TeacherSidebar } from '@/components/layout/teacher-sidebar'
import { useAuth } from '@/lib/auth-context'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { MessageNotifications } from '@/components/messages/message-notifications'
import { PortalTheme } from '@/components/theme/portal-theme'
import { useAppSettings } from '@/lib/app-settings-context'

export default function TeacherLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { role, isAuthenticated, loading, profile } = useAuth()
  const { settings } = useAppSettings()
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    if (!loading && (!isAuthenticated || (role !== 'teacher' && role !== 'admin'))) {
      router.push('/auth/login/teacher')
    }
  }, [isAuthenticated, role, loading, router])


  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    )
  }

  if (!isAuthenticated || (role !== 'teacher' && role !== 'admin')) {
    return null
  }
  const isInstituteOwner = Array.isArray((profile as { ownerInstituteIds?: string[] } | null)?.ownerInstituteIds) && ((profile as { ownerInstituteIds?: string[] } | null)?.ownerInstituteIds || []).includes(String((profile as { activeInstituteId?: string } | null)?.activeInstituteId || ''))
  if (String((profile as { activeWorkspaceType?: string } | null)?.activeWorkspaceType || '') !== 'institute') {
    router.replace('/auth/login/teacher')
    return null
  }

  const isOwnerDashboard = isInstituteOwner && pathname === '/teacher'

  return (
    <PortalTheme role='teacher'><div className="app-effect-surface h-screen overflow-hidden bg-background">
      <div className="portal-bottom-shade" aria-hidden="true" />
      <MessageNotifications />
      <Navbar />`n      <TeacherIdentityWelcome />
      <div className={settings.header.enabled ? 'mt-16 flex h-[calc(100vh-4rem)]' : 'flex h-screen'}>
        {!isOwnerDashboard && <TeacherSidebar />}
        <div data-portal-scroll className="flex h-full min-w-0 flex-1 flex-col overflow-y-auto">
        <main className="flex-1 p-4 md:p-8">
          {children}
        </main>
        <AppFooter />
        </div>
      </div>
    </div></PortalTheme>
  )
}
