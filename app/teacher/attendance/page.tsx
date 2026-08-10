'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import * as XLSX from 'xlsx'
import { CalendarCheck, Copy, Download, ExternalLink, FileSpreadsheet, Save, Upload } from 'lucide-react'
import { toast } from 'react-hot-toast'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { getAttendance, getMyTeacherProfile, listTeacherStudents, saveAttendance, type AttendanceClassType, type UserProfile } from '@/lib/backend-api'
import { useClassroomStore } from '@/lib/classroom-store'
import { useAppSettings } from '@/lib/app-settings-context'
import { QrAttendanceCamera } from '@/components/attendance/qr-attendance-camera'

export default function TeacherAttendancePage({ embedded = false }: { embedded?: boolean }) {
  const { batches } = useClassroomStore()
  const { settings } = useAppSettings()
  const classTypes = settings.classTypes
  const [students, setStudents] = useState<UserProfile[]>([])
  const [teacherGrades, setTeacherGrades] = useState<string[]>([])
  const [grade, setGrade] = useState('')
  const [batchId, setBatchId] = useState('')
  const [classType, setClassType] = useState<AttendanceClassType>('ICT Theory')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [statuses, setStatuses] = useState<Record<string, 0 | 1>>({})
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [registerReady, setRegisterReady] = useState(false)
  const skipNextLoad = useRef(false)
  useEffect(() => { Promise.all([listTeacherStudents(), getMyTeacherProfile()]).then(([studentResult, profileResult]) => { setStudents(studentResult.students); setTeacherGrades((profileResult.profile?.grades || []).filter(Boolean)) }).catch((error: Error) => toast.error(error.message || 'Could not load teacher data')) }, [])
  const availableGrades = useMemo(() => [...new Set(batches.map((item) => item.grade).filter((item): item is string => Boolean(item)).filter((item) => !teacherGrades.length || teacherGrades.includes(item)))].sort((left, right) => left.localeCompare(right, undefined, { numeric: true })), [batches, teacherGrades])
  const gradeBatches = useMemo(() => batches.filter((item) => !grade || item.grade === grade), [batches, grade])
  const availableClassTypes = useMemo(() => [...new Set(gradeBatches.flatMap((item) => item.classTypes || []))], [gradeBatches])
  const filteredBatches = useMemo(() => gradeBatches.filter((item) => !classType || (item.classTypes || []).includes(classType)), [gradeBatches, classType])
  useEffect(() => { if (!grade && availableGrades[0]) setGrade(availableGrades[0]) }, [grade, availableGrades])
  useEffect(() => { if (availableClassTypes.length && !availableClassTypes.includes(classType)) setClassType(availableClassTypes[0] as AttendanceClassType) }, [availableClassTypes, classType])
  useEffect(() => { if (!filteredBatches.some((item) => item.id === batchId)) setBatchId(filteredBatches[0]?.id || '') }, [batchId, filteredBatches])
  const batch = filteredBatches.find((item) => item.id === batchId)
  const batchStudents = useMemo(() => students.filter((student) => student.batchIds?.includes(batchId) && (!batch?.teacherUid || student.teacherIds?.includes(batch.teacherUid))).sort((a, b) => (a.studentId || '').localeCompare(b.studentId || '')), [students, batchId, batch?.teacherUid])
  useEffect(() => {
    if (!registerReady || !batchId || !date || !batchStudents.length) { setStatuses({}); return }
    if (skipNextLoad.current) { skipNextLoad.current = false; return }
    let active = true; setLoading(true)
    const defaults = Object.fromEntries(batchStudents.map((student) => [student.uid || student.id, 0 as const]))
    getAttendance(batchId, classType, date).then(({ session }) => { if (!active) return; const saved = Object.fromEntries((session?.records || []).map((record) => [record.studentUid, record.attendance])); setStatuses({ ...defaults, ...saved }) }).catch(() => { if (active) setStatuses(defaults) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [registerReady, batchId, classType, date, batchStudents.length])
  const nameOf = (student: UserProfile) => student.displayName || [student.firstName, student.lastName].filter(Boolean).join(' ') || 'Student'
  const presentCount = batchStudents.filter((student) => (statuses[student.uid || student.id] ?? 0) === 1).length
  const selectedYear = Number(date.slice(0, 4)) || new Date().getFullYear()
  const selectedMonth = Number(date.slice(5, 7)) || 1
  const daysInMonth = new Date(selectedYear, selectedMonth, 0).getDate()
  const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December']
  const openMonth = (month: number) => setDate(`${selectedYear}-${String(month).padStart(2, '0')}-01`)
  const openDay = (day: number) => setDate(`${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`)
  const cameraPath = batchId ? `/teacher/attendance/camera?batchId=${encodeURIComponent(batchId)}&classType=${encodeURIComponent(classType)}&date=${encodeURIComponent(date)}` : ''
  const copyCameraLink = async () => {
    if (!registerReady || !cameraPath) return toast.error('Create the attendance register first')
    try { await navigator.clipboard.writeText(window.location.origin + cameraPath); toast.success('Mobile camera link copied') }
    catch { toast.error('Could not copy the link. Please use Open mobile scanner.') }
  }
  const createRegister = () => {
    if (!grade || !classType || !batchId || !date) return toast.error('Select grade, class type, batch, and date first')
    if (!batchStudents.length) return toast.error('No approved students are enrolled in this teacher batch')
    setRegisterReady(true)
  }
  const save = async () => {
    if (!registerReady || !batchId || !date || !batchStudents.length) return toast.error('Create an attendance register for a batch with students first')
    setSaving(true)
    try { await saveAttendance(batchId, { classType, date, records: batchStudents.map((student) => ({ studentUid: student.uid || student.id, attendance: statuses[student.uid || student.id] ?? 0 })) }); toast.success('Attendance saved to Firestore') }
    catch (error: any) { toast.error(error.message || 'Could not save attendance') }
    finally { setSaving(false) }
  }
  const downloadTemplate = () => {
    if (!batch || !batchStudents.length) return toast.error('Select a batch with students first')
    const rows: Array<Array<string | number>> = [
      ['Magical ICT Attendance Template'], [],
      ['Batch ID', batch.id], ['Batch Name', batch.name], ['Class Type', classType], ['Date', date], [],
      ['Index Number', 'Student Name', 'Attendance (0 or 1)', 'Student UID'],
      ...batchStudents.map((student) => [student.studentId || '', nameOf(student), '', student.uid || student.id]),
    ]
    const sheet = XLSX.utils.aoa_to_sheet(rows)
    sheet['!merges'] = [XLSX.utils.decode_range('A1:D1')]
    sheet['!cols'] = [{ wch: 18 }, { wch: 34 }, { wch: 22 }, { wch: 28, hidden: true }]
    sheet['!autofilter'] = { ref: `A8:C${8 + batchStudents.length}` }
    const workbook = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(workbook, sheet, 'Attendance')
    const safeBatch = batch.name.replace(/[^a-zA-Z0-9_-]/g, '-')
    XLSX.writeFile(workbook, `${safeBatch}-${classType.replace(/\s+/g, '-')}-${date}-attendance.xlsx`)
    toast.success('Excel attendance template downloaded')
  }
  const importTemplate = async (file: File | null) => {
    if (!file) return
    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: false })
      const sheet = workbook.Sheets[workbook.SheetNames[0]]
      if (!sheet) throw new Error('The workbook does not contain a worksheet')
      const importedBatchId = String(sheet.B3?.v || '').trim()
      const importedClassType = String(sheet.B5?.v || '').trim() as AttendanceClassType
      const importedDate = String(sheet.B6?.v || '').trim()
      const importedBatch = batches.find((item) => item.id === importedBatchId)
      if (!importedBatch) throw new Error('This Excel file belongs to a batch that is not available')
      if (!classTypes.includes(importedClassType)) throw new Error('The Excel class type is invalid')
      if (!/^\d{4}-\d{2}-\d{2}$/.test(importedDate)) throw new Error('The Excel attendance date is invalid')
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { range: 7, defval: '' })
      const imported: Record<string, 0 | 1> = {}
      let validCount = 0
      for (const row of rows) {
        const uid = String(row['Student UID'] || '').trim()
        const index = String(row['Index Number'] || '').trim()
        const student = students.find((item) => (item.uid || item.id) === uid || (index && item.studentId === index))
        const value = String(row['Attendance (0 or 1)'] ?? '').trim()
        if (!student || (value !== '0' && value !== '1')) continue
        imported[student.uid || student.id] = value === '1' ? 1 : 0; validCount += 1
      }
      if (!validCount) throw new Error('No valid 0 or 1 attendance values were found')
      const importedStudents = students.filter((student) => student.batchIds?.includes(importedBatchId))
      const defaults = Object.fromEntries(importedStudents.map((student) => [student.uid || student.id, 0 as const]))
      skipNextLoad.current = importedBatchId !== batchId || importedClassType !== classType || importedDate !== date; setBatchId(importedBatchId); setClassType(importedClassType); setDate(importedDate); setRegisterReady(true); setStatuses({ ...defaults, ...imported })
      toast.success(`${validCount} attendance values imported. Review the table, then save.`)
    } catch (error: any) { toast.error(error.message || 'Could not read this Excel file') }
  }
  return <div className='space-y-8'>
    {!embedded && <div><p className='text-sm font-medium text-primary'>Class records</p><h1 className='mt-1 text-3xl font-bold'>ICT Attendance</h1><p className='mt-2 text-muted-foreground'>Record student attendance manually with 0/1 toggles or import the completed Excel template.</p></div>}
    <Card>
      <CardHeader><CardTitle className='flex items-center gap-2'><CalendarCheck className='h-5 w-5 text-primary' />Attendance register</CardTitle><CardDescription>Select grade, class type, batch, and date. Only students enrolled with this teacher are shown and can be marked.</CardDescription></CardHeader>
      <CardContent className='space-y-5'>
        <div className='space-y-3 rounded-xl border bg-muted/20 p-4'>
          <div className='flex flex-col gap-3 sm:flex-row sm:items-end'>
            <label className='w-36 text-sm font-medium'>Attendance year<input type='number' min='2020' max='2100' value={selectedYear} onChange={(event) => setDate(`${event.target.value}-${String(selectedMonth).padStart(2, '0')}-01`)} className='mt-1 h-9 w-full rounded-lg border bg-background px-3' /></label>
            <div className='flex-1'><p className='mb-2 text-sm font-medium'>Open a monthly table</p><div className='grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-6'>{monthNames.map((name, index) => <button key={name} type='button' onClick={() => openMonth(index + 1)} className={`rounded-lg border px-2 py-2 text-xs font-medium ${selectedMonth === index + 1 ? 'border-primary bg-primary text-primary-foreground' : 'bg-background hover:border-primary/60'}`}>{name}</button>)}</div></div>
          </div>
          <div><p className='mb-2 text-sm font-medium'>{monthNames[selectedMonth - 1]} dates</p><div className='flex flex-wrap gap-1.5'>{Array.from({ length: daysInMonth }, (_, index) => index + 1).map((day) => <button key={day} type='button' onClick={() => openDay(day)} className={`h-9 w-9 rounded-md border text-xs font-semibold ${Number(date.slice(8, 10)) === day ? 'border-primary bg-primary text-primary-foreground' : 'bg-background hover:border-primary/60'}`}>{day}</button>)}</div></div>
        </div>
        <div className='grid gap-3 sm:grid-cols-2 xl:grid-cols-4'><label className='text-sm font-medium'>Grade<select value={grade} onChange={(event) => { setRegisterReady(false); setGrade(event.target.value); setBatchId('') }} className='mt-1 h-9 w-full rounded-lg border bg-background px-3 text-sm'><option value=''>Select grade</option>{availableGrades.map((item) => <option key={item} value={item}>{item}</option>)}</select></label><label className='text-sm font-medium'>Class type<select value={classType} onChange={(event) => { setRegisterReady(false); setClassType(event.target.value as AttendanceClassType); setBatchId('') }} className='mt-1 h-9 w-full rounded-lg border bg-background px-3 text-sm'><option value=''>Select class type</option>{availableClassTypes.map((type) => <option key={type} value={type}>{type}</option>)}</select></label><label className='text-sm font-medium'>Batch<select value={batchId} onChange={(event) => { setRegisterReady(false); setBatchId(event.target.value) }} className='mt-1 h-9 w-full rounded-lg border bg-background px-3 text-sm'><option value=''>Select batch</option>{filteredBatches.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className='text-sm font-medium'>Date<input type='date' value={date} onChange={(event) => { setRegisterReady(false); setDate(event.target.value) }} className='mt-1 h-9 w-full rounded-lg border bg-background px-3 text-sm' /></label></div>
        <div className='flex flex-col gap-2 sm:flex-row sm:justify-end'><Button disabled={!grade || !classType || !batchId || !date} onClick={createRegister}><CalendarCheck className='h-4 w-4' />{registerReady ? 'Attendance register open' : 'Create attendance register'}</Button>{registerReady && <><Button variant='outline' onClick={() => void copyCameraLink()}><Copy className='h-4 w-4' />Copy camera link</Button><Link href={cameraPath} target='_blank'><Button variant='outline'><ExternalLink className='h-4 w-4' />Open mobile scanner</Button></Link></>}</div><p className='text-right text-xs text-muted-foreground'>Copy this link to the teacher phone. Opening it starts the secure camera scanner for this selected register.</p>
        <QrAttendanceCamera batchId={registerReady ? batchId : ''} classType={classType} date={date} onPresent={(uid) => setStatuses((current) => ({ ...current, [uid]: 1 }))} />
        <div className='flex flex-col gap-3 rounded-xl border border-dashed p-4 lg:flex-row lg:items-center lg:justify-between'><div><p className='font-semibold'>Excel attendance option</p><p className='text-sm text-muted-foreground'>Download the selected batch template, fill only the blank Attendance column with 0 or 1, then upload it here.</p></div><div className='flex flex-wrap gap-2'><Button variant='outline' disabled={!registerReady || !batchStudents.length} onClick={downloadTemplate}><Download className='h-4 w-4' />Download Excel template</Button><label className='inline-flex h-9 cursor-pointer items-center gap-2 rounded-md bg-secondary px-4 text-sm font-medium'><Upload className='h-4 w-4' />Upload completed Excel<input className='hidden' type='file' accept='.xlsx,.xls' onChange={(event) => { void importTemplate(event.target.files?.[0] || null); event.target.value = '' }} /></label></div></div>
      </CardContent>
    </Card>
    <Card><CardHeader><div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'><div><CardTitle className='flex items-center gap-2'><FileSpreadsheet className='h-5 w-5 text-primary' />{batch?.name || 'Student attendance table'}</CardTitle><CardDescription>{date} · {classType} · {presentCount} present / {batchStudents.length} students</CardDescription></div><Button disabled={saving || loading || !registerReady || !batchStudents.length} onClick={() => void save()}><Save className='h-4 w-4' />{saving ? 'Saving...' : 'Save attendance'}</Button></div></CardHeader><CardContent><div className='overflow-x-auto rounded-xl border'><table className='w-full min-w-[620px] text-left'><thead className='border-b bg-muted/50 text-sm'><tr><th className='px-4 py-3'>Index number</th><th className='px-4 py-3'>Student name</th><th className='w-60 px-4 py-3'>Attendance</th></tr></thead><tbody>{registerReady && batchStudents.map((student) => { const uid = student.uid || student.id; const value = statuses[uid] ?? 0; return <tr key={uid} className='border-b last:border-0'><td className='px-4 py-3 font-mono text-sm'>{student.studentId || 'Pending'}</td><td className='px-4 py-3 font-medium'>{nameOf(student)}</td><td className='px-4 py-3'><div className='inline-flex rounded-lg border bg-background p-1'><button className={`rounded-md px-4 py-1.5 text-sm font-bold ${value === 1 ? 'bg-emerald-600 text-white' : 'text-muted-foreground'}`} onClick={() => setStatuses((current) => ({ ...current, [uid]: 1 }))}>1 · Present</button><button className={`rounded-md px-4 py-1.5 text-sm font-bold ${value === 0 ? 'bg-red-600 text-white' : 'text-muted-foreground'}`} onClick={() => setStatuses((current) => ({ ...current, [uid]: 0 }))}>0 · Absent</button></div></td></tr>})}{!registerReady && <tr><td colSpan={3} className='px-4 py-12 text-center text-sm text-muted-foreground'>Select Grade, Class type, Batch and Date, then click Create attendance register.</td></tr>}{registerReady && !loading && batchStudents.length === 0 && <tr><td colSpan={3} className='px-4 py-12 text-center text-sm text-muted-foreground'>No approved students are enrolled in this teacher batch.</td></tr>}{loading && <tr><td colSpan={3} className='px-4 py-12 text-center text-sm text-muted-foreground'>Loading saved attendance...</td></tr>}</tbody></table></div></CardContent></Card>
  </div>
}