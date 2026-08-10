'use client'

import { useEffect, useState } from 'react'
import { Plus, Save, Trash2 } from 'lucide-react'
import { toast } from 'react-hot-toast'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useAppSettings } from '@/lib/app-settings-context'
import { updateFooterSettings, type AppSettings } from '@/lib/backend-api'

export function FooterEditor() {
  const { settings, refreshSettings } = useAppSettings()
  const [footer, setFooter] = useState<AppSettings['footer']>(settings.footer)
  const [saving, setSaving] = useState(false)
  useEffect(() => setFooter(settings.footer), [settings.footer])
  const save = async () => {
    if (!footer.text.trim()) return toast.error('Add footer text')
    if (footer.links.some((link) => !link.label.trim() || !/^https?:\/\//i.test(link.url))) return toast.error('Every footer link needs a label and a complete http/https URL')
    setSaving(true)
    try { await updateFooterSettings({ ...footer, text: footer.text.trim(), copyrightText: footer.copyrightText.trim(), links: footer.links.map((link) => ({ label: link.label.trim(), url: link.url.trim() })) }); await refreshSettings(); toast.success('Footer published to all portals') }
    catch (error: any) { toast.error(error.message || 'Could not save footer') }
    finally { setSaving(false) }
  }
  return <Card><CardHeader><CardTitle>Shared website footer</CardTitle><CardDescription>Edit the footer shown at the bottom of student, teacher, and admin pages. It is saved in Firestore.</CardDescription></CardHeader><CardContent className='space-y-4'>
    <label className='flex items-center gap-3 text-sm font-medium'><input type='checkbox' className='h-5 w-5 accent-primary' checked={footer.enabled} onChange={(event) => setFooter({ ...footer, enabled: event.target.checked })} />Show footer</label>
    <div className='grid gap-4 md:grid-cols-2'><label className='text-sm font-medium'>Main footer text<Input className='mt-1' value={footer.text} onChange={(event) => setFooter({ ...footer, text: event.target.value })} /></label><label className='text-sm font-medium'>Copyright line<Input className='mt-1' value={footer.copyrightText} onChange={(event) => setFooter({ ...footer, copyrightText: event.target.value })} /></label><label className='text-sm font-medium'>Background colour<Input className='mt-1 h-11' type='color' value={footer.backgroundColor} onChange={(event) => setFooter({ ...footer, backgroundColor: event.target.value })} /></label><label className='text-sm font-medium'>Text colour<Input className='mt-1 h-11' type='color' value={footer.textColor} onChange={(event) => setFooter({ ...footer, textColor: event.target.value })} /></label></div>
    <div className='space-y-2'><div className='flex items-center justify-between'><p className='text-sm font-semibold'>Footer links</p><Button type='button' size='sm' variant='outline' disabled={footer.links.length >= 8} onClick={() => setFooter({ ...footer, links: [...footer.links, { label: '', url: '' }] })}><Plus className='h-4 w-4' />Add link</Button></div>{footer.links.map((link, index) => <div key={index} className='grid gap-2 sm:grid-cols-[180px_1fr_auto]'><Input value={link.label} placeholder='Link name' onChange={(event) => setFooter({ ...footer, links: footer.links.map((item, itemIndex) => itemIndex === index ? { ...item, label: event.target.value } : item) })} /><Input value={link.url} placeholder='https://...' onChange={(event) => setFooter({ ...footer, links: footer.links.map((item, itemIndex) => itemIndex === index ? { ...item, url: event.target.value } : item) })} /><Button type='button' size='icon' variant='destructive' onClick={() => setFooter({ ...footer, links: footer.links.filter((_, itemIndex) => itemIndex !== index) })}><Trash2 className='h-4 w-4' /></Button></div>)}</div>
    <div className='rounded-lg border p-4' style={{ backgroundColor: footer.backgroundColor, color: footer.textColor }}><p className='font-medium'>{footer.text || 'Footer preview'}</p><p className='mt-1 text-xs opacity-75'>© {new Date().getFullYear()} {footer.copyrightText}</p></div>
    <Button disabled={saving} onClick={() => void save()}><Save className='h-4 w-4' />{saving ? 'Saving...' : 'Save footer'}</Button>
  </CardContent></Card>
}