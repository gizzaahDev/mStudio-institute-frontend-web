'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { SpaceBuilder } from '@/components/classroom/space-builder'
import { useAppSettings } from '@/lib/app-settings-context'
import { useAuth } from '@/lib/auth-context'
import { createBatch as saveBatch, deleteBatch as removeBatch, getMyTeacherProfile, listBatches, updateBatch as saveBatchChanges, type FirestoreBatch } from '@/lib/backend-api'
import { Pencil, Plus, Trash2, Users } from 'lucide-react'
import { toast } from 'react-hot-toast'

export default function TeacherClassesPage({ manageOnly = false }: { manageOnly?: boolean }) {
  const { settings } = useAppSettings()
  const { profile } = useAuth()
  const [teacherClassTypes, setTeacherClassTypes] = useState<string[]>([])
  const [teacherGrades, setTeacherGrades] = useState<string[]>([])
  const classTypes = teacherClassTypes.length ? teacherClassTypes : settings.classTypes
  const [batches, setBatches] = useState<FirestoreBatch[]>([])
  const store = { batches }
  const [batchName, setBatchName] = useState('')
  const institute = String((profile as { activeInstituteName?: string } | null)?.activeInstituteName || 'Institute workspace')
  const [grade, setGrade] = useState('')
  const [enrollmentKey, setEnrollmentKey] = useState('')
  const [selectedBatch, setSelectedBatch] = useState('')
  const [editingBatchId, setEditingBatchId] = useState<string | null>(null)
  const [selectedClassTypes, setSelectedClassTypes] = useState<string[]>([])
  const [filterGrade, setFilterGrade] = useState('')
  const [filterClassType, setFilterClassType] = useState('')
  const [hasUnsavedEditorChanges, setHasUnsavedEditorChanges] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [isMounted, setIsMounted] = useState(false)

  useEffect(() => { setIsMounted(true) }, [])
  useEffect(() => { Promise.all([listBatches(), getMyTeacherProfile()]).then(([batchResult, profileResult]) => { setBatches(batchResult.batches); setTeacherClassTypes((profileResult.profile?.classTypes || []).filter(Boolean)) }).catch(() => toast.error('Could not load Firestore batches')) }, [])
  const createBatch = async () => {
    if (!batchName.trim()) return toast.error('Enter a batch name')
    if (!grade || enrollmentKey.trim().length < 4) return toast.error('Select a grade and enter an enrolment key (at least 4 characters)')
    try {
      if (!selectedClassTypes.length) return toast.error('Choose at least one class type')
      const { batch } = await saveBatch({ name: batchName.trim(), institute, year: batchName.match(/\d{4}/)?.[0] ?? new Date().getFullYear().toString(), grade, enrollmentKey: enrollmentKey.trim(), classTypes: selectedClassTypes })
      setBatches((current) => [...current, batch])
      setSelectedBatch(batch.id)
      setBatchName(''); setGrade(''); setEnrollmentKey(''); setSelectedClassTypes([])
      toast.success('Batch saved to Firestore')
    } catch (error: any) { toast.error(error.message || 'Could not create batch') }
  }
  const beginEdit = (item: FirestoreBatch) => { setEditingBatchId(item.id); setBatchName(item.name); setGrade(item.grade || ''); setEnrollmentKey(item.enrollmentKey || ''); setSelectedClassTypes(item.classTypes || []) }
  const saveEdit = async () => {
    const item = batches.find((entry) => entry.id === editingBatchId)
    if (!item || !batchName.trim()) return toast.error('Enter a batch name')
    if (!grade || enrollmentKey.trim().length < 4) return toast.error('Select a grade and enter an enrolment key (at least 4 characters)')
    try {
      if (!selectedClassTypes.length) return toast.error('Choose at least one class type')
      const { batch } = await saveBatchChanges(item.id, { name: batchName.trim(), institute: institute.trim(), year: item.year, grade, enrollmentKey, classTypes: selectedClassTypes })
      setBatches((current) => current.map((entry) => entry.id === batch.id ? batch : entry))
      setEditingBatchId(null); setBatchName(''); setGrade(''); setEnrollmentKey(''); setSelectedClassTypes([])
      toast.success('Batch updated in Firestore')
    } catch (error: any) { toast.error(error.message || 'Could not update batch') }
  }
  const remove = async (item: FirestoreBatch) => {
    if (!window.confirm('Delete this batch? Its ICT Space will no longer be available to students.')) return
    try {
      await removeBatch(item.id)
      setBatches((current) => current.filter((entry) => entry.id !== item.id))
      if (selectedBatch === item.id) setSelectedBatch('')
      if (editingBatchId === item.id) { setEditingBatchId(null); setBatchName('') }
      toast.success('Batch deleted')
    } catch (error: any) { toast.error(error.message || 'Could not delete batch') }
  }

  const gradeOptions = teacherGrades
  const classTypePicker = <div className="rounded-xl border p-4 md:col-span-2"><p className="font-semibold">Batch class types</p><p className="mt-1 text-sm text-muted-foreground">Select the lesson types included in this batch.</p><div className="mt-3 flex flex-wrap gap-2">{classTypes.map((type) => <Button key={type} type="button" size="sm" variant={selectedClassTypes.includes(type) ? 'default' : 'outline'} onClick={() => setSelectedClassTypes((current) => current.includes(type) ? current.filter((item) => item !== type) : [...current, type])}>{type}</Button>)}</div></div>
  const requestCloseEditor = () => {
    if (hasUnsavedEditorChanges) { setConfirmDiscard(true); return }
    setSelectedBatch('')
  }
  const discardEditorAndClose = () => {
    setConfirmDiscard(false)
    setHasUnsavedEditorChanges(false)
    setSelectedBatch('')
  }
  const batch = batches.find((item) => item.id === selectedBatch)
  const visibleBatches = batches.filter((item) => (!filterGrade || item.grade === filterGrade) && (!filterClassType || item.classTypes?.includes(filterClassType)))
  const editingForm = editingBatchId ? <Card>
    <CardHeader><CardTitle className="flex items-center gap-2"><Pencil className="h-5 w-5 text-primary" />Edit batch</CardTitle></CardHeader>
    <CardContent className="grid gap-3 md:grid-cols-2">
      <Input value={batchName} onChange={(event) => setBatchName(event.target.value)} placeholder="Batch name" />
      {classTypePicker}
      <Button onClick={saveEdit}>Save changes</Button>
      <Button variant="outline" onClick={() => { setEditingBatchId(null); setBatchName('') }}>Cancel</Button>
    </CardContent>
  </Card> : null


  return <div className="space-y-8">
    {manageOnly && editingForm}
    <div><p className="text-sm font-medium text-primary">{settings.subjectName} classroom</p><h1 className="mt-1 text-3xl font-bold">Batches and {settings.spaceName}</h1><p className="mt-2 text-muted-foreground">Create a batch, select it, and publish all learning materials from the customizable space editor.</p></div>
    {!manageOnly && <>
    <Card><CardHeader><CardTitle className="flex items-center gap-2"><Plus className="h-5 w-5 text-primary" />Create a batch</CardTitle><CardDescription>Example: 2026 O/L - Seththaru Institute</CardDescription></CardHeader><CardContent className="grid gap-3 md:grid-cols-4"><Input value={batchName} onChange={(event) => setBatchName(event.target.value)} placeholder="Example: 2026 O/L Revision" /><select value={grade} onChange={(event) => setGrade(event.target.value)} className="h-9 rounded-lg border bg-background px-3 text-sm"><option value="">Select grade</option>{gradeOptions.map((item) => <option key={item} value={item}>{item}</option>)}</select><Input value={enrollmentKey} onChange={(event) => setEnrollmentKey(event.target.value)} placeholder="Enrolment key" />{classTypePicker}<Button disabled={!gradeOptions.length} onClick={createBatch}>Create batch</Button></CardContent></Card>
    </>}
    {manageOnly && <>
    <Card><CardHeader><CardTitle>Manage batches</CardTitle><CardDescription>Filter by grade and class type, then choose Manage batch to open that batch ICT Space editor.</CardDescription></CardHeader><CardContent className="grid gap-3 md:grid-cols-2"><select value={filterGrade} onChange={(event) => setFilterGrade(event.target.value)} className="h-9 rounded-lg border bg-background px-3 text-sm"><option value="">All grades</option>{gradeOptions.map((item) => <option key={item} value={item}>{item}</option>)}</select><select value={filterClassType} onChange={(event) => setFilterClassType(event.target.value)} className="h-9 rounded-lg border bg-background px-3 text-sm"><option value="">All class types</option>{classTypes.map((type) => <option key={type} value={type}>{type}</option>)}</select></CardContent></Card>
    {visibleBatches.length > 0 && <div className="grid gap-4 lg:grid-cols-2">{visibleBatches.map((item) => <Card key={item.id} className={selectedBatch === item.id ? 'ring-2 ring-primary/40' : ''}><CardHeader><div className="flex items-start justify-between gap-3"><div><CardTitle>{item.name}</CardTitle><CardDescription>{item.institute} - {item.year}</CardDescription></div><Button size="sm" variant={selectedBatch === item.id ? 'default' : 'outline'} onClick={() => setSelectedBatch(item.id)}>{selectedBatch === item.id ? 'Managing now' : 'Manage batch'}</Button></div></CardHeader><CardContent className="flex items-center justify-between gap-3"><p className="flex items-center gap-2 text-sm text-muted-foreground"><Users className="h-4 w-4" />{(item.studentIds ?? []).length} students</p><div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => beginEdit(item)}><Pencil className="mr-1 h-3.5 w-3.5" />Edit</Button><Button size="sm" variant="destructive" onClick={() => remove(item)}><Trash2 className="mr-1 h-3.5 w-3.5" />Delete</Button></div></CardContent></Card>)}</div>}
    {batch && isMounted ? createPortal(<div className="fixed inset-0 z-[1000] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={`Manage ${batch.name} ICT Space`}><section className="flex h-[94vh] w-full max-w-7xl flex-col overflow-hidden rounded-t-2xl border bg-background shadow-2xl sm:rounded-2xl"><header className="flex shrink-0 items-center justify-between gap-4 border-b p-4"><div><p className="text-sm text-primary">Manage batch space</p><h2 className="text-xl font-bold">{batch.name}</h2></div><Button variant="outline" onClick={requestCloseEditor}>Close</Button></header><div className="flex-1 overflow-y-auto p-4 sm:p-6"><SpaceBuilder batchId={batch.id} batchName={batch.name} onUnsavedChangesChange={setHasUnsavedEditorChanges} /></div></section>{confirmDiscard && <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/45 p-4"><section className="w-full max-w-md rounded-2xl border bg-background p-5 shadow-2xl" role="alertdialog" aria-modal="true" aria-labelledby="discard-editor-title"><h3 id="discard-editor-title" className="text-lg font-bold">Discard unsaved changes?</h3><p className="mt-2 text-sm text-muted-foreground">You have unpublished or edited content in this ICT Space editor. Choose Keep editing to return to your work, or discard it and close this batch.</p><div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><Button variant="outline" onClick={() => setConfirmDiscard(false)}>Keep editing</Button><Button variant="destructive" onClick={discardEditorAndClose}>Discard changes</Button></div></section></div>}</div>, document.body) : <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">Select Manage batch to open its ICT Space editor.</CardContent></Card>}
    </>}

  </div>
}
