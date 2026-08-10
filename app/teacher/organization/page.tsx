'use client'

import { useEffect, useState } from 'react'
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage'
import { Camera, Save, UserRound } from 'lucide-react'
import { toast } from 'react-hot-toast'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { getMyTeacherProfile, saveTeacherProfile, type TeacherPublicProfile } from '@/lib/backend-api'
import { storage } from '@/lib/firebase'
import { useAuth } from '@/lib/auth-context'
import { useAppSettings } from '@/lib/app-settings-context'

const emptyProfile: Omit<TeacherPublicProfile, 'teacherUid' | 'updatedAt'> = { displayName: '', imageUrl: '', about: '', aboutBlocks: [], photoFrame: { size: 'medium', shape: 'rounded', fit: 'cover', positionX: 50, positionY: 50 }, phone: '', email: '', phones: [], emails: [], grades: [], subjects: [], classTypes: [], monthlyFee: 0, totalFee: 0, instituteIds: [] }
const frameClass = (shape?: string) => ({ square: 'rounded-none', rounded: 'rounded-2xl', circle: 'rounded-full', soft: 'rounded-[2rem]', pill: 'rounded-[40%]', hexagon: '[clip-path:polygon(25%_6%,75%_6%,100%_50%,75%_94%,25%_94%,0_50%)]', diamond: '[clip-path:polygon(50%_0,100%_50%,50%_100%,0_50%)]', arch: 'rounded-t-[48%] rounded-b-xl', ticket: 'rounded-[28%_8%_28%_8%]', squircle: 'rounded-[34%]' }[shape || 'rounded'] || 'rounded-2xl')
const split = (value: string) => value.split(/[\n,]/).map((item) => item.trim()).filter(Boolean)

