'use client'

import { useState } from 'react'
import { Info, ShieldCheck, X } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function SecurityInfo() {
  const [open, setOpen] = useState(false)
  return <div className='relative'>
    <Button variant='ghost' size='icon' onClick={() => setOpen((value) => !value)} aria-label='Security information' title='Security information'><ShieldCheck className='h-4 w-4' /></Button>
    {open && <div className='absolute right-0 top-11 z-[70] w-80 rounded-xl border bg-popover p-4 text-popover-foreground shadow-xl'>
      <div className='flex items-start justify-between gap-3'><div className='flex items-center gap-2'><Info className='h-4 w-4 text-primary' /><p className='font-semibold'>Your data security</p></div><Button size='icon' variant='ghost' onClick={() => setOpen(false)} aria-label='Close security information'><X className='h-4 w-4' /></Button></div>
      <p className='mt-3 text-sm text-muted-foreground'>Your connection uses HTTPS/TLS encryption. Data stored in Firebase is encrypted at rest and access is restricted by your account role.</p>
      <p className='mt-2 text-sm text-muted-foreground'>This portal is not end-to-end encrypted because the system must securely process attendance, assignments, reports, and permission checks.</p>
    </div>}
  </div>
}