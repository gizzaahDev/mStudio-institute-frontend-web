'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { BadgeCheck, Building2, Loader2, Search, WalletCards } from 'lucide-react'
import { toast } from 'react-hot-toast'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { listInstitutes, listPayments, savePayment, updateStudentPaymentProfile, type Institute, type PaymentRecord } from '@/lib/backend-api'

const months = ['January','February','March','April','May','June','July','August','September','October','November','December']

export function PaymentsManager({ embedded = false }: { embedded?: boolean }) {
  const today = new Date()
  const [institutes, setInstitutes] = useState<Institute[]>([])
  const [instituteId, setInstituteId] = useState('')
  const [year, setYear] = useState(today.getFullYear())
  const [month, setMonth] = useState(today.getMonth() + 1)
  const [rows, setRows] = useState<PaymentRecord[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [savingUid, setSavingUid] = useState('')

  useEffect(() => { void listInstitutes().then(({ institutes: items }) => { setInstitutes(items); setInstituteId((current) => current || items.find((item) => item.active)?.id || items[0]?.id || '') }).catch((error) => toast.error(error.message)).finally(() => setLoading(false)) }, [])
  const load = useCallback(async () => {
    if (!instituteId) { setRows([]); return }
    setLoading(true)
    try { const result = await listPayments(instituteId, year, month); setRows(result.payments || []) }
    catch (error: any) { toast.error(error.message || 'Could not load payment register') }
    finally { setLoading(false) }
  }, [instituteId, year, month])
  useEffect(() => { void load() }, [load])

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase()
    return !term ? rows : rows.filter((row) => [row.studentId, row.studentName, row.grade].join(' ').toLowerCase().includes(term))
  }, [query, rows])
  const paidCount = rows.filter((row) => row.paid && !row.freeCard).length
  const freeCount = rows.filter((row) => row.freeCard).length

  const setPaid = async (row: PaymentRecord, paid: boolean) => {
    setSavingUid(row.studentUid + '-paid')
    setRows((items) => items.map((item) => item.studentUid === row.studentUid ? { ...item, paid } : item))
    try { await savePayment(row.studentUid, { instituteId, year, month, paid }); toast.success(paid ? 'Marked as paid' : 'Payment removed') }
    catch (error: any) { setRows((items) => items.map((item) => item.studentUid === row.studentUid ? { ...item, paid: row.paid } : item)); toast.error(error.message || 'Could not update payment') }
    finally { setSavingUid('') }
  }
  const setFree = async (row: PaymentRecord, freeCard: boolean) => {
    setSavingUid(row.studentUid + '-free')
    setRows((items) => items.map((item) => item.studentUid === row.studentUid ? { ...item, freeCard } : item))
    try { await updateStudentPaymentProfile(row.studentUid, { freeCard }); toast.success(freeCard ? 'Free card enabled' : 'Free card removed') }
    catch (error: any) { setRows((items) => items.map((item) => item.studentUid === row.studentUid ? { ...item, freeCard: row.freeCard } : item)); toast.error(error.message || 'Could not update free card') }
    finally { setSavingUid('') }
  }

  return <div className='space-y-6'>
    {!embedded && <div><p className='text-sm font-medium text-primary'>Finance management</p><h1 className='mt-1 text-3xl font-bold'>Student Payments</h1><p className='mt-2 text-muted-foreground'>A separate monthly register for each institute. Free-card students remain clearly identified.</p></div>}
    <div className='grid gap-4 sm:grid-cols-3'>
      <Card><CardContent className='pt-6'><p className='text-sm text-muted-foreground'>Students</p><p className='mt-2 text-3xl font-bold'>{rows.length}</p></CardContent></Card>
      <Card><CardContent className='pt-6'><p className='text-sm text-muted-foreground'>Paid this month</p><p className='mt-2 text-3xl font-bold text-emerald-500'>{paidCount}</p></CardContent></Card>
      <Card><CardContent className='pt-6'><p className='text-sm text-muted-foreground'>Free cards</p><p className='mt-2 text-3xl font-bold text-primary'>{freeCount}</p></CardContent></Card>
    </div>
    <Card><CardHeader><CardTitle className='flex items-center gap-2'><WalletCards className='h-5 w-5 text-primary' />Monthly register</CardTitle><CardDescription>Select the institute and month before updating payments.</CardDescription></CardHeader><CardContent className='space-y-5'>
      <div className='grid gap-3 md:grid-cols-[minmax(220px,1fr)_140px]'>
        <label className='text-sm font-medium'>Institute<select className='mt-1 h-10 w-full rounded-md border bg-background px-3' value={instituteId} onChange={(event) => setInstituteId(event.target.value)}><option value=''>Select institute</option>{institutes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label className='text-sm font-medium'>Year<Input className='mt-1' type='number' min={2020} max={2100} value={year} onChange={(event) => setYear(Number(event.target.value))} /></label>
      </div>
      <div><p className='mb-2 text-sm font-medium'>Open a monthly table</p><div className='grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6'>{months.map((name, index) => <button key={name} type='button' onClick={() => setMonth(index + 1)} className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${month === index + 1 ? 'border-primary bg-primary text-primary-foreground' : 'bg-background hover:border-primary/60 hover:text-primary'}`}>{name}</button>)}</div></div>
      <div className='relative'><Search className='absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' /><Input className='pl-9' value={query} onChange={(event) => setQuery(event.target.value)} placeholder='Search index, student name, or grade' /></div>
      {loading ? <div className='flex items-center justify-center gap-2 py-12 text-muted-foreground'><Loader2 className='h-5 w-5 animate-spin' />Loading register...</div> : !instituteId ? <div className='rounded-xl border border-dashed p-10 text-center text-muted-foreground'><Building2 className='mx-auto mb-3 h-8 w-8' />Add or select an institute first.</div> : visible.length === 0 ? <p className='rounded-xl border border-dashed p-10 text-center text-muted-foreground'>No students are assigned to this institute.</p> :
      <div className='overflow-x-auto rounded-xl border'><table className='w-full min-w-[760px] text-sm'><thead className='bg-muted/60 text-left'><tr><th className='p-3'>Index</th><th className='p-3'>Student</th><th className='p-3'>Grade</th><th className='p-3 text-center'>Free card</th><th className='p-3 text-center'>{months[month - 1]} paid</th><th className='p-3'>Status</th></tr></thead><tbody>{visible.map((row) => <tr key={row.studentUid} className='border-t'><td className='p-3 font-mono text-xs'>{row.studentId || 'Not assigned'}</td><td className='p-3 font-medium'>{row.studentName}</td><td className='p-3'>{row.grade || 'Not set'}</td><td className='p-3 text-center'><input type='checkbox' aria-label={'Free card for ' + row.studentName} className='h-5 w-5 accent-primary' checked={row.freeCard} disabled={savingUid === row.studentUid + '-free'} onChange={(event) => void setFree(row, event.target.checked)} /></td><td className='p-3 text-center'><input type='checkbox' aria-label={'Paid for ' + row.studentName} className='h-5 w-5 accent-emerald-500' checked={row.paid} disabled={row.freeCard || savingUid === row.studentUid + '-paid'} onChange={(event) => void setPaid(row, event.target.checked)} /></td><td className='p-3'>{row.freeCard ? <span className='inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-1 text-xs font-medium text-primary'><BadgeCheck className='h-3.5 w-3.5' />Free card</span> : row.paid ? <span className='rounded-full bg-emerald-500/10 px-2 py-1 text-xs font-medium text-emerald-600'>Paid</span> : <span className='rounded-full bg-amber-500/10 px-2 py-1 text-xs font-medium text-amber-600'>Pending</span>}</td></tr>)}</tbody></table></div>}
    </CardContent></Card>
  </div>
}
