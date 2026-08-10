'use client'

import Link from 'next/link'
import { useMemo } from 'react'
import { useSearchParams } from 'next/navigation'
import { Camera, ChevronLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { QrAttendanceCamera } from '@/components/attendance/qr-attendance-camera'
import { useClassroomStore } from '@/lib/classroom-store'

export default function MobileAttendanceCameraPage() {
  const params = useSearchParams()
  const { batches } = useClassroomStore()
  const batchId = params.get('batchId') || ''
  const classType = params.get('classType') || ''
  const date = params.get('date') || ''
  const batch = useMemo(() => batches.find((item) => item.id === batchId), [batches, batchId])
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date)
  const validRegister = Boolean(batch && classType && validDate && (batch?.classTypes || []).includes(classType))

  return <div className='mx-auto max-w-2xl space-y-5'>
    <div className='flex items-center justify-between gap-3'>
      <div><p className='text-sm font-medium text-primary'>Mobile attendance</p><h1 className='mt-1 text-3xl font-bold'>Camera scanner</h1></div>
      <Link href='/teacher/attendance'><Button variant='outline'><ChevronLeft className='h-4 w-4' />Attendance</Button></Link>
    </div>
    {!validRegister ? <Card><CardContent className='py-12 text-center text-muted-foreground'>This camera link is incomplete or the selected class is no longer available. Create a new attendance register and copy its camera link again.</CardContent></Card> : <Card>
      <CardHeader><CardTitle className='flex items-center gap-2'><Camera className='h-5 w-5 text-primary' />{batch?.name || 'Selected batch'}</CardTitle><CardDescription>{batch?.grade || 'Grade not set'} � {classType} � {date}. Open the camera and scan each student QR code. Each valid scan is saved as Present immediately.</CardDescription></CardHeader>
      <CardContent><QrAttendanceCamera batchId={batchId} classType={classType} date={date} onPresent={() => undefined} /></CardContent>
    </Card>}
  </div>
}
