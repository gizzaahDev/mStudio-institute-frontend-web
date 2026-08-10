'use client'

import { QrCode } from 'lucide-react'
import TeacherAttendancePage from '@/app/teacher/attendance/page'

export default function ScanPage() {
  return <div className='space-y-6'>
    <div><p className='text-primary'>Quick update</p><h1 className='flex items-center gap-2 text-3xl font-bold'><QrCode className='h-7 w-7' />QR Attendance</h1><p className='text-muted-foreground'>Create a register with Grade, Class type, Batch and Date, then scan QR codes or copy the secure mobile-camera link.</p></div>
    <TeacherAttendancePage embedded />
  </div>
}
