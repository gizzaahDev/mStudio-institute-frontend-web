'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { BellRing, BookOpen, CalendarCheck, Loader2, MessageSquare, Users, Building2, ArrowUpRight, UserRound } from 'lucide-react'
import { DashboardSeasonalEffects } from '@/components/dashboard/dashboard-seasonal-effects'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { approveInstituteStudentAccess, getDashboardSummary, getOwnerWorkspace, listDashboardContent, listInstituteStudentRequests, type DashboardContentItem, type DashboardSummary, type OwnerWorkspaceResponse, type UserProfile } from '@/lib/backend-api'
import { useAuth } from '@/lib/auth-context'
import { toast } from 'react-hot-toast'

export default function TeacherDashboard() {
  const { profile } = useAuth()
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [workspace, setWorkspace] = useState<OwnerWorkspaceResponse | null>(null)
  const [error, setError] = useState('')
  const [adminNotices, setAdminNotices] = useState<DashboardContentItem[]>([])
  const [requests, setRequests] = useState<UserProfile[]>([])
  const [selectedTeachers, setSelectedTeachers] = useState<Record<string, string[]>>({})
  const [approvingStudent, setApprovingStudent] = useState('')
  const activeInstituteId = String((profile as { activeInstituteId?: string } | null)?.activeInstituteId || '')
  const isOwner = Array.isArray((profile as { ownerInstituteIds?: string[] } | null)?.ownerInstituteIds) && ((profile as { ownerInstituteIds?: string[] } | null)?.ownerInstituteIds || []).includes(activeInstituteId)

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const [dashboard, owner, requestData] = await Promise.all([getDashboardSummary(), getOwnerWorkspace(), listInstituteStudentRequests()])
        if (active) { setSummary(dashboard.summary); setWorkspace(owner); setRequests(requestData.students); setError('') }
      } catch (reason: any) { if (active) setError(reason?.message || 'Could not load dashboard') }
    }
    void load(); const timer = window.setInterval(() => void load(), 15000)
    return () => { active = false; window.clearInterval(timer) }
  }, [])

  const institute = useMemo(() => workspace?.institutes.find((item) => item.id === activeInstituteId), [workspace, activeInstituteId])
  const approveRequest = async (student: UserProfile) => {
    const studentUid = student.uid || student.id
    const teacherUids = selectedTeachers[studentUid] || []
    if (!teacherUids.length) return toast.error('Tick at least one institute teacher')
    setApprovingStudent(studentUid)
    try { await approveInstituteStudentAccess(studentUid, teacherUids); setRequests((items) => items.filter((item) => (item.uid || item.id) !== studentUid)); toast.success('Student approved for the selected teachers') }
    catch (error: any) { toast.error(error.message || 'Could not approve student') }
    finally { setApprovingStudent('') }
  }
  useEffect(() => {
    let active = true
    const loadNotices = () => listDashboardContent().then(({ items }) => { if (active) setAdminNotices(items.filter((item) => item.type === 'notice' && (item.targetTeacherIds || []).length > 0)) }).catch(() => undefined)
    void loadNotices()
    const timer = window.setInterval(loadNotices, 15000)
    return () => { active = false; window.clearInterval(timer) }
  }, [])
  const stats = [
    { label: 'Active spaces', value: summary?.activeBatches, icon: BookOpen, href: '/teacher/classes' },
    { label: 'Institute students', value: summary?.totalStudents, icon: Users, href: '/teacher/students' },
    { label: 'Attendance today', value: summary?.attendanceSessionsToday, icon: CalendarCheck, href: '/teacher/attendance' },
    { label: 'Unread messages', value: summary?.unreadMessages, icon: MessageSquare, href: '/teacher/messages' },
  ]

  if (isOwner) return <div className='space-y-8'>
    <DashboardSeasonalEffects />
    <section className='rounded-2xl border bg-card/80 p-6 shadow-sm'><p className='text-sm font-medium text-primary'>Institute owner dashboard</p><h1 className='mt-1 text-3xl font-bold'>Welcome to {institute?.name || (profile as { activeInstituteName?: string } | null)?.activeInstituteName || 'your institute'}</h1><p className='mt-2 max-w-3xl text-muted-foreground'>Manage your institute team, review the workspace, or open your own teaching subspace. Each teacher keeps a separate teaching account and private class data.</p><div className='mt-5 flex flex-wrap gap-3'><Button onClick={() => window.open('/teacher/classes', '_blank', 'noopener,noreferrer')}><ArrowUpRight className='h-4 w-4' />Start teaching</Button><Link href='/teacher/manage-institute'><Button variant='outline'><Building2 className='h-4 w-4' />Manage institute</Button></Link><Link href='/teacher/institute-students'><Button variant='outline'><Users className='h-4 w-4' />Student management</Button></Link><Link href='/teacher/organization'><Button variant='outline'><UserRound className='h-4 w-4' />My profile</Button></Link></div></section>
    {error && <Card className='border-destructive/40'><CardContent className='pt-6 text-sm text-destructive'>{error}</CardContent></Card>}
    {adminNotices.length > 0 && <Card className='border-primary/30'><CardHeader><CardTitle className='flex items-center gap-2'><BellRing className='h-5 w-5 text-primary' />Admin notices</CardTitle><CardDescription>Updates sent directly to your teacher account.</CardDescription></CardHeader><CardContent className='space-y-3'>{adminNotices.map((notice) => { const priority = notice.priority || 'medium'; const colour = priority === 'high' ? 'border-red-500 bg-red-500/10' : priority === 'low' ? 'border-blue-500 bg-blue-500/10' : 'border-amber-500 bg-amber-500/10'; return <div key={notice.id} className={'rounded-lg border-l-4 p-4 ' + colour}><p className='text-xs font-semibold uppercase'>{priority} priority</p><p className='mt-1 font-semibold'>{notice.title}</p><p className='mt-1 whitespace-pre-wrap text-sm text-muted-foreground'>{notice.content}</p>{notice.url && <a href={notice.url} target='_blank' rel='noreferrer' className='mt-3 inline-block text-sm font-medium text-primary underline'>Open linked details</a>}</div> })}</CardContent></Card>}

    <section className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>{stats.map(({ label, value, icon: Icon, href }) => <Link key={label} href={href}><Card className='h-full transition hover:shadow-md'><CardContent className='flex items-start justify-between pt-6'><div><p className='text-sm text-muted-foreground'>{label}</p><p className='mt-2 text-3xl font-bold'>{value ?? '...'}</p></div><Icon className='h-8 w-8 text-primary/35' /></CardContent></Card></Link>)}</section>
    <Card><CardHeader><CardTitle>Student access requests</CardTitle><CardDescription>Select the teachers who should manage each student, then approve. Teachers can add approved students to their matching grade and class-type spaces.</CardDescription></CardHeader><CardContent className='space-y-3'>{requests.length ? requests.map((student) => { const studentUid = student.uid || student.id; const selected = selectedTeachers[studentUid] || []; return <div key={studentUid} className='rounded-xl border p-4'><div className='flex flex-wrap items-start justify-between gap-3'><div><p className='font-semibold'>{student.displayName || [student.firstName, student.lastName].filter(Boolean).join(' ') || 'Student'}</p><p className='text-sm text-muted-foreground'>{student.studentId || 'Student ID pending'} · {student.grade || 'Grade not set'}</p></div><Button size='sm' disabled={approvingStudent === studentUid || !selected.length} onClick={() => void approveRequest(student)}>{approvingStudent === studentUid ? <Loader2 className='h-4 w-4 animate-spin' /> : null}Approve selected teachers</Button></div><div className='mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3'>{(institute?.teachers || []).map((teacher) => <label key={teacher.uid} className='flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm'><input type='checkbox' className='h-4 w-4 accent-primary' checked={selected.includes(teacher.uid)} onChange={(event) => setSelectedTeachers((current) => ({ ...current, [studentUid]: event.target.checked ? [...selected, teacher.uid] : selected.filter((id) => id !== teacher.uid) }))} /><span>{teacher.displayName || teacher.email}</span></label>)}</div></div> }) : <p className='py-6 text-center text-sm text-muted-foreground'>No pending student requests for this institute.</p>}</CardContent></Card>    <section className='grid gap-5 lg:grid-cols-[1.3fr_.7fr]'><Card><CardHeader><CardTitle>Institute teachers</CardTitle><CardDescription>Teachers have separate institute teaching accounts. Open your own teaching subspace using Start teaching above.</CardDescription></CardHeader><CardContent className='space-y-3'>{institute?.teachers?.length ? institute.teachers.map((teacher) => <div key={teacher.uid} className='flex items-center justify-between gap-3 rounded-xl border p-4'><div><p className='font-semibold'>{teacher.displayName || 'Teacher'}</p><p className='text-sm text-muted-foreground'>{teacher.email || 'Teacher account'}</p></div><span className='rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary'>Institute teacher</span></div>) : <p className='py-8 text-center text-sm text-muted-foreground'>No teachers have joined this institute yet.</p>}<Link href='/teacher/manage-institute'><Button variant='outline' className='w-full'>Manage teachers</Button></Link></CardContent></Card><Card><CardHeader><CardTitle>Institute spaces</CardTitle><CardDescription>Teaching spaces stay separated by teacher account.</CardDescription></CardHeader><CardContent><div className='rounded-xl border p-4'><p className='text-sm text-muted-foreground'>Your active teaching spaces</p><p className='mt-2 text-3xl font-bold'>{summary?.activeBatches ?? '...'}</p><Button className='mt-4 w-full' variant='outline' onClick={() => window.open('/teacher/classes', '_blank', 'noopener,noreferrer')}>Open my spaces</Button></div></CardContent></Card></section>
  </div>

  return <div className='space-y-8'><div><p className='text-sm font-medium text-primary'>Institute teacher account</p><h1 className='mt-1 text-3xl font-bold'>Welcome back, {profile?.displayName || 'Teacher'}</h1><p className='mt-2 text-muted-foreground'>Your teaching spaces and students are separate from other teachers in this institute.</p></div><section className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>{stats.map(({ label, value, icon: Icon, href }) => <Link key={label} href={href}><Card className='h-full'><CardContent className='flex items-start justify-between pt-6'><div><p className='text-sm text-muted-foreground'>{label}</p><p className='mt-2 text-3xl font-bold'>{value ?? '...'}</p></div><Icon className='h-8 w-8 text-primary/35' /></CardContent></Card></Link>)}</section></div>
}