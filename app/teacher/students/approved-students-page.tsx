'use client'

import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, BookOpenCheck, CalendarCheck, Save, UserRoundCog, Users, WalletCards, X } from 'lucide-react'
import { toast } from 'react-hot-toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { approveTeacherStudentAccess, assignStudentToBatch, createResultSheet, listInstitutes, listTeacherStudentRequests, listTeacherStudents, updateStudentPaymentProfile, type Institute, type ResultCategory, type UserProfile } from '@/lib/backend-api'
import { useClassroomStore } from '@/lib/classroom-store'
import { useAppSettings } from '@/lib/app-settings-context'
import { PaymentsManager } from '@/components/organization/payments-manager'
import TeacherAttendancePage from '@/app/teacher/attendance/page'

type Section = 'students' | 'payments' | 'attendance' | 'marks'
type StudentForm = { displayName: string; firstName: string; lastName: string; parentEmail: string; grade: string; instituteId: string; freeCard: boolean }
const emptyForm: StudentForm = { displayName: '', firstName: '', lastName: '', parentEmail: '', grade: '', instituteId: '', freeCard: false }

export default function ApprovedStudentsPage() {
  const { batches } = useClassroomStore()
  const { settings } = useAppSettings()
  const categories = settings.resultCategories
  const [students, setStudents] = useState<UserProfile[]>([])
  const [requests, setRequests] = useState<UserProfile[]>([])
  const [showPending, setShowPending] = useState(false)
  const [institutes, setInstitutes] = useState<Institute[]>([])
  const [section, setSection] = useState<Section>('students')
  const [query, setQuery] = useState('')
  const [batchId, setBatchId] = useState('')
  const [editing, setEditing] = useState<UserProfile | null>(null)
  const [studentForm, setStudentForm] = useState<StudentForm>(emptyForm)
  const [savingStudent, setSavingStudent] = useState(false)
  const [marksBatchId, setMarksBatchId] = useState('')
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<ResultCategory>('Paper')
  const [total, setTotal] = useState('100')
  const [resultDate, setResultDate] = useState(new Date().toISOString().slice(0, 10))
  const [marks, setMarks] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const loadStudents = () => listTeacherStudents().then(({ students: items }) => setStudents(items)).catch((error: Error) => toast.error(error.message || 'Could not load approved students'))
  const loadRequests = () => listTeacherStudentRequests().then(({ students: items }) => setRequests(items)).catch(() => setRequests([]))
  useEffect(() => { void loadStudents(); void loadRequests(); void listInstitutes().then(({ institutes: items }) => setInstitutes(items)).catch(() => setInstitutes([])) }, [])
  useEffect(() => { if (!batchId && batches[0]) setBatchId(batches[0].id) }, [batchId, batches])
  useEffect(() => { if (categories.length && !categories.includes(category)) setCategory(categories[0]) }, [categories, category])

  const approveRequest = async (student: UserProfile) => {
    try {
      await approveTeacherStudentAccess(student.uid || student.id)
      toast.success('Student access approved')
      setRequests((items) => items.filter((item) => (item.uid || item.id) !== (student.uid || student.id)))
      void loadStudents()
    } catch (error: any) { toast.error(error.message || 'Could not approve this student') }
  }

  const studentName = (student: UserProfile) => student.displayName || [student.firstName, student.lastName].filter(Boolean).join(' ') || 'Student'
  const results = useMemo(() => { const term = query.trim().toLowerCase(); return students.filter((student) => !term || [student.displayName, student.firstName, student.lastName, student.studentId, student.phone, student.email, student.grade, student.instituteName].join(' ').toLowerCase().includes(term)) }, [query, students])
  const marksBatch = batches.find((batch) => batch.id === marksBatchId)
  const batchStudents = useMemo(() => students.filter((student) => student.batchIds?.includes(marksBatchId)).sort((a, b) => (a.studentId || '').localeCompare(b.studentId || '')), [students, marksBatchId])

  const openStudent = (student: UserProfile) => {
    setEditing(student)
    setStudentForm({ displayName: studentName(student), firstName: student.firstName || '', lastName: student.lastName || '', parentEmail: student.parentEmail || '', grade: student.grade || '', instituteId: student.instituteId || '', freeCard: student.isFreeCard === true || student.freeCard === true })
  }
  const saveStudent = async () => {
    if (!editing) return
    if (!studentForm.displayName.trim()) return toast.error('Student name is required')
    setSavingStudent(true)
    try {
      const uid = editing.uid || editing.id
      const { student } = await updateStudentPaymentProfile(uid, { displayName: studentForm.displayName.trim(), firstName: studentForm.firstName.trim(), lastName: studentForm.lastName.trim(), parentEmail: studentForm.parentEmail.trim(), grade: studentForm.grade.trim(), instituteId: studentForm.instituteId || undefined, freeCard: studentForm.freeCard })
      setStudents((items) => items.map((item) => (item.uid || item.id) === uid ? { ...item, ...student, freeCard: studentForm.freeCard, isFreeCard: studentForm.freeCard } : item))
      setEditing((current) => current ? { ...current, ...student, freeCard: studentForm.freeCard, isFreeCard: studentForm.freeCard } : current)
      toast.success('Student details saved to Firestore')
    } catch (error: any) { toast.error(error.message || 'Could not update student') }
    finally { setSavingStudent(false) }
  }
  const addToBatch = async (student: UserProfile, targetBatchId = batchId) => {
    const batch = batches.find((item) => item.id === targetBatchId)
    if (!batch) return toast.error('Create or select a Firestore batch first')
    const uid = student.uid || student.id
    try { await assignStudentToBatch(uid, batch.id, batch.name); setStudents((current) => current.map((item) => (item.uid || item.id) === uid ? { ...item, batchIds: [...new Set([...(item.batchIds || []), batch.id])] } : item)); setEditing((current) => current && (current.uid || current.id) === uid ? { ...current, batchIds: [...new Set([...(current.batchIds || []), batch.id])] } : current); toast.success('Student added to the Firestore batch') } catch (error: any) { toast.error(error.message || 'Could not save batch assignment') }
  }
  const openBatch = (id: string) => { setMarksBatchId(id); setMarks({}); setTitle('') }
  const saveMarks = async () => {
    const maximum = Number(total)
    if (!marksBatchId || !title.trim() || !resultDate || !Number.isFinite(maximum) || maximum <= 0) return toast.error('Complete the paper name, date, and total marks')
    const entered = batchStudents.flatMap((student) => { const value = marks[student.uid || student.id]; if (value === undefined || value.trim() === '') return []; const score = Number(value); return Number.isFinite(score) ? [{ studentUid: student.uid || student.id, score }] : [] })
    if (!entered.length) return toast.error('Enter at least one student mark')
    if (entered.some((mark) => mark.score < 0 || mark.score > maximum)) return toast.error(`Every mark must be between 0 and ${maximum}`)
    setSaving(true)
    try { await createResultSheet(marksBatchId, { title: title.trim(), category, total: maximum, resultDate: new Date(resultDate + 'T12:00:00').toISOString(), marks: entered }); toast.success(`${entered.length} student marks saved to Firestore`); setMarks({}); setTitle('') }
    catch (error: any) { toast.error(error.message || 'Could not save marks') }
    finally { setSaving(false) }
  }

  const sections: Array<{ key: Section; label: string; icon: typeof Users }> = [
    { key: 'students', label: 'Student details', icon: Users }, { key: 'payments', label: 'Monthly payments', icon: WalletCards }, { key: 'attendance', label: 'Monthly attendance', icon: CalendarCheck }, { key: 'marks', label: 'Marks', icon: BookOpenCheck },
  ]

  return <div className='space-y-8'>
    <div><p className='text-sm font-medium text-primary'>Student management</p><h1 className='mt-1 text-3xl font-bold'>Students</h1><p className='mt-2 text-muted-foreground'>One place to update approved students, free cards, institutes, batches, monthly payments, attendance, and marks.</p></div>
    <div className='grid gap-2 sm:grid-cols-2 xl:grid-cols-4'>{sections.map((item) => { const Icon = item.icon; return <button key={item.key} onClick={() => { setSection(item.key); if (item.key === 'marks') setMarksBatchId('') }} className={`flex items-center gap-3 rounded-xl border p-4 text-left font-semibold transition ${section === item.key ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:border-primary/60'}`}><Icon className='h-5 w-5' />{item.label}</button> })}</div>

    {section === 'students' && showPending && requests.length > 0 && <section className='rounded-xl border border-primary/30 bg-primary/5 p-5'><h2 className='text-lg font-semibold'>Student access requests</h2><p className='mt-1 text-sm text-muted-foreground'>These approved students selected you during Institute registration. Approve them before adding them to your batches.</p><div className='mt-4 space-y-2'>{requests.map((student) => <div key={student.uid || student.id} className='flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-3'><div><p className='font-medium'>{studentName(student)}</p><p className='text-sm text-muted-foreground'>{student.studentId || 'ID pending'} · {student.grade || 'Grade not set'}</p></div><Button size='sm' onClick={() => void approveRequest(student)}>Approve access</Button></div>)}</div></section>}

    {section === 'students' && <section className='rounded-xl border bg-card p-5'><div className='flex items-center justify-between gap-3'><h2 className='text-lg font-semibold'>Approved student directory</h2><Button variant='outline' onClick={() => setShowPending((value) => !value)}>Pending students ({requests.length})</Button></div><p className='mt-1 text-sm text-muted-foreground'>Click Manage student to edit Firestore details. Account email and phone are intentionally read-only.</p><div className='mt-4 grid gap-3 md:grid-cols-[1fr_300px]'><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder='Name, MICT ID, institute, grade, email, or phone' /><select value={batchId} onChange={(event) => setBatchId(event.target.value)} className='h-9 rounded-lg border bg-background px-3 text-sm'><option value=''>Select a batch for quick add</option>{batches.map((batch) => <option key={batch.id} value={batch.id}>{batch.name}</option>)}</select></div><div className='mt-4 space-y-3'>{results.length === 0 ? <p className='py-8 text-center text-sm text-muted-foreground'>No approved students found.</p> : results.map((student) => { const joined = Boolean(batchId && student.batchIds?.includes(batchId)); return <div key={student.uid || student.id} className='flex flex-col gap-3 rounded-xl border p-4 lg:flex-row lg:items-center lg:justify-between'><div className='min-w-0'><div className='flex flex-wrap items-center gap-2'><p className='font-medium'>{studentName(student)}</p>{(student.isFreeCard || student.freeCard) && <span className='rounded-full bg-primary/10 px-2 py-1 text-xs font-semibold text-primary'>Free card</span>}</div><p className='text-sm text-muted-foreground'>{student.studentId || 'MICT ID pending'} · {student.phone || 'Phone not set'} · {student.grade || 'Grade not set'}</p><p className='truncate text-xs text-muted-foreground'>{student.email || ''}{student.instituteName ? ` · ${student.instituteName}` : ''}</p></div><div className='flex flex-wrap gap-2'><Button size='sm' variant='outline' onClick={() => openStudent(student)}><UserRoundCog className='h-4 w-4' />Manage student</Button><Button size='sm' disabled={!batchId || joined} onClick={() => void addToBatch(student)}>{joined ? 'Already in selected batch' : 'Add to selected batch'}</Button></div></div> })}</div></section>}

    {section === 'payments' && <PaymentsManager embedded />}
    {section === 'attendance' && <TeacherAttendancePage embedded />}

    {section === 'marks' && !marksBatchId && <section><h2 className='text-xl font-bold'>Select a batch for marks</h2><p className='mt-1 text-sm text-muted-foreground'>Each batch opens its own student marks table.</p><div className='mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3'>{batches.map((batch) => <button key={batch.id} onClick={() => openBatch(batch.id)} className='rounded-xl border bg-card p-5 text-left transition hover:border-primary hover:shadow-sm'><p className='font-semibold'>{batch.name}</p><p className='mt-1 text-sm text-muted-foreground'>{batch.year} · {students.filter((student) => student.batchIds?.includes(batch.id)).length} students</p><div className='mt-3 flex flex-wrap gap-1'>{(batch.classTypes || []).map((type) => <span key={type} className='rounded-full bg-primary/10 px-2 py-1 text-xs text-primary'>{type}</span>)}</div></button>)}{batches.length === 0 && <p className='text-sm text-muted-foreground'>Create a batch before adding marks.</p>}</div></section>}
    {section === 'marks' && marksBatchId && <section className='space-y-5'><Button variant='outline' size='sm' onClick={() => setMarksBatchId('')}><ArrowLeft className='h-4 w-4' />All batches</Button><div className='rounded-xl border bg-card p-5'><h2 className='text-xl font-bold'>{marksBatch?.name}</h2><p className='mt-1 text-sm text-muted-foreground'>Create the result sheet, enter marks in the table, then save once.</p><div className='mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4'><label className='text-sm font-medium'>Paper / result name<Input className='mt-1' value={title} onChange={(event) => setTitle(event.target.value)} placeholder='Example: 2026 Term Test Paper 1' /></label><label className='text-sm font-medium'>Result type<select className='mt-1 h-9 w-full rounded-lg border bg-background px-3 text-sm' value={category} onChange={(event) => setCategory(event.target.value as ResultCategory)}>{categories.map((item) => <option key={item}>{item}</option>)}</select></label><label className='text-sm font-medium'>Total marks<Input className='mt-1' type='number' min='1' value={total} onChange={(event) => setTotal(event.target.value)} /></label><label className='text-sm font-medium'>Result date<Input className='mt-1' type='date' value={resultDate} onChange={(event) => setResultDate(event.target.value)} /></label></div></div><div className='overflow-x-auto rounded-xl border bg-card'><table className='w-full min-w-[620px] text-left'><thead className='border-b bg-muted/50 text-sm'><tr><th className='px-4 py-3'>Index number</th><th className='px-4 py-3'>Student name</th><th className='w-52 px-4 py-3'>Mark / {total || 'total'}</th></tr></thead><tbody>{batchStudents.map((student) => <tr key={student.uid || student.id} className='border-b last:border-0'><td className='px-4 py-3 font-mono text-sm'>{student.studentId || 'Pending'}</td><td className='px-4 py-3 font-medium'>{studentName(student)}</td><td className='px-4 py-3'><Input type='number' min='0' max={total || undefined} value={marks[student.uid || student.id] || ''} onChange={(event) => setMarks((current) => ({ ...current, [student.uid || student.id]: event.target.value }))} placeholder='Enter mark' /></td></tr>)}{batchStudents.length === 0 && <tr><td colSpan={3} className='px-4 py-10 text-center text-sm text-muted-foreground'>No students are assigned to this batch.</td></tr>}</tbody></table></div><div className='flex justify-end'><Button disabled={saving || batchStudents.length === 0} onClick={() => void saveMarks()}><Save className='h-4 w-4' />{saving ? 'Saving marks...' : 'Save all entered marks'}</Button></div></section>}

    {editing && <div className='fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4' onMouseDown={(event) => { if (event.target === event.currentTarget) setEditing(null) }}><section className='max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-2xl border bg-card p-5 shadow-2xl sm:rounded-2xl'><div className='flex items-start justify-between gap-4'><div><p className='text-sm font-medium text-primary'>{editing.studentId || 'MICT ID pending'}</p><h2 className='text-2xl font-bold'>Manage student</h2><p className='text-sm text-muted-foreground'>Update personal learning details and account entitlements.</p></div><Button size='icon' variant='ghost' onClick={() => setEditing(null)}><X className='h-5 w-5' /></Button></div><div className='mt-5 grid gap-4 md:grid-cols-2'><label className='text-sm font-medium'>Display name<Input className='mt-1' value={studentForm.displayName} onChange={(event) => setStudentForm({ ...studentForm, displayName: event.target.value })} /></label><label className='text-sm font-medium'>Grade<Input className='mt-1' value={studentForm.grade} onChange={(event) => setStudentForm({ ...studentForm, grade: event.target.value })} placeholder='Example: Grade 11' /></label><label className='text-sm font-medium'>First name<Input className='mt-1' value={studentForm.firstName} onChange={(event) => setStudentForm({ ...studentForm, firstName: event.target.value })} /></label><label className='text-sm font-medium'>Last name<Input className='mt-1' value={studentForm.lastName} onChange={(event) => setStudentForm({ ...studentForm, lastName: event.target.value })} /></label><label className='text-sm font-medium'>Account email (read only)<Input className='mt-1 opacity-70' value={editing.email || ''} disabled /></label><label className='text-sm font-medium'>Account phone (read only)<Input className='mt-1 opacity-70' value={editing.phone || ''} disabled /></label><label className='text-sm font-medium'>Parent email<Input className='mt-1' type='email' value={studentForm.parentEmail} onChange={(event) => setStudentForm({ ...studentForm, parentEmail: event.target.value })} /></label><label className='text-sm font-medium'>Institute<select className='mt-1 h-9 w-full rounded-lg border bg-background px-3 text-sm' value={studentForm.instituteId} onChange={(event) => setStudentForm({ ...studentForm, instituteId: event.target.value })}><option value=''>Not selected</option>{institutes.map((institute) => <option key={institute.id} value={institute.id}>{institute.name}</option>)}</select></label></div><label className='mt-4 flex items-center justify-between rounded-xl border p-4'><div><p className='font-semibold'>Free card student</p><p className='text-sm text-muted-foreground'>No monthly payment is required while enabled.</p></div><input type='checkbox' className='h-6 w-6 accent-primary' checked={studentForm.freeCard} onChange={(event) => setStudentForm({ ...studentForm, freeCard: event.target.checked })} /></label><div className='mt-5 rounded-xl border p-4'><p className='font-semibold'>ICT batches</p><div className='mt-2 flex flex-wrap gap-2'>{batches.filter((batch) => editing.batchIds?.includes(batch.id)).map((batch) => <span key={batch.id} className='rounded-full bg-primary/10 px-3 py-1 text-sm text-primary'>{batch.name}</span>)}{!editing.batchIds?.length && <span className='text-sm text-muted-foreground'>No batches assigned.</span>}</div><div className='mt-3 flex gap-2'><select value={batchId} onChange={(event) => setBatchId(event.target.value)} className='h-9 min-w-0 flex-1 rounded-lg border bg-background px-3 text-sm'><option value=''>Select another batch</option>{batches.map((batch) => <option key={batch.id} value={batch.id}>{batch.name}</option>)}</select><Button type='button' variant='outline' disabled={!batchId || editing.batchIds?.includes(batchId)} onClick={() => void addToBatch(editing)}>{editing.batchIds?.includes(batchId) ? 'Already added' : 'Add batch'}</Button></div></div><div className='mt-6 flex justify-end gap-2'><Button variant='outline' onClick={() => setEditing(null)}>Cancel</Button><Button disabled={savingStudent} onClick={() => void saveStudent()}><Save className='h-4 w-4' />{savingStudent ? 'Saving...' : 'Save student'}</Button></div></section></div>}
  </div>
}