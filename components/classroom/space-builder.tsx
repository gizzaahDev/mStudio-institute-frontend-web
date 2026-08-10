'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { PageBlockRenderer } from './page-block-renderer'
import { useClassroomStore, type PageBlock, type PageBlockType } from '@/lib/classroom-store'
import { Eye, Mic, Plus, Square, Trash2 } from 'lucide-react'
import { toast } from 'react-hot-toast'
import { deleteBatchContent, listBatchContent, publishBatchContent, reorderBatchContent, updateBatchContent } from '@/lib/backend-api'
import { storage } from '@/lib/firebase'
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage'
import { NoticeBorderPicker, TextEditorToolbar } from './text-editor-toolbar'
import { useAppSettings } from '@/lib/app-settings-context'

const emptyBlock: Omit<PageBlock, 'id' | 'batchId' | 'createdAt'> = { type: 'text', content: '', url: '', color: '#1e293b', background: 'transparent', borderColor: '#2563eb', fontSize: 'base', fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', align: 'left' }
type QuizQuestion = { question: string; kind: 'choice' | 'written'; options: string[]; answer: string; seconds: number; imageUrl?: string }

export function SpaceBuilder({ batchId, batchName, onUnsavedChangesChange }: { batchId: string; batchName?: string; onUnsavedChangesChange?: (hasUnsavedChanges: boolean) => void }) {
  const { settings } = useAppSettings()
  const store = useClassroomStore()
  const [block, setBlock] = useState(emptyBlock)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [publishing, setPublishing] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [extraBlocks, setExtraBlocks] = useState<Array<Omit<PageBlock, 'id' | 'batchId' | 'createdAt'>>>([])
  const [orderedIds, setOrderedIds] = useState<string[]>([])
  const [quizOpen, setQuizOpen] = useState(false)
  const [quizSeconds, setQuizSeconds] = useState(0)
  const [quizMaxAttempts, setQuizMaxAttempts] = useState(1)
  const [quizAvailableAt, setQuizAvailableAt] = useState('')
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([{ question: '', kind: 'choice', options: ['', '', '', ''], answer: '', seconds: 0, imageUrl: '' }])
  const [assignmentOpen, setAssignmentOpen] = useState(false)
  const [assignmentTitle, setAssignmentTitle] = useState('')
  const [assignmentInstructions, setAssignmentInstructions] = useState('')
  const [assignmentAvailableAt, setAssignmentAvailableAt] = useState('')
  const [assignmentDeadline, setAssignmentDeadline] = useState('')
  const [recording, setRecording] = useState(false)
  const hasUnsavedChanges = Boolean(
    file ||
    extraBlocks.length ||
    recording ||
    quizOpen ||
    assignmentOpen ||
    editingId ||
    block.type !== emptyBlock.type ||
    block.content.trim() ||
    (block.url || '').trim() ||
    block.color !== emptyBlock.color ||
    block.background !== emptyBlock.background ||
    block.borderColor !== emptyBlock.borderColor ||
    block.fontSize !== emptyBlock.fontSize ||
    block.fontWeight !== emptyBlock.fontWeight ||
    block.fontStyle !== emptyBlock.fontStyle ||
    block.textDecoration !== emptyBlock.textDecoration ||
    block.align !== emptyBlock.align
  )
  useEffect(() => { onUnsavedChangesChange?.(hasUnsavedChanges) }, [hasUnsavedChanges, onUnsavedChangesChange])
  const recorderRef = useRef<MediaRecorder | null>(null)
  const recordingChunksRef = useRef<Blob[]>([])
  useEffect(() => { listBatchContent(batchId).then(({ content }) => { setOrderedIds(content.map((item) => item.id)); content.forEach((item) => store.upsertPageBlock({ id: item.id, batchId, type: item.type, content: item.content, url: item.url, color: item.style.color, background: item.style.background, borderColor: item.style.borderColor, fontSize: item.style.fontSize, fontWeight: item.style.fontWeight, fontStyle: item.style.fontStyle, textDecoration: item.style.textDecoration, align: item.style.align, createdAt: item.createdAt })) }).catch(() => undefined) }, [batchId])
  const blocks = useMemo(() => {
    const published = store.pageBlocks.filter((item) => item.batchId === batchId).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    const ids = orderedIds.length ? [...orderedIds.filter((id) => published.some((item) => item.id === id)), ...published.map((item) => item.id).filter((id) => !orderedIds.includes(id))] : published.map((item) => item.id)
    return ids.map((id) => published.find((item) => item.id === id)).filter(Boolean) as PageBlock[]
  }, [store.pageBlocks, batchId, orderedIds])
  const preview: PageBlock = file
    ? { ...block, type: 'resource', content: (block.content.trim() ? block.content.trim() + '\n\n' : '') + '__FILE__:' + file.name, id: 'preview', batchId, createdAt: new Date().toISOString() }
    : { ...block, id: 'preview', batchId, createdAt: new Date().toISOString() }
  const addArea = () => setExtraBlocks((current) => [...current, { ...emptyBlock }])
  const changeArea = (index: number, next: Omit<PageBlock, 'id' | 'batchId' | 'createdAt'>) => setExtraBlocks((current) => current.map((item, itemIndex) => itemIndex === index ? next : item))
  const removeArea = (index: number) => setExtraBlocks((current) => current.filter((_, itemIndex) => itemIndex !== index))
  const chooseType = (type: PageBlockType) => {
    setQuizOpen(type === 'quiz')
    setAssignmentOpen(type === 'assignment')
    setBlock({ ...block, type })
  }
  const toDateTimeInput = (value?: string) => value ? new Date(value).toISOString().slice(0, 16) : ''
  const beginEdit = (item: PageBlock) => {
    setEditingId(item.id)
    setFile(null)
    setBlock({ type: item.type, content: item.content, url: item.url, color: item.color, background: item.background, borderColor: item.borderColor || '#2563eb', fontSize: item.fontSize, fontWeight: item.fontWeight, fontStyle: item.fontStyle || 'normal', textDecoration: item.textDecoration || 'none', align: item.align })
    setQuizOpen(item.type === 'quiz')
    setAssignmentOpen(item.type === 'assignment')
    if (item.type === 'quiz') {
      try {
        const data = JSON.parse(item.content)
        setQuizSeconds(Number(data.seconds) || 0)
        setQuizMaxAttempts(Number.isFinite(Number(data.maxAttempts)) ? Number(data.maxAttempts) : 1)
        setQuizAvailableAt(toDateTimeInput(data.availableAt))
        setQuizQuestions(Array.isArray(data.questions) && data.questions.length ? data.questions.map((question: Partial<QuizQuestion>) => ({ question: question.question || '', kind: question.kind === 'written' ? 'written' : 'choice', options: Array.isArray(question.options) ? [...question.options, '', '', '', ''].slice(0, 4) : ['', '', '', ''], answer: question.answer || '', seconds: Number(question.seconds) || 0, imageUrl: question.imageUrl || '' })) : [{ question: '', kind: 'choice', options: ['', '', '', ''], answer: '', seconds: 0, imageUrl: '' }])
      } catch { toast.error('This saved quiz could not be opened') }
    }
    if (item.type === 'assignment') {
      try {
        const data = JSON.parse(item.content)
        setAssignmentTitle(data.title || '')
        setAssignmentInstructions(data.instructions || '')
        setAssignmentAvailableAt(toDateTimeInput(data.availableAt))
        setAssignmentDeadline(toDateTimeInput(data.deadline))
      } catch { toast.error('This saved assignment could not be opened') }
    }
  }
  const stopRecording = () => recorderRef.current?.state === 'recording' && recorderRef.current.stop()
  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return toast.error('Voice recording is not supported in this browser')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream)
      recordingChunksRef.current = []
      recorder.ondataavailable = (event) => { if (event.data.size) recordingChunksRef.current.push(event.data) }
      recorder.onstop = () => {
        const mimeType = recorder.mimeType || 'audio/webm'
        const audio = new File(recordingChunksRef.current, `voice-explanation-${Date.now()}.webm`, { type: mimeType })
        setFile(audio)
        setBlock((current) => ({ ...current, type: 'resource', url: URL.createObjectURL(audio) }))
        setRecording(false)
        stream.getTracks().forEach((track) => track.stop())
        toast.success('Voice explanation attached. Add text if needed, then publish it.')
      }
      recorderRef.current = recorder
      recorder.start()
      setRecording(true)
    } catch { toast.error('Microphone access was not allowed') }
  }
  useEffect(() => {
    if (!editingId) return
    const saved = blocks.find((item) => item.id === editingId)
    if (saved) beginEdit(saved)
  }, [editingId])
  const saveQuiz = () => {
    const valid = quizQuestions.filter((item) => item.question.trim())
    if (!quizAvailableAt) return toast.error('Choose the quiz upcoming date and time')
    if (!valid.length) return toast.error('Add at least one quiz question')
    if (valid.some((item) => !item.answer.trim())) return toast.error('Add the correct answer for every quiz question')
    setBlock({ ...block, type: 'quiz', content: JSON.stringify({ questions: valid, seconds: quizSeconds, maxAttempts: quizMaxAttempts, availableAt: quizAvailableAt ? new Date(quizAvailableAt).toISOString() : '' }) })
    setQuizOpen(false)
  }
  const saveAssignment = () => {
    if (!assignmentTitle.trim()) return toast.error('Add an assignment title')
    if (!assignmentAvailableAt) return toast.error('Choose the assignment upcoming date')
    if (!assignmentDeadline) return toast.error('Choose the assignment deadline')
    const availableAt = new Date(assignmentAvailableAt)
    const deadline = new Date(assignmentDeadline)
    if (deadline <= availableAt) return toast.error('Deadline must be after the upcoming date')
    setBlock({ ...block, type: 'assignment', content: JSON.stringify({ title: assignmentTitle.trim(), instructions: assignmentInstructions.trim(), availableAt: availableAt.toISOString(), deadline: deadline.toISOString() }) })
    setAssignmentOpen(false)
  }
  const uploadQuizImage = async (image: File, index: number) => {
    try {
      const safeName = image.name.replace(/[^a-zA-Z0-9._-]/g, '-')
      const imageRef = ref(storage, 'batch-quizzes/' + batchId + '/' + Date.now() + '-' + safeName)
      await uploadBytes(imageRef, image, { contentType: image.type || 'image/jpeg' })
      const imageUrl = await getDownloadURL(imageRef)
      setQuizQuestions((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, imageUrl } : item))
      toast.success('Question image uploaded')
    } catch (error: any) { toast.error(error.message || 'Could not upload question image') }
  }
  const moveBlock = async (fromId: string, toId: string) => {
    if (fromId === toId || fromId.startsWith('block-') || toId.startsWith('block-')) return
    const next = blocks.map((item) => item.id); const from = next.indexOf(fromId); const to = next.indexOf(toId)
    next.splice(from, 1); next.splice(to, 0, fromId); setOrderedIds(next)
    window.setTimeout(async () => {
      if (!window.confirm('Save this new ICT Space order for students?')) { setOrderedIds([]); return }
      try { await reorderBatchContent(batchId, next); toast.success('ICT Space order saved') } catch (error: any) { setOrderedIds([]); toast.error(error.message || 'Could not save the new order') }
    }, 0)
  }
  const publish = async () => {
    if (block.type !== 'divider' && !file && !(block.url || '').trim() && !block.content.trim()) return toast.error('Add text, a link, or attach a file')
    setPublishing(true)
    try {
      let url = block.url
      let content = block.content
      let type = block.type
      if (file) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-')
        const fileRef = ref(storage, 'batch-resources/' + batchId + '/' + Date.now() + '-' + safeName)
        await uploadBytes(fileRef, file, { contentType: file.type || 'application/octet-stream' })
        url = await getDownloadURL(fileRef)
        content = (content.trim() ? content.trim() + '\n\n' : '') + '__FILE__:' + file.name
        type = 'resource'
      }
      const payload = { type, content, url, batchName, style: { color: block.color, background: block.background, borderColor: block.borderColor, fontSize: block.fontSize, fontWeight: block.fontWeight, fontStyle: block.fontStyle, textDecoration: block.textDecoration, align: block.align } }
      if (editingId && !editingId.startsWith('block-')) {
        const result = await updateBatchContent(batchId, editingId, payload)
        if (!result.content?.id) throw new Error('The server did not save this ICT Space item. Please check your batch access and try again.')
        store.upsertPageBlock({ id: result.content.id, batchId, type: result.content.type, content: result.content.content, url: result.content.url, color: result.content.style.color, background: result.content.style.background, borderColor: result.content.style.borderColor, fontSize: result.content.style.fontSize, fontWeight: result.content.style.fontWeight, fontStyle: result.content.style.fontStyle, textDecoration: result.content.style.textDecoration, align: result.content.style.align, createdAt: result.content.createdAt })
        toast.success('Published changes saved')
      } else if (editingId) {
        store.updatePageBlock(editingId, block)
        toast.success('Local demo block updated')
      } else {
        const result = await publishBatchContent(batchId, payload)
        if (!result.content?.id) throw new Error('The server did not save this ICT Space item. Please check your batch access and try again.')
        store.upsertPageBlock({ id: result.content.id, batchId, type: result.content.type, content: result.content.content, url: result.content.url, color: result.content.style.color, background: result.content.style.background, borderColor: result.content.style.borderColor, fontSize: result.content.style.fontSize, fontWeight: result.content.style.fontWeight, fontStyle: result.content.style.fontStyle, textDecoration: result.content.style.textDecoration, align: result.content.style.align, createdAt: result.content.createdAt })
        toast.success('Published to Firebase and ICT Space')
      }
      setBlock(emptyBlock)
      setFile(null)
      setEditingId(null)
      setQuizOpen(false)
      setAssignmentOpen(false)
    } catch (error: any) {
      toast.error(error.message || 'Could not publish to Firebase')
    } finally {
      setPublishing(false)
    }
  }
  const publishExtra = async (draft: Omit<PageBlock, 'id' | 'batchId' | 'createdAt'>, index: number) => {
    if (!draft.content.trim()) return toast.error('Enter content in the added area')
    try {
      const result = await publishBatchContent(batchId, { type: draft.type, content: draft.content, url: draft.url, batchName, style: { color: draft.color, background: draft.background, borderColor: draft.borderColor, fontSize: draft.fontSize, fontWeight: draft.fontWeight, fontStyle: draft.fontStyle, textDecoration: draft.textDecoration, align: draft.align } })
      if (!result.content?.id) throw new Error('The server did not save this ICT Space item. Please check your batch access and try again.')
      store.upsertPageBlock({ id: result.content.id, batchId, type: result.content.type, content: result.content.content, url: result.content.url, color: result.content.style.color, background: result.content.style.background, borderColor: result.content.style.borderColor, fontSize: result.content.style.fontSize, fontWeight: result.content.style.fontWeight, fontStyle: result.content.style.fontStyle, textDecoration: result.content.style.textDecoration, align: result.content.style.align, createdAt: result.content.createdAt })
      setExtraBlocks((current) => current.filter((_, itemIndex) => itemIndex !== index))
      toast.success('Added area published to Firebase')
    } catch (error: any) {
      toast.error(error.message || 'Could not publish added area')
    }
  }
  const voiceControls = !quizOpen && !assignmentOpen && !['quiz', 'assignment'].includes(block.type) ? <div className="flex flex-wrap items-center gap-2"><Button type="button" variant={recording ? 'destructive' : 'outline'} onClick={recording ? stopRecording : startRecording} className="gap-2">{recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}{recording ? 'Stop recording' : 'Record voice explanation'}</Button>{recording && <span className="animate-pulse text-sm text-destructive">Recording live...</span>}{file?.type.startsWith('audio/') && <span className="text-sm text-primary">Ready: {file.name}</span>}</div> : null
  return <div className="grid gap-5 xl:grid-cols-2">
    <Card><CardHeader><CardTitle>Custom {settings.spaceName} editor</CardTitle><CardDescription>Add styled text, notices, headings, links, horizontal lines, recordings, PDFs, and other resources.</CardDescription></CardHeader><CardContent className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2"><select value={block.type} onChange={(e) => chooseType(e.target.value as PageBlockType)} className="h-8 rounded-lg border bg-background px-3 text-sm">{(['heading', 'text', 'notice', 'link', 'divider', 'resource', 'quiz', 'assignment'] as PageBlockType[]).map((type) => <option key={type} value={type}>{type[0].toUpperCase() + type.slice(1)}</option>)}</select><Input value={block.url} onChange={(e) => setBlock({ ...block, url: e.target.value })} placeholder="Link / recording / PDF URL" disabled={!['link', 'resource'].includes(block.type)} /></div>
      {quizOpen && <div className="space-y-6 rounded-xl border border-primary/40 bg-primary/5 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3"><div><p className="text-lg font-bold text-primary">Create a quiz</p><p className="mt-1 text-sm text-muted-foreground">Complete the quiz settings, then build each question below.</p></div><Button size="sm" variant="outline" onClick={() => setQuizOpen(false)}>Close</Button></div>
        <label className='block rounded-xl border bg-background/70 p-4 text-sm font-medium'>Quiz upcoming date and time<Input className='mt-1' type='datetime-local' value={quizAvailableAt} onChange={(event) => setQuizAvailableAt(event.target.value)} /><span className='mt-1 block text-xs font-normal text-muted-foreground'>Students can start the quiz from this date and time.</span></label>
        <section className="rounded-xl border bg-background/70 p-4"><div className="mb-3 flex items-center gap-2"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">1</span><div><p className="font-semibold">Quiz settings</p><p className="text-xs text-muted-foreground">Choose the time limit and how many times each student may face this quiz.</p></div></div><div className="grid gap-3 sm:grid-cols-2"><label className="block text-sm font-medium">Overall time limit (seconds)<Input className="mt-1" type="number" min="0" value={quizSeconds} onChange={(event) => setQuizSeconds(Number(event.target.value) || 0)} /><span className="mt-1 block text-xs font-normal text-muted-foreground">0 disables the timer.</span></label><label className="block text-sm font-medium">Allowed attempts<Input className="mt-1" type="number" min="0" value={quizMaxAttempts} onChange={(event) => setQuizMaxAttempts(Math.max(0, Number(event.target.value) || 0))} /><span className="mt-1 block text-xs font-normal text-muted-foreground">1 = one time, 2+ = multiple rounds, 0 = unlimited.</span></label></div></section>
        <div className="space-y-4">{quizQuestions.map((item, index) => <section key={index} className="rounded-xl border bg-background/70 p-4"><div className="mb-4 flex items-center justify-between gap-3"><div className="flex items-center gap-2"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{index + 2}</span><div><p className="font-semibold">Question {index + 1}</p><p className="text-xs text-muted-foreground">Enter the question, answer format, choices, and correct answer.</p></div></div>{quizQuestions.length > 1 && <Button size="sm" variant="destructive" onClick={() => setQuizQuestions((current) => current.filter((_, itemIndex) => itemIndex !== index))}>Remove</Button>}</div>
          <div className="space-y-4"><label className="block text-sm font-medium">Question text<Input className="mt-1" value={item.question} onChange={(event) => setQuizQuestions((current) => current.map((entry, itemIndex) => itemIndex === index ? { ...entry, question: event.target.value } : entry))} placeholder="Example: What does CPU stand for?" /></label>
          <div className="grid gap-3 sm:grid-cols-2"><label className="block text-sm font-medium">Answer type<select value={item.kind} onChange={(event) => setQuizQuestions((current) => current.map((entry, itemIndex) => itemIndex === index ? { ...entry, kind: event.target.value as QuizQuestion['kind'], answer: '' } : entry))} className="mt-1 h-9 w-full rounded border bg-background px-2 text-sm"><option value="choice">Multiple choice</option><option value="written">Written answer</option></select></label><label className="block text-sm font-medium">Question time (seconds)<Input className="mt-1" type="number" min="0" value={item.seconds} onChange={(event) => setQuizQuestions((current) => current.map((entry, itemIndex) => itemIndex === index ? { ...entry, seconds: Number(event.target.value) || 0 } : entry))} /><span className="mt-1 block text-xs font-normal text-muted-foreground">0 means no individual time.</span></label></div>
          <label className="block text-sm font-medium">Question image (optional)<input type="file" accept="image/*" className="mt-1 block w-full rounded border p-2 text-sm" onChange={(event) => { const image = event.target.files?.[0]; if (image) void uploadQuizImage(image, index) }} /></label>{item.imageUrl && <img src={item.imageUrl} alt={`Question ${index + 1}`} className="max-h-52 rounded-lg border object-contain" />}
          {item.kind === 'choice' && <div><p className="mb-2 text-sm font-medium">Answer choices</p><div className="grid gap-2 sm:grid-cols-2">{item.options.map((option, optionIndex) => <label key={optionIndex} className="text-xs text-muted-foreground">Choice {optionIndex + 1}<Input className="mt-1" value={option} onChange={(event) => setQuizQuestions((current) => current.map((entry, itemIndex) => itemIndex === index ? { ...entry, options: entry.options.map((value, valueIndex) => valueIndex === optionIndex ? event.target.value : value) } : entry))} placeholder={`Enter choice ${optionIndex + 1}`} /></label>)}</div></div>}
          <label className="block text-sm font-medium">Correct answer{item.kind === 'choice' ? <select className="mt-1 h-9 w-full rounded border bg-background px-2 text-sm" value={item.answer} onChange={(event) => setQuizQuestions((current) => current.map((entry, itemIndex) => itemIndex === index ? { ...entry, answer: event.target.value } : entry))}><option value="">Select the correct choice</option>{item.options.filter(Boolean).map((option, optionIndex) => <option key={optionIndex} value={option}>{option}</option>)}</select> : <Input className="mt-1" value={item.answer} onChange={(event) => setQuizQuestions((current) => current.map((entry, itemIndex) => itemIndex === index ? { ...entry, answer: event.target.value } : entry))} placeholder="Enter the accepted written answer" />}</label></div>
        </section>)}</div>
        <div className="flex flex-col gap-2 border-t pt-4 sm:flex-row sm:justify-between"><Button variant="outline" onClick={() => setQuizQuestions((current) => [...current, { question: '', kind: 'choice', options: ['', '', '', ''], answer: '', seconds: 0, imageUrl: '' }])}>+ Add another question</Button><Button onClick={saveQuiz}>Save quiz to editor</Button></div>
      </div>}
      {assignmentOpen && <div className='space-y-4 rounded-xl border border-primary/40 bg-primary/5 p-4 sm:p-5'>
        <div className='flex items-start justify-between gap-3'><div><p className='text-lg font-bold text-primary'>Create an assignment</p><p className='mt-1 text-sm text-muted-foreground'>Set its upcoming time and submission deadline.</p></div><Button size='sm' variant='outline' onClick={() => setAssignmentOpen(false)}>Close</Button></div>
        <label className='block text-sm font-medium'>Assignment title<Input className='mt-1' value={assignmentTitle} onChange={(event) => setAssignmentTitle(event.target.value)} placeholder='Example: Database practical assignment' /></label>
        <label className='block text-sm font-medium'>Instructions<textarea className='mt-1 min-h-28 w-full rounded-lg border bg-background p-3 text-sm' value={assignmentInstructions} onChange={(event) => setAssignmentInstructions(event.target.value)} placeholder='Explain what students need to complete and upload.' /></label>
        <div className='grid gap-3 sm:grid-cols-2'><label className='block text-sm font-medium'>Upcoming date and time<Input className='mt-1' type='datetime-local' value={assignmentAvailableAt} onChange={(event) => setAssignmentAvailableAt(event.target.value)} /><span className='mt-1 block text-xs font-normal text-muted-foreground'>The assignment becomes available then.</span></label><label className='block text-sm font-medium'>Submission deadline<Input className='mt-1' type='datetime-local' value={assignmentDeadline} onChange={(event) => setAssignmentDeadline(event.target.value)} /><span className='mt-1 block text-xs font-normal text-muted-foreground'>Late uploads remain possible and are marked late.</span></label></div>
        <div className='flex justify-end'><Button onClick={saveAssignment}>Save assignment to editor</Button></div>
      </div>}
      {!quizOpen && !assignmentOpen && !['quiz', 'assignment'].includes(block.type) && <label className="block rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground">Attach a file (PDF, Word, Excel, PowerPoint, image, audio, video or other material)<input type="file" className="mt-2 block w-full text-sm" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />{file && <span className="mt-2 block text-primary">Ready to upload: {file.name}</span>}</label>}
      {voiceControls}
      {!['divider', 'quiz', 'assignment'].includes(block.type) && <TextEditorToolbar block={block} setBlock={setBlock} />}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><label className="text-xs text-muted-foreground">Text colour<input type="color" value={block.color} onChange={(e) => setBlock({ ...block, color: e.target.value })} className="mt-1 h-8 w-full rounded border" /></label><label className="text-xs text-muted-foreground">Background<input type="color" value={block.background === 'transparent' ? '#ffffff' : block.background} onChange={(e) => setBlock({ ...block, background: e.target.value })} className="mt-1 h-8 w-full rounded border" /></label><select value={block.fontSize} onChange={(e) => setBlock({ ...block, fontSize: e.target.value as PageBlock['fontSize'] })} className="h-8 self-end rounded-lg border bg-background px-2 text-sm"><option value="sm">Small</option><option value="base">Normal</option><option value="lg">Large</option><option value="xl">Extra large</option><option value="2xl">Heading</option></select><select value={block.fontWeight} onChange={(e) => setBlock({ ...block, fontWeight: e.target.value as PageBlock['fontWeight'] })} className="h-8 rounded-lg border bg-background px-2 text-sm"><option value="normal">Normal</option><option value="medium">Medium</option><option value="bold">Bold</option></select><select value={block.align} onChange={(e) => setBlock({ ...block, align: e.target.value as PageBlock['align'] })} className="h-8 rounded-lg border bg-background px-2 text-sm"><option value="left">Left</option><option value="center">Centre</option><option value="right">Right</option></select><Button variant="outline" onClick={() => setBlock({ ...block, background: 'transparent' })}>Clear background</Button></div>
      <div className="grid gap-3 sm:grid-cols-2"><NoticeBorderPicker block={block} setBlock={setBlock} /><div className="flex gap-2 sm:items-end"><Button onClick={publish} disabled={publishing}>{publishing ? 'Publishing...' : editingId ? 'Publish changes' : 'Publish to ' + settings.spaceName}</Button>{editingId && <Button variant="outline" onClick={() => { setEditingId(null); setBlock(emptyBlock) }}>Cancel editing</Button>}</div></div>
      <div className="space-y-2 border-t pt-4"><p className="text-sm font-semibold">Manage page blocks</p>{blocks.map((item, index) => <div key={item.id} className="flex items-center justify-between gap-3 rounded-lg border p-3"><div className="min-w-0"><p className="text-xs font-medium uppercase text-primary">{index + 1}. {item.type}</p><p className="truncate text-sm">{item.content || 'Horizontal line'}</p></div><div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => { setEditingId(item.id); setBlock({ type: item.type, content: item.content, url: item.url, color: item.color, background: item.background, fontSize: item.fontSize, fontWeight: item.fontWeight, align: item.align }) }}>Edit</Button><Button size="icon-sm" variant="destructive" onClick={async () => { try { if (!item.id.startsWith('block-')) await deleteBatchContent(batchId, item.id); store.deletePageBlock(item.id); toast.success('Content removed') } catch (error: any) { toast.error(error.message || 'Could not remove content') } }}><Trash2 className="h-4 w-4" /></Button></div></div>)}</div>
    </CardContent></Card>
    <Card className="h-fit xl:sticky xl:top-4"><CardHeader><CardTitle className="flex items-center gap-2"><Eye className="h-5 w-5 text-primary" />Live student preview</CardTitle><CardDescription>Drag a published block to change its saved student order. Oldest content is first.</CardDescription></CardHeader><CardContent><div className="min-h-[500px] space-y-3 rounded-xl border bg-background p-5">{blocks.map((item) => <div key={item.id} draggable={!item.id.startsWith('block-')} onDragStart={(event) => event.dataTransfer.setData('text/plain', item.id)} onDragOver={(event) => event.preventDefault()} onDrop={(event) => moveBlock(event.dataTransfer.getData('text/plain'), item.id)} className="cursor-move rounded-lg outline-dashed outline-1 outline-transparent hover:outline-primary/30"><p className="mb-1 text-right text-[10px] text-muted-foreground">Drag to reorder</p><PageBlockRenderer block={item} previewMode /></div>)}<div className="rounded-xl border-2 border-dashed border-primary/30 p-2"><p className="mb-2 text-xs text-primary">New block preview</p><PageBlockRenderer block={preview} /></div></div></CardContent></Card>
  </div>
}
