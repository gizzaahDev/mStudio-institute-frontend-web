'use client'

import Link from 'next/link'
import { useAuth } from '@/lib/auth-context'
import { useTheme } from '@/lib/theme-context'
import { Button } from '@/components/ui/button'
import { Bell, Building2, ChevronDown, LogOut, Menu, Moon, Sun, Settings } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useAppSettings } from '@/lib/app-settings-context'
import { SecurityInfo } from '@/components/layout/security-info'
import { LanguageSwitcher, useLanguage } from '@/lib/language-context'
import { createWorkspaceHandoffLink, listConversations, listMyInstituteInvitations, respondToInstituteInvitation, type ConversationSummary, type InstituteInvitation } from '@/lib/backend-api'

export function Navbar() {
  const { user, logout, role, profile } = useAuth()
  const { theme, setTheme, isDarkMode } = useTheme()
  const { settings, label } = useAppSettings()
  const { translate } = useLanguage()
  const [isOpen, setIsOpen] = useState(false)
  const [now, setNow] = useState(() => new Date())
  const [teacherNotificationsOpen, setTeacherNotificationsOpen] = useState(false)
  const [latestStudentMessages, setLatestStudentMessages] = useState<ConversationSummary[]>([])
  const [lastSeenMessagesAt, setLastSeenMessagesAt] = useState(0)
  const [leavingInstitute, setLeavingInstitute] = useState(false)
  const [instituteInvitations, setInstituteInvitations] = useState<InstituteInvitation[]>([])
  const [ownerMenuOpen, setOwnerMenuOpen] = useState(false)

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  useEffect(() => {
    if (!user || role !== 'teacher') return
    const key = 'magical-ict:teacher-message-seen:' + user.uid
    setLastSeenMessagesAt(Number(sessionStorage.getItem(key) || 0))
    let active = true
    const load = async () => {
      try { const [conversationData, invitationData] = await Promise.all([listConversations(), listMyInstituteInvitations()]); if (active) { setLatestStudentMessages(conversationData.conversations.filter((item) => item.lastMessageSenderUid && item.lastMessageSenderUid !== user.uid)); setInstituteInvitations(invitationData.invitations) } } catch { /* Retry next cycle. */ }
    }
    void load(); const timer = window.setInterval(() => void load(), 12000)
    return () => { active = false; window.clearInterval(timer) }
  }, [user?.uid, role])

  const handleLogout = async () => {
    await logout()
  }
  const exitInstitute = async () => {
    const uid = String(profile?.uid || profile?.id || '')
    if (!uid) return
    setLeavingInstitute(true)
    try { const { token } = await createWorkspaceHandoffLink('solo:' + uid); window.location.assign('http://localhost:3001/auth/workspace-switch#token=' + encodeURIComponent(token)) } catch { setLeavingInstitute(false) }
  }

  if (!user) return null
  if (!settings.header.enabled) return null

  const greeting = translate(now.getHours() < 12 ? 'Good morning' : now.getHours() < 18 ? 'Good afternoon' : 'Good evening')
  const studentIndex = (profile as (typeof profile & { indexNumber?: string }) | null)?.indexNumber || profile?.studentId || 'Not assigned'
  const displayName = profile?.firstName || profile?.displayName || user.displayName || (role === 'admin' ? 'Administrator' : role === 'teacher' ? 'Teacher' : 'Student')
  const roleLabel = role === 'admin' ? 'Administrator' : role === 'teacher' ? 'Teacher' : 'Student'
  const headerName = (role === 'teacher' || role === 'student') ? String((profile as { activeInstituteName?: string; instituteName?: string } | null)?.activeInstituteName || (profile as { instituteName?: string } | null)?.instituteName || settings.appName) : settings.appName
  const unreadStudentMessages = latestStudentMessages.filter((item) => new Date(item.lastMessageAt || 0).getTime() > lastSeenMessagesAt)
  const notificationCount = unreadStudentMessages.length + instituteInvitations.length
  const isInstituteOwner = Array.isArray((profile as { ownerInstituteIds?: string[] } | null)?.ownerInstituteIds) && ((profile as { ownerInstituteIds?: string[] } | null)?.ownerInstituteIds || []).includes(String((profile as { activeInstituteId?: string } | null)?.activeInstituteId || ''))
  const respondInvitation = async (invitation: InstituteInvitation, accept: boolean) => { try { await respondToInstituteInvitation(invitation.id, accept); setInstituteInvitations((current) => current.filter((item) => item.id !== invitation.id)); if (accept) window.location.assign('/teacher/institute-owner') } catch { /* Leave the invitation visible if the request fails. */ } }

  const getDashboardLink = () => {
    switch (role) {
      case 'admin':
        return '/admin'
      case 'teacher':
        return '/teacher'
      case 'student':
        return '/student'
      case 'parent':
        return '/parent'
      default:
        return '/student'
    }
  }

  const mobileLinks: Array<[string, string, string]> = role === 'admin' ? [['dashboard', label('admin', 'dashboard', 'Dashboard'), '/admin'], ['students', label('admin', 'students', 'Students'), '/admin/students'], ['approvals', label('admin', 'approvals', 'Approvals'), '/admin/approvals'], ['accounts', label('admin', 'accounts', 'Admin Accounts'), '/admin/accounts'], ['curriculum', label('admin', 'curriculum', 'Curriculum'), '/admin/curriculum'], ['reports', label('admin', 'reports', 'Reports'), '/admin/reports'], ['dashboardContent', label('admin', 'dashboardContent', 'Quotes & Notices'), '/admin/dashboard-content'], ['messages', label('admin', 'messages', 'Messages'), '/admin/messages'], ['calendar', label('admin', 'calendar', 'Calendar'), '/calendar'], ['payments', label('admin', 'payments', 'Payments'), '/admin/payments'], ['subscriptions', label('admin', 'subscriptions', 'Institute Subscriptions'), '/admin/subscriptions'], ['organization', label('admin', 'organization', 'Teachers & Institutes'), '/admin/organization'], ['appSettings', label('admin', 'appSettings', 'App Configuration'), '/admin/app-settings'], ['settings', label('admin', 'settings', 'Settings'), '/settings']] : role === 'teacher' ? [['dashboard', label('teacher', 'dashboard', 'Dashboard'), '/teacher'], ['classes', label('teacher', 'classes', 'Classes'), '/teacher/classes'], ['manageBatches', label('teacher', 'manageBatches', 'Manage Batches'), '/teacher/manage-batches'], ['students', label('teacher', 'students', 'Students'), '/teacher/students'], ['attendance', label('teacher', 'attendance', 'Attendance'), '/teacher/attendance'], ['scan', 'QR & Quick Update', '/teacher/scan'], ['curriculum', label('teacher', 'curriculum', 'Curriculum'), '/teacher/curriculum'], ['assignments', label('teacher', 'assignments', 'Assignments'), '/teacher/assignments'], ['messages', label('teacher', 'messages', 'Messages'), '/teacher/messages'], ['reports', label('teacher', 'reports', 'Reports'), '/teacher/reports'], ['dashboardContent', label('teacher', 'dashboardContent', 'Quotes & Notices'), '/teacher/dashboard-content'], ['calendar', label('teacher', 'calendar', 'Calendar'), '/calendar'], ['payments', label('teacher', 'payments', 'Payments'), '/teacher/payments'], ['organization', label('teacher', 'organization', 'Profile & Institutes'), '/teacher/organization'], ['instituteOwner', label('teacher', 'instituteOwner', 'Institute Owner'), '/teacher/institute-owner'], ['settings', label('teacher', 'settings', 'Settings'), '/settings']] : [['dashboard', label('student', 'dashboard', 'Dashboard'), '/student'], ['reception', label('student', 'reception', 'Reception'), '/student/reception'], ['space', label('student', 'space', settings.spaceName), '/student/space'], ['progress', label('student', 'progress', 'Progress & Grades'), '/student/progress'], ['attendance', label('student', 'attendance', 'Attendance'), '/student/attendance'], ['assignments', label('student', 'assignments', 'Assignments'), '/student/assignments'], ['messages', label('student', 'messages', 'Messages'), '/student/messages'], ['calendar', label('student', 'calendar', 'Calendar'), '/calendar'], ['profile', label('student', 'profile', 'My Profile'), '/student/profile'], ['settings', label('student', 'settings', 'Settings'), '/settings']]
  const calendarPath = role === 'admin' ? '/admin/calendar' : role === 'teacher' ? '/teacher/calendar' : '/student/calendar'
  const assignmentMobileLink: [string, string, string] | null = role === 'admin' ? ['assignments', label('admin', 'assignments', 'Assignments'), '/admin/assignments'] : null
  const mobileOrder = role === 'student' ? settings.navigationOrder.student : role === 'teacher' ? settings.navigationOrder.teacher : settings.navigationOrder.admin
  const resolvedMobileLinks = [...mobileLinks, ...(assignmentMobileLink ? [assignmentMobileLink] : [])]
    .filter(([key]) => role === 'student' ? settings.sidebarVisibility.student[key] !== false : role === 'teacher' ? settings.sidebarVisibility.teacher[key] !== false : settings.sidebarVisibility.admin[key] !== false)
    .sort((left, right) => { const a = mobileOrder.indexOf(left[0]); const b = mobileOrder.indexOf(right[0]); return (a < 0 ? 999 : a) - (b < 0 ? 999 : b) })
    .map(([, itemLabel, href]) => [itemLabel, href === '/calendar' ? calendarPath : href])

  return (
    <nav className="app-header fixed inset-x-0 top-0 z-50 border-b border-border backdrop-blur">
      <div className="w-full px-4 sm:px-6">
        <div className="grid h-16 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
          {/* Logo */}
          <Link href={getDashboardLink()} className="min-w-0 justify-self-start flex items-center gap-2">
            {settings.header.showLogo && (settings.logoUrl ? <img src={settings.logoUrl} alt={headerName + ' logo'} className="h-8 w-8 rounded-lg object-contain" /> : <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold">{headerName.charAt(0).toUpperCase()}</div>)}
            {settings.header.showAppName && <span className="hidden text-lg font-semibold sm:inline">
              {headerName}
            </span>}
          </Link>

          {settings.header.showGreeting && <div className="hidden min-w-0 justify-self-center px-4 text-center lg:block"><p className="truncate text-sm font-medium">{greeting}, {displayName}</p><p className="whitespace-nowrap text-xs opacity-75">{role === 'student' ? `Index: ${studentIndex} - ` : `${roleLabel} - `}{now.toLocaleDateString()} - {now.toLocaleTimeString()}</p></div>}

          {/* Desktop Navigation */}
          <div className="hidden items-center gap-4 justify-self-end md:flex">
            {isInstituteOwner && <div className='relative'><Button variant='outline' size='sm' onClick={() => setOwnerMenuOpen((value) => !value)} className='gap-1'>Institute menu<ChevronDown className='h-4 w-4' /></Button>{ownerMenuOpen && <div className='absolute right-0 top-11 z-[60] w-52 rounded-xl border bg-popover p-2 shadow-xl'><Link href='/teacher/manage-institute' onClick={() => setOwnerMenuOpen(false)}><Button variant='ghost' className='w-full justify-start'>Manage institute</Button></Link><Link href='/teacher/organization' onClick={() => setOwnerMenuOpen(false)}><Button variant='ghost' className='w-full justify-start'>My profile</Button></Link></div>}</div>}
            {String((profile as { activeWorkspaceType?: string } | null)?.activeWorkspaceType || '') === 'institute' && <Button variant='outline' size='sm' disabled={leavingInstitute} onClick={() => void exitInstitute()} className='gap-2'><Building2 className='h-4 w-4' />{leavingInstitute ? 'Returning...' : 'Exit Institute'}</Button>}
            {role === 'teacher' && <div className='relative'><Button variant='ghost' size='icon' onClick={() => { const seen = Date.now(); setLastSeenMessagesAt(seen); sessionStorage.setItem('magical-ict:teacher-message-seen:' + user.uid, String(seen)); setTeacherNotificationsOpen((value) => !value) }} aria-label='Student message notifications'><Bell className='h-4 w-4' />{notificationCount > 0 && <span className='absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] text-destructive-foreground'>{notificationCount > 9 ? '9+' : notificationCount}</span>}</Button>{teacherNotificationsOpen && <div className='absolute right-0 top-11 z-[60] w-80 rounded-xl border bg-popover p-3 text-popover-foreground shadow-xl'><p className='font-semibold'>Notifications</p>{instituteInvitations.length > 0 && <div className='mt-2 space-y-2'>{instituteInvitations.map((invitation) => <div key={invitation.id} className='rounded-lg border border-primary/40 p-3 text-sm'><p className='font-medium'>Institute invitation</p><p className='mt-1 text-muted-foreground'>{invitation.instituteName} invited you to join.</p><div className='mt-2 flex gap-2'><Button size='sm' onClick={() => void respondInvitation(invitation, true)}>Accept</Button><Button size='sm' variant='outline' onClick={() => void respondInvitation(invitation, false)}>Reject</Button></div></div>)}</div>}{latestStudentMessages.length ? <div className='mt-2 space-y-2'>{latestStudentMessages.slice(0, 8).map((message) => <Link key={message.studentUid} href='/teacher/messages' onClick={() => setTeacherNotificationsOpen(false)} className='block rounded-lg border p-3 text-sm hover:border-primary'><p className='font-medium'>{message.studentName}</p><p className='mt-1 truncate text-muted-foreground'>{message.lastMessage || 'New attachment'}</p><p className='mt-1 text-xs text-muted-foreground'>{message.lastMessageAt ? new Date(message.lastMessageAt).toLocaleString() : ''}</p></Link>)}</div> : !instituteInvitations.length && <p className='py-3 text-sm text-muted-foreground'>No notifications yet.</p>}</div>}</div>}            <SecurityInfo />{settings.header.showLanguage && <LanguageSwitcher />}
            {settings.header.showTheme && <Button 
              variant="ghost" 
              size="icon"
              onClick={() => setTheme(isDarkMode ? 'light' : 'dark')}
            >
              {isDarkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>}
            
            {settings.header.showSettings && <Link href="/settings">
              <Button variant="ghost" size="icon">
                <Settings className="h-4 w-4" />
              </Button>
            </Link>}

            {settings.header.showSignOut && <Button 
              variant="outline"
              size="sm"
              onClick={handleLogout}
              className="gap-2"
            >
              <LogOut className="h-4 w-4" />
              {translate('Sign Out')}
            </Button>}
          </div>

          {/* Mobile Navigation */}
          <div className="flex items-center gap-2 justify-self-end md:hidden">
            {role === 'teacher' && <div className='relative'><Button variant='ghost' size='icon' onClick={() => { const seen = Date.now(); setLastSeenMessagesAt(seen); sessionStorage.setItem('magical-ict:teacher-message-seen:' + user.uid, String(seen)); setTeacherNotificationsOpen((value) => !value) }} aria-label='Student message notifications'><Bell className='h-4 w-4' />{notificationCount > 0 && <span className='absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] text-destructive-foreground'>{notificationCount > 9 ? '9+' : notificationCount}</span>}</Button>{teacherNotificationsOpen && <div className='absolute right-0 top-11 z-[60] w-80 rounded-xl border bg-popover p-3 text-popover-foreground shadow-xl'><p className='font-semibold'>Notifications</p>{instituteInvitations.length > 0 && <div className='mt-2 space-y-2'>{instituteInvitations.map((invitation) => <div key={invitation.id} className='rounded-lg border border-primary/40 p-3 text-sm'><p className='font-medium'>Institute invitation</p><p className='mt-1 text-muted-foreground'>{invitation.instituteName} invited you to join.</p><div className='mt-2 flex gap-2'><Button size='sm' onClick={() => void respondInvitation(invitation, true)}>Accept</Button><Button size='sm' variant='outline' onClick={() => void respondInvitation(invitation, false)}>Reject</Button></div></div>)}</div>}{latestStudentMessages.length ? <div className='mt-2 space-y-2'>{latestStudentMessages.slice(0, 8).map((message) => <Link key={message.studentUid} href='/teacher/messages' onClick={() => setTeacherNotificationsOpen(false)} className='block rounded-lg border p-3 text-sm hover:border-primary'><p className='font-medium'>{message.studentName}</p><p className='mt-1 truncate text-muted-foreground'>{message.lastMessage || 'New attachment'}</p><p className='mt-1 text-xs text-muted-foreground'>{message.lastMessageAt ? new Date(message.lastMessageAt).toLocaleString() : ''}</p></Link>)}</div> : !instituteInvitations.length && <p className='py-3 text-sm text-muted-foreground'>No notifications yet.</p>}</div>}</div>}            <SecurityInfo />{settings.header.showLanguage && <LanguageSwitcher />}
            {settings.header.showTheme && <Button 
              variant="ghost" 
              size="icon"
              onClick={() => setTheme(isDarkMode ? 'light' : 'dark')}
            >
              {isDarkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>}
            
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => setIsOpen(!isOpen)}
            >
              <Menu className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Mobile Menu */}
        {isOpen && (
          <div className="max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-border py-4 space-y-2 md:hidden">
            {resolvedMobileLinks.map(([label, href]) => <Link key={href} href={href} className="block" onClick={() => setIsOpen(false)}><Button variant="ghost" className="w-full justify-start">{translate(label)}</Button></Link>)}
            {settings.header.showSignOut && <Button 
              variant="outline" 
              className="w-full justify-start gap-2"
              onClick={handleLogout}
            >
              <LogOut className="h-4 w-4" />
              {translate('Sign Out')}
            </Button>}
          </div>
        )}
      </div>
    </nav>
  )
}