export default function TeacherOrganizationPage() {
  const { user, profile: account, refreshProfile } = useAuth()
  const { settings } = useAppSettings()
  const teacherUid = user?.uid || account?.uid || account?.id || ''
  const [profile, setProfile] = useState(emptyProfile)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)

  useEffect(() => { void getMyTeacherProfile().then(({ profile }) => { if (profile) setProfile({ ...emptyProfile, ...profile }) }).catch((error: Error) => toast.error(error.message || 'Could not load profile')).finally(() => setLoading(false)) }, [])
  const uploadPhoto = async (file: File | null) => {
    if (!file || !teacherUid) return
    if (!file.type.startsWith('image/')) return toast.error('Choose an image file')
    setUploading(true)
    try { const target = ref(storage, 'teacher-profiles/' + teacherUid + '/' + Date.now() + '-' + file.name.replace(/[^a-zA-Z0-9._-]/g, '-')); await uploadBytes(target, file, { contentType: file.type }); const imageUrl = await getDownloadURL(target); setProfile((current) => ({ ...current, imageUrl })); toast.success('Image uploaded. Save your profile to publish it.') }
    catch (error: any) { toast.error(error.message || 'Could not upload image') }
    finally { setUploading(false) }
  }
  const save = async () => {
    if (!teacherUid || !profile.displayName.trim()) return toast.error('Enter your teacher name')
    setSaving(true)
    try { await saveTeacherProfile(teacherUid, { ...profile, displayName: profile.displayName.trim(), phones: split((profile.phones || []).join('\n')), emails: split((profile.emails || []).join('\n')), classTypes: split((profile.classTypes || []).join(', ')) }); await refreshProfile(); toast.success('Teacher profile saved') }
    catch (error: any) { toast.error(error.message || 'Could not save profile') }
    finally { setSaving(false) }
  }
  const toggle = (key: 'grades' | 'subjects', value: string) => setProfile((current) => ({ ...current, [key]: (current[key] || []).includes(value) ? (current[key] || []).filter((item) => item !== value) : [...(current[key] || []), value] }))
  const overlay = settings.teacherImageFrame.overlayUrl ? <img src={settings.teacherImageFrame.overlayUrl} alt={settings.teacherImageFrame.overlayLabel || 'Teacher frame overlay'} className='pointer-events-none absolute -top-5 left-1/2 h-12 w-12 -translate-x-1/2 object-contain' /> : settings.teacherImageFrame.overlayLabel === 'Christmas cap' ? <span aria-label='Christmas cap' className='pointer-events-none absolute -top-5 left-1/2 h-10 w-12 -translate-x-1/2 rounded-t-full bg-red-500 before:absolute before:bottom-0 before:left-0 before:h-3 before:w-full before:bg-white after:absolute after:-right-1 after:-top-1 after:h-4 after:w-4 after:rounded-full after:bg-white' /> : null
  return <div className='space-y-7'>
    <div><p className='text-sm font-medium text-primary'>Teacher account</p><h1 className='mt-1 text-3xl font-bold'>My Profile</h1><p className='mt-2 text-muted-foreground'>Manage your public teacher details. Profile frame styling is controlled by the administrator in TAPP Manage.</p><p className='mt-3 inline-flex rounded-full border bg-primary/5 px-3 py-1 text-sm font-semibold text-primary'>Teacher ID: {account?.teacherPublicId || account?.teacherCode || 'Loading...'}</p></div>
    <Card><CardHeader><CardTitle>Teacher public profile, class and fee defaults</CardTitle><CardDescription>Your saved picture is used in the teacher sidebar and students' teacher information pages.</CardDescription></CardHeader><CardContent className='space-y-6'>
      <div className='flex flex-col gap-5 sm:flex-row'><div className={'relative h-28 w-28 shrink-0 overflow-visible border bg-muted ' + frameClass(settings.teacherImageFrame.shape)}>{profile.imageUrl ? <img src={profile.imageUrl} alt='Teacher' className='h-full w-full object-cover' /> : <div className='flex h-full w-full items-center justify-center'><UserRound className='h-12 w-12 text-muted-foreground' /></div>}{overlay}</div><div className='space-y-2'><p className='text-sm font-medium'>Teacher image</p><label className='inline-flex cursor-pointer items-center gap-2 rounded-md border px-4 py-2 text-sm font-medium'><Camera className='h-4 w-4' />{uploading ? 'Uploading...' : 'Choose image'}<input hidden type='file' accept='image/*' disabled={uploading} onChange={(event) => void uploadPhoto(event.target.files?.[0] || null)} /></label><p className='text-xs text-muted-foreground'>The active {settings.teacherImageFrame.shape} frame is managed by the administrator.</p></div></div>
      <div className='grid gap-4 md:grid-cols-2'><label className='text-sm font-medium'>Teacher name<Input className='mt-1' value={profile.displayName} onChange={(event) => setProfile((current) => ({ ...current, displayName: event.target.value }))} /></label><label className='text-sm font-medium'>Public email<Input className='mt-1' type='email' value={profile.email || ''} onChange={(event) => setProfile((current) => ({ ...current, email: event.target.value, emails: split(event.target.value) }))} /></label><label className='text-sm font-medium'>Public phone<Input className='mt-1' value={profile.phone || ''} onChange={(event) => setProfile((current) => ({ ...current, phone: event.target.value, phones: split(event.target.value) }))} /></label><label className='text-sm font-medium'>Class types (comma separated)<Input className='mt-1' value={(profile.classTypes || []).join(', ')} onChange={(event) => setProfile((current) => ({ ...current, classTypes: split(event.target.value) }))} placeholder='Theory, Paper Class' /></label><label className='text-sm font-medium'>Default monthly fee (LKR)<Input className='mt-1' type='number' min='0' value={profile.monthlyFee || ''} onChange={(event) => setProfile((current) => ({ ...current, monthlyFee: Number(event.target.value || 0) }))} /></label><label className='text-sm font-medium'>Default total fee (LKR)<Input className='mt-1' type='number' min='0' value={profile.totalFee || ''} onChange={(event) => setProfile((current) => ({ ...current, totalFee: Number(event.target.value || 0) }))} /></label><label className='text-sm font-medium md:col-span-2'>About teacher<textarea className='mt-1 min-h-28 w-full rounded-lg border bg-background p-3' value={profile.about || ''} onChange={(event) => setProfile((current) => ({ ...current, about: event.target.value }))} /></label></div>
      <section><p className='mb-2 text-sm font-medium'>Grades you teach</p><div className='flex flex-wrap gap-2'>{settings.teacherGrades.map((grade) => <Button key={grade} type='button' size='sm' variant={(profile.grades || []).includes(grade) ? 'default' : 'outline'} onClick={() => toggle('grades', grade)}>{grade}</Button>)}</div></section>
      <section><p className='mb-2 text-sm font-medium'>Subjects you teach</p><div className='flex flex-wrap gap-2'>{settings.teacherSubjects.map((subject) => <Button key={subject} type='button' size='sm' variant={(profile.subjects || []).includes(subject) ? 'default' : 'outline'} onClick={() => toggle('subjects', subject)}>{subject}</Button>)}</div></section>
      <Button disabled={loading || saving || uploading} onClick={() => void save()}><Save className='h-4 w-4' />{saving ? 'Saving...' : 'Save public profile'}</Button>
    </CardContent></Card>
  </div>
}