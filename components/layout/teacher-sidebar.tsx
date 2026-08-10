'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { LayoutDashboard, BookOpen, Users, Calendar, MessageSquare, BarChart3, Settings, SlidersHorizontal, PanelLeftClose, PanelLeftOpen, CreditCard, Building2, Megaphone, QrCode, Landmark } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAppSettings } from '@/lib/app-settings-context'
import { useLanguage } from '@/lib/language-context'
import { useAuth } from '@/lib/auth-context'

const teacherNavItems = [
  { href: '/teacher', key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/teacher/classes', key: 'classes', label: 'Classes', icon: BookOpen },
  { href: '/teacher/manage-batches', key: 'manageBatches', label: 'Manage Batches', icon: BookOpen },
  { href: '/teacher/students', key: 'students', label: 'Students', icon: Users },
  { href: '/teacher/attendance', key: 'attendance', label: 'Attendance', icon: Calendar },
  { href: '/teacher/scan', key: 'scan', label: 'QR & Quick Update', icon: QrCode },
  { href: '/teacher/curriculum', key: 'curriculum', label: 'Curriculum', icon: BookOpen },
  { href: '/teacher/assignments', key: 'assignments', label: 'Assignments', icon: BookOpen },
  { href: '/teacher/messages', key: 'messages', label: 'Messages', icon: MessageSquare },
  { href: '/teacher/reports', key: 'reports', label: 'Reports', icon: BarChart3 },
  { href: '/teacher/dashboard-content', key: 'dashboardContent', label: 'Quotes & Notices', icon: Megaphone },
  { href: '/teacher/calendar', key: 'calendar', label: 'Calendar', icon: Calendar },
  { href: '/teacher/payments', key: 'payments', label: 'Payments', icon: CreditCard },
  { href: '/teacher/organization', key: 'organization', label: 'My Profile', icon: Building2 },
  { href: '/teacher/institute-owner', key: 'instituteOwner', label: 'Institute Access & Subscription', icon: Building2 },
  { href: '/teacher/student-portal-settings', key: 'studentPortalSettings', label: 'Student App Configuration', icon: SlidersHorizontal },
  { href: '/settings', key: 'settings', label: 'Settings', icon: Settings },
]
const instituteTeacherNavItems = [
  { href: '/teacher', key: 'dashboard', label: 'My Institute Space', icon: LayoutDashboard },
  { href: '/teacher/classes', key: 'classes', label: 'Classes', icon: BookOpen },
  { href: '/teacher/manage-batches', key: 'manageBatches', label: 'Manage Batches', icon: BookOpen },
  { href: '/teacher/students', key: 'students', label: 'Students', icon: Users },
  { href: '/teacher/attendance', key: 'attendance', label: 'Attendance', icon: Calendar },
  { href: '/teacher/scan', key: 'scan', label: 'QR & Quick Update', icon: QrCode },
  { href: '/teacher/curriculum', key: 'curriculum', label: 'Curriculum', icon: BookOpen },
  { href: '/teacher/assignments', key: 'assignments', label: 'Assignments', icon: BookOpen },
  { href: '/teacher/messages', key: 'messages', label: 'Messages', icon: MessageSquare },
  { href: '/teacher/reports', key: 'reports', label: 'Reports', icon: BarChart3 },
  { href: '/teacher/dashboard-content', key: 'dashboardContent', label: 'Quotes & Notices', icon: Megaphone },
  { href: '/teacher/calendar', key: 'calendar', label: 'Calendar', icon: Calendar },
  { href: '/teacher/payments', key: 'payments', label: 'Payments', icon: CreditCard },
  { href: '/teacher/organization', key: 'organization', label: 'My Profile', icon: Building2 },
]

const profileFrameClass = (shape?: string) => ({ square: 'rounded-none', rounded: 'rounded-2xl', circle: 'rounded-full', soft: 'rounded-[2rem]', pill: 'rounded-[40%]', hexagon: '[clip-path:polygon(25%_6%,75%_6%,100%_50%,75%_94%,25%_94%,0_50%)]', diamond: '[clip-path:polygon(50%_0,100%_50%,50%_100%,0_50%)]', arch: 'rounded-t-[48%] rounded-b-xl', ticket: 'rounded-[28%_8%_28%_8%]', squircle: 'rounded-[34%]' }[shape || 'rounded'] || 'rounded-2xl')

export function TeacherSidebar() {
  const { label, settings } = useAppSettings()
  const { translate } = useLanguage()
  const { profile } = useAuth()
  const pathname = usePathname()
  const [collapsed, setCollapsed] = useState(false)
  const isInstituteWorkspace = String((profile as { activeWorkspaceType?: string } | null)?.activeWorkspaceType || '') === 'institute'
  const order = settings.navigationOrder.teacher
  const ownsActiveInstitute = Array.isArray((profile as { ownerInstituteIds?: string[] } | null)?.ownerInstituteIds) && ((profile as { ownerInstituteIds?: string[] } | null)?.ownerInstituteIds || []).includes(String((profile as { activeInstituteId?: string } | null)?.activeInstituteId || ''))
  const orderedItems = isInstituteWorkspace ? [...instituteTeacherNavItems.filter((item) => ownsActiveInstitute || (item.key !== 'attendance' && item.key !== 'payments')), ...(ownsActiveInstitute ? [{ href: '/teacher/manage-institute', key: 'manageInstitute', label: 'Manage Institute', icon: Landmark }] : [])] : [...teacherNavItems].sort((left, right) => { const leftIndex = order.indexOf(left.key); const rightIndex = order.indexOf(right.key); return (leftIndex < 0 ? 999 : leftIndex) - (rightIndex < 0 ? 999 : rightIndex) })

  const instituteName = String((profile as { activeInstituteName?: string } | null)?.activeInstituteName || '')

  const teacherName = profile?.displayName || 'Teacher'
  const teacherId = profile?.teacherPublicId || profile?.teacherCode || ''
  const teacherImage = profile?.profileImageUrl || ''

  return <aside className={cn('hidden h-full shrink-0 flex-col overflow-hidden border-r border-border bg-card shadow-sm transition-[width] duration-200 md:flex', collapsed ? 'w-16' : 'w-64')}>
    {!collapsed && <Link href='/teacher/organization' className='flex items-center gap-3 border-b p-4 hover:bg-primary/5'>{teacherImage ? <img src={teacherImage} alt={teacherName} className={'h-10 w-10 object-cover ' + profileFrameClass(settings.teacherImageFrame.shape)} /> : <div className='flex h-10 w-10 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground'>{teacherName.charAt(0).toUpperCase()}</div>}<div className='min-w-0'><p className='truncate text-sm font-semibold'>{teacherName}</p><p className='truncate text-xs text-muted-foreground'>{teacherId || 'Teacher account'}</p></div></Link>}
    <div className='flex items-center justify-between gap-2 border-b p-2'>{isInstituteWorkspace && !collapsed ? <div className='min-w-0 px-2'><p className='truncate text-xs font-medium text-primary'>Institute account</p><p className='truncate text-sm font-semibold'>{instituteName || 'Institute workspace'}</p></div> : <span />}<Button variant='ghost' size='icon' onClick={() => setCollapsed((value) => !value)}>{collapsed ? <PanelLeftOpen className='h-4 w-4' /> : <PanelLeftClose className='h-4 w-4' />}</Button></div>
    <nav className='flex-1 space-y-1 p-4'>{orderedItems.filter((item) => isInstituteWorkspace || settings.sidebarVisibility.teacher[item.key] !== false).map((item) => { const Icon = item.icon; const isActive = pathname === item.href || (item.href !== '/teacher' && pathname.startsWith(item.href + '/')); return <Link key={item.href} href={item.href}><Button variant='ghost' className={cn('w-full gap-2', collapsed ? 'justify-center px-2' : 'justify-start', isActive && 'bg-primary/10 text-primary')}><Icon className='h-4 w-4' />{!collapsed && <span>{translate(isInstituteWorkspace ? item.label : label('teacher', item.key, item.label))}</span>}</Button></Link> })}</nav>
  </aside>
}