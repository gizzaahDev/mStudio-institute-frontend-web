'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/lib/auth-context'

export function TeacherIdentityWelcome() {
  const { user, profile, role } = useAuth()
  const [open, setOpen] = useState(false)
  useEffect(() => { if (role !== 'teacher' || !user?.uid) return; const key = 'magical-ict:teacher-identity:' + user.uid; if (!sessionStorage.getItem(key)) { sessionStorage.setItem(key, 'shown'); setOpen(true) } }, [role, user?.uid])
  if (!open || role !== 'teacher') return null
  const name = profile?.displayName || user?.displayName || 'Teacher'
  const id = profile?.teacherPublicId || profile?.teacherCode || 'Preparing your teacher ID...'
  return <div className='fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-4'><section className='w-full max-w-md rounded-2xl border bg-card p-7 text-center shadow-2xl'><p className='text-sm font-medium text-primary'>Teacher account</p><h2 className='mt-3 text-3xl font-bold'>{name}</h2><p className='mt-3 text-xl font-semibold tracking-wider text-primary'>{id}</p><p className='mt-3 text-sm text-muted-foreground'>This is your unique teacher ID.</p><Button className='mt-6' onClick={() => setOpen(false)}>Continue</Button></section></div>
}