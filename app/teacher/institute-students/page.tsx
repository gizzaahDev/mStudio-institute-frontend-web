'use client'

import { useEffect, useMemo, useState } from 'react'
import { Loader2, UsersRound } from 'lucide-react'
import { toast } from 'react-hot-toast'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { approveInstituteStudentAccess, getOwnerWorkspace, listInstituteStudents, type OwnerWorkspaceResponse, type UserProfile } from '@/lib/backend-api'
import { useAuth } from '@/lib/auth-context'

export default function InstituteStudentsPage() {
  const { profile } = useAuth()
  const [students, setStudents] = useState<UserProfile[]>([])
  const [workspace, setWorkspace] = useState<OwnerWorkspaceResponse | null>(null)
  const [selected, setSelected] = useState<Record<string, string[]>>({})
  const [saving, setSaving] = useState('')
  const [loading, setLoading] = useState(true)
  const instituteId = String((profile as { activeInstituteId?: string } | null)?.activeInstituteId || '')
  const institute = useMemo(() => workspace?.institutes.find((item) => item.id === instituteId), [workspace, instituteId])
  const load = async () => { try { const [studentData, workspaceData] = await Promise.all([listInstituteStudents(), getOwnerWorkspace()]); setStudents(studentData.students); setWorkspace(workspaceData); setSelected(Object.fromEntries(studentData.students.map((student) => [student.uid || student.id, student.teacherIds || []]))) } catch (error: any) { toast.error(error.message || 'Could not load institute students') } finally { setLoading(false) } }
  useEffect(() => { void load() }, [])
  const studentName = (student: UserProfile) => student.displayName || [student.firstName, student.lastName].filter(Boolean).join(' ') || 'Student'
  const saveTeachers = async (student: UserProfile) => { const uid = student.uid || student.id; const teacherUids = selected[uid] || []; if (!teacherUids.length) return toast.error('Tick at least one teacher'); setSaving(uid); try { await approveInstituteStudentAccess(uid, teacherUids); setStudents((items) => items.map((item) => (item.uid || item.id) === uid ? { ...item, teacherIds: teacherUids, status: 'approved' } : item)); toast.success('Teacher access saved for ' + studentName(student)) } catch (error: any) { toast.error(error.message || 'Could not update teacher access') } finally { setSaving('') } }
  if (loading) return <div className='flex items-center gap-2 py-12 text-muted-foreground'><Loader2 className='h-5 w-5 animate-spin' />Loading institute students...</div>
  return <div className='space-y-7'><div><p className='text-sm font-medium text-primary'>Institute management</p><h1 className='mt-1 text-3xl font-bold'>Institute Students</h1><p className='mt-2 text-muted-foreground'>Assign one or more institute teachers to each student. Those teachers can then add the student to matching grade and class-type spaces.</p></div><Card><CardHeader><CardTitle className='flex items-center gap-2'><UsersRound className='h-5 w-5 text-primary' />All institute students</CardTitle><CardDescription>{students.length} student{students.length === 1 ? '' : 's'} registered under this institute.</CardDescription></CardHeader><CardContent className='space-y-4'>{students.length ? students.map((student) => { const uid = student.uid || student.id; const teacherIds = selected[uid] || []; return <article key={uid} className='rounded-xl border p-4'><div className='flex flex-wrap items-start justify-between gap-3'><div><p className='font-semibold'>{studentName(student)}</p><p className='text-sm text-muted-foreground'>{student.studentId || 'ID pending'} · {student.grade || 'Grade not set'} · <span className={student.status === 'approved' ? 'text-emerald-600' : 'text-amber-600'}>{student.status || 'pending'}</span></p></div><Button size='sm' disabled={saving === uid || !teacherIds.length} onClick={() => void saveTeachers(student)}>{saving === uid ? <Loader2 className='h-4 w-4 animate-spin' /> : null}Save teacher access</Button></div><div className='mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3'>{(institute?.teachers || []).map((teacher) => <label key={teacher.uid} className='flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm'><input type='checkbox' className='h-4 w-4 accent-primary' checked={teacherIds.includes(teacher.uid)} onChange={(event) => setSelected((current) => ({ ...current, [uid]: event.target.checked ? [...teacherIds, teacher.uid] : teacherIds.filter((id) => id !== teacher.uid) }))} /><span>{teacher.displayName || teacher.email}</span></label>)}</div></article> }) : <p className='py-10 text-center text-sm text-muted-foreground'>No students have requested this institute yet.</p>}</CardContent></Card></div>
}