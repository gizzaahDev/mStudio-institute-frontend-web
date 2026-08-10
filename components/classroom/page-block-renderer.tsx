'use client'

import type { PageBlock } from '@/lib/classroom-store'
import { CalendarClock, Download, Eye, FileArchive, FileAudio, FileCode2, FileImage, FileSpreadsheet, FileText, FileVideo, FileType2, Upload } from 'lucide-react'
import { createElement, useEffect, useState } from 'react'
import { getMyAssignmentSubmission, listMyQuizAttempts, submitAssignment, submitQuizAttempt, type AssignmentSubmission, type QuizAttempt } from '@/lib/backend-api'
import { storage } from '@/lib/firebase'
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage'
import { Input } from '@/components/ui/input'

const sizes = { sm: 'text-sm', base: 'text-base', lg: 'text-lg', xl: 'text-xl', '2xl': 'text-2xl' }
const weights = { normal: 'font-normal', medium: 'font-medium', bold: 'font-bold' }

function quizDetails(content: string) { try { return JSON.parse(content) as { question?: string; seconds?: number; maxAttempts?: number; availableAt?: string; questions?: Array<{ question: string; kind: 'choice' | 'written'; options: string[]; answer?: string; seconds?: number; imageUrl?: string }> } } catch { return { question: content, seconds: 0 } } }

function durationParts(totalSeconds: number) {
  const seconds = Math.max(0, Math.floor(totalSeconds))
  return { days: Math.floor(seconds / 86400), hours: Math.floor((seconds % 86400) / 3600), minutes: Math.floor((seconds % 3600) / 60) }
}

function durationLabel(totalSeconds: number) {
  const value = durationParts(totalSeconds)
  return `${value.days} days : ${value.hours} hours : ${value.minutes} minutes`
}

function QuizCard({ block, addedAt, previewMode = false }: { block: PageBlock; addedAt: string; previewMode?: boolean }) {
  const quiz = quizDetails(block.content)
  const questions = quiz.questions || [{ question: quiz.question || 'Quiz question', kind: 'written' as const, options: [], answer: '', seconds: quiz.seconds }]
  const totalSeconds = quiz.seconds || questions.reduce((total, question) => total + (question.seconds || 0), 0)
  const [started, setStarted] = useState(false)
  const [submitted, setSubmittedState] = useState(false)
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const [remaining, setRemaining] = useState(totalSeconds)
  const [attempts, setAttempts] = useState<QuizAttempt[]>([])
  const [savedAttempt, setSavedAttempt] = useState<QuizAttempt | null>(null)
  const [saving, setSaving] = useState(false)
  const [now, setNow] = useState(Date.now())
  const [showAnswerReview, setShowAnswerReview] = useState(false)
  const [reviewAttempt, setReviewAttempt] = useState<QuizAttempt | null>(null)
  const [reviewOpen, setReviewOpen] = useState(false)
  const maxAttempts = quiz.maxAttempts ?? 1
  const opensAt = quiz.availableAt ? new Date(quiz.availableAt).getTime() : 0
  const isAvailable = !opensAt || now >= opensAt
  const canStart = isAvailable && (maxAttempts === 0 || attempts.length < maxAttempts)
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer) }, [])
  useEffect(() => { if (!previewMode) listMyQuizAttempts(block.batchId, block.id).then(({ attempts }) => setAttempts(attempts)).catch(() => undefined) }, [block.batchId, block.id, previewMode])
  useEffect(() => { if (!started || submitted || remaining <= 0) return; const timer = window.setTimeout(() => setRemaining((value) => value - 1), 1000); return () => window.clearTimeout(timer) }, [started, submitted, remaining])
  async function finishQuiz() {
    if (saving || submitted || previewMode) return
    setSaving(true)
    try {
      const payload = Object.fromEntries(Object.entries(answers).map(([key, value]) => [String(key), value]))
      const { attempt } = await submitQuizAttempt(block.batchId, block.id, payload)
      setSavedAttempt(attempt)
      setAttempts((current) => [...current, attempt])
      setSubmittedState(true); setShowAnswerReview(true)
    } catch (error: any) { window.alert(error.message || 'Could not save this quiz round') }
    finally { setSaving(false) }
  }
  useEffect(() => { if (started && totalSeconds > 0 && remaining <= 0) void finishQuiz() }, [started, remaining, totalSeconds])
  const isCorrect = (index: number) => Boolean((questions[index].answer || '').trim()) && (answers[index] || '').trim().toLowerCase() === (questions[index].answer || '').trim().toLowerCase()
  const score = questions.filter((_, index) => isCorrect(index)).length
  if (previewMode) return <div className='rounded-xl border border-primary/30 bg-primary/5 p-4' title={addedAt}><p className='font-semibold text-primary'>Teacher quiz preview</p><p className='mt-1 text-sm text-muted-foreground'>{questions.length} question{questions.length === 1 ? '' : 's'} · Students see the start screen, timer, and result review here.</p><button type='button' className='mt-3 rounded border px-3 py-2 text-sm' onClick={() => setShowAnswerReview((value) => !value)}>{showAnswerReview ? 'Hide answer review' : 'Preview answer review'}</button>{showAnswerReview && <div className='mt-4 space-y-3'>{questions.map((question, index) => <div key={index} className='rounded-lg border bg-background p-3'><p className='font-medium'>{index + 1}. {question.question}</p>{question.imageUrl && <img src={question.imageUrl} alt={'Question ' + (index + 1)} className='mt-3 max-h-52 rounded-lg border object-contain' />}<p className='mt-2 text-sm font-semibold text-emerald-600'>Correct answer: {question.answer || 'Not configured'}</p>{question.kind === 'choice' && <p className='mt-1 text-sm text-red-600'>Incorrect choices: {question.options.filter((option) => option.trim() && option !== question.answer).join(', ') || 'None'}</p>}</div>)}</div>}</div>
  if (!isAvailable) return <div className='rounded-xl border border-primary/30 bg-primary/5 p-4' title={addedAt}><p className='font-semibold text-primary'>Upcoming quiz</p><p className='mt-1 text-sm'>Opens: {new Date(opensAt).toLocaleString()}</p><p className='mt-2 font-mono text-sm text-amber-600'>Starts in {durationLabel((opensAt - now) / 1000)}</p><button type='button' disabled className='mt-3 rounded bg-primary px-3 py-2 text-sm text-primary-foreground opacity-50'>Quiz not open yet</button></div>
  if (!started) return <><div className='rounded-xl border border-primary/30 bg-primary/5 p-4' title={addedAt}><p className='font-semibold text-primary'>Quiz ready</p><p className='mt-1 text-sm'>{questions.length} question{questions.length === 1 ? '' : 's'} · {totalSeconds ? `${totalSeconds} seconds` : 'No time limit'}</p><p className='mt-1 text-sm'>Attempts: {attempts.length}{maxAttempts ? ` of ${maxAttempts}` : ' · unlimited'}</p><p className='mt-2 text-sm text-muted-foreground'>Do you need to start the quiz now?</p><button type='button' disabled={!canStart} className='mt-3 rounded bg-primary px-3 py-2 text-sm text-primary-foreground disabled:opacity-50' onClick={() => { setAnswers({}); setRemaining(totalSeconds); setSubmittedState(false); setSavedAttempt(null); setStarted(true) }}>{canStart ? `Start round ${attempts.length + 1}` : 'All attempts completed'}</button>{attempts.length > 0 && <div className='mt-4 space-y-1 border-t pt-3'><p className='text-sm font-medium'>Previous scores</p>{attempts.map((attempt) => <div key={attempt.round} className='flex flex-wrap items-center justify-between gap-2 text-sm'><p className='text-muted-foreground'>Round {attempt.round}: {attempt.score}/{attempt.total}</p><button type='button' className='rounded border px-2 py-1 text-xs' onClick={() => { setReviewAttempt(attempt); setReviewOpen(true) }}>View submitted answer review</button></div>)}</div>}</div>{reviewOpen && reviewAttempt && <div className='fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-4' role='dialog' aria-modal='true' aria-label='Submitted quiz answer review'><section className='max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border bg-card p-5 shadow-2xl'><div className='flex items-start justify-between gap-4'><div><p className='text-sm font-medium text-primary'>Submitted answer review</p><h2 className='mt-1 text-2xl font-bold'>Round {reviewAttempt.round}: {reviewAttempt.score}/{reviewAttempt.total}</h2><p className='mt-1 text-sm text-muted-foreground'>Review every question, your submitted answer, and the correct answer.</p></div><button type='button' className='rounded border px-3 py-2 text-sm' onClick={() => setReviewOpen(false)}>Close</button></div><div className='mt-5 space-y-3'>{questions.map((question, index) => { const submittedAnswer = reviewAttempt.answers?.[String(index)] || ''; const correct = Boolean((question.answer || '').trim()) && submittedAnswer.trim().toLowerCase() === (question.answer || '').trim().toLowerCase(); return <div key={index} className={'rounded-xl border p-4 ' + (correct ? 'border-emerald-500/50 bg-emerald-500/5' : 'border-red-500/50 bg-red-500/5')}><p className='font-semibold'>{index + 1}. {question.question}</p>{question.imageUrl && <img src={question.imageUrl} alt={'Question ' + (index + 1)} className='mt-3 max-h-64 rounded-lg border object-contain' />}<p className='mt-3 text-sm'>Your answer: <span className='font-medium'>{submittedAnswer || 'No answer'}</span></p><p className='text-sm'>Correct answer: <span className='font-medium'>{question.answer || 'Not configured'}</span></p><p className={'mt-2 text-xs font-bold ' + (correct ? 'text-emerald-600' : 'text-red-600')}>{correct ? 'Correct' : 'Incorrect'}</p></div> })}</div></section></div>}</>
  if (submitted) return <div className='rounded-xl border border-primary/30 bg-primary/5 p-4' title={addedAt}><p className='text-sm font-medium'>Round {savedAttempt?.round || attempts.length}</p><p className='text-xl font-bold text-primary'>Score: {savedAttempt?.score ?? score}/{savedAttempt?.total ?? questions.length}</p><p className='mt-1 text-sm'>{score === questions.length ? 'Excellent! Every answer is correct.' : 'Your answer review is ready.'}</p><button type='button' className='mt-3 rounded border px-3 py-2 text-sm' onClick={() => setShowAnswerReview((value) => !value)}>{showAnswerReview ? 'Hide answer review' : 'Preview answer review'}</button>{showAnswerReview && <div className='mt-4 space-y-3'>{questions.map((question, index) => <div key={index} className={`rounded-lg border p-3 ${isCorrect(index) ? 'border-emerald-500/50 bg-emerald-500/5' : 'border-red-500/50 bg-red-500/5'}`}><p className='font-medium'>{index + 1}. {question.question}</p><p className='mt-1 text-sm'>Your answer: {answers[index] || 'No answer'}</p><p className='text-sm'>Correct answer: {question.answer || 'Not configured'}</p><p className={isCorrect(index) ? 'mt-1 text-xs font-bold text-emerald-600' : 'mt-1 text-xs font-bold text-red-600'}>{isCorrect(index) ? 'Correct' : 'Incorrect'}</p></div>)}</div>}{canStart && <button type='button' className='ml-2 mt-3 rounded border px-3 py-2 text-sm' onClick={() => { setStarted(false); setSubmittedState(false); setShowAnswerReview(false) }}>Face another round</button>}</div>
  return <div className='rounded-xl border border-primary/30 bg-primary/5 p-4' title={addedAt}><div className='flex items-center justify-between gap-3'><p className='font-semibold text-primary'>Quiz in progress</p>{quiz.seconds ? <p className='rounded bg-background px-3 py-1 font-mono text-sm'>Time: {Math.max(remaining, 0)}s</p> : <p className='text-xs text-muted-foreground'>No time limit</p>}</div><div className='mt-4 space-y-5'>{questions.map((question, index) => <div key={index} className='rounded-lg border bg-background p-3'><p className='font-medium'>{index + 1}. {question.question}</p>{question.imageUrl && <img src={question.imageUrl} alt={'Question ' + (index + 1)} className='mt-3 max-h-72 rounded-lg border object-contain' />}{question.seconds ? <p className='mt-2 text-xs text-muted-foreground'>Suggested question time: {question.seconds}s</p> : null}{question.kind === 'choice' ? <div className='mt-3 space-y-2'>{question.options.filter(Boolean).map((option, optionIndex) => <label key={optionIndex} className='flex cursor-pointer gap-2 text-sm'><input type='radio' name={`quiz-${block.id}-${index}`} checked={answers[index] === option} onChange={() => setAnswers((current) => ({ ...current, [index]: option }))} />{option}</label>)}</div> : <textarea className='mt-3 min-h-24 w-full rounded border bg-background p-2 text-sm' value={answers[index] || ''} placeholder='Write your answer' onChange={(event) => setAnswers((current) => ({ ...current, [index]: event.target.value }))} />}</div>)}<button type='button' disabled={saving} className='rounded bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-50' onClick={() => void finishQuiz()}>{saving ? 'Submitting...' : 'Submit quiz'}</button></div></div>
}

function assignmentDetails(content: string) {
  try { return JSON.parse(content) as { title?: string; instructions?: string; availableAt?: string; deadline?: string } }
  catch { return { title: content || 'Assignment', instructions: '' } }
}

function AssignmentCard({ block, addedAt }: { block: PageBlock; addedAt: string }) {
  const assignment = assignmentDetails(block.content)
  const [now, setNow] = useState(Date.now())
  const [file, setFile] = useState<File | null>(null)
  const [fileName, setFileName] = useState('')
  const [submission, setSubmission] = useState<AssignmentSubmission | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const availableAt = assignment.availableAt ? new Date(assignment.availableAt).getTime() : 0
  const deadline = assignment.deadline ? new Date(assignment.deadline).getTime() : 0
  const available = !availableAt || now >= availableAt
  const deadlinePassed = Boolean(deadline && now > deadline)
  const canEditSubmission = available && (!submission || !deadlinePassed)
  const countdown = deadline ? Math.abs(deadline - now) / 1000 : 0
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer) }, [])
  useEffect(() => { getMyAssignmentSubmission(block.batchId, block.id).then(({ submission }) => setSubmission(submission)).catch(() => undefined) }, [block.batchId, block.id])
  const selectFile = (selected: File | null) => {
    setFile(selected)
    setFileName(selected?.name || '')
    setError('')
  }
  const upload = async () => {
    if (!file) return setError('Choose a file first')
    if (!fileName.trim()) return setError('Enter a file name')
    setUploading(true); setError('')
    try {
      const originalExtension = file.name.includes('.') ? '.' + file.name.split('.').pop() : ''
      let renamed = fileName.trim()
      if (originalExtension && !renamed.toLowerCase().endsWith(originalExtension.toLowerCase())) renamed += originalExtension
      const safeName = renamed.replace(/[^a-zA-Z0-9._-]/g, '-')
      const fileRef = ref(storage, `assignment-submissions/${block.batchId}/${block.id}/${Date.now()}-${safeName}`)
      await uploadBytes(fileRef, file, { contentType: file.type || 'application/octet-stream' })
      const fileUrl = await getDownloadURL(fileRef)
      const result = await submitAssignment(block.batchId, block.id, { fileName: renamed, originalName: file.name, fileUrl, contentType: file.type || 'application/octet-stream', size: file.size })
      setSubmission(result.submission); setFile(null); setFileName('')
    } catch (uploadError: any) { setError(uploadError.message || 'Could not upload this assignment') }
    finally { setUploading(false) }
  }
  return <div className='rounded-xl border border-primary/30 bg-primary/5 p-4' title={addedAt}>
    <div className='flex items-start gap-3'><CalendarClock className='mt-0.5 h-5 w-5 shrink-0 text-primary' /><div><p className='font-semibold text-primary'>{assignment.title || 'Assignment'}</p>{assignment.instructions && <p className='mt-1 whitespace-pre-wrap text-sm'>{assignment.instructions}</p>}</div></div>
    <div className='mt-4 grid gap-2 rounded-lg border bg-background p-3 text-sm sm:grid-cols-2'>{availableAt ? <p><span className='font-medium'>Upcoming:</span> {new Date(availableAt).toLocaleString()}</p> : <p>Available now</p>}{deadline ? <p><span className='font-medium'>Deadline:</span> {new Date(deadline).toLocaleString()}</p> : <p>No deadline</p>}<p className={`font-mono sm:col-span-2 ${deadlinePassed ? 'text-red-600' : 'text-amber-600'}`}>{deadline ? (deadlinePassed ? `Late by ${durationLabel(countdown)}` : `Time left — ${durationLabel(countdown)}`) : ''}</p></div>
    {!available && <p className='mt-3 rounded-lg bg-amber-500/10 p-3 text-sm text-amber-700'>Opens in {durationLabel((availableAt - now) / 1000)}</p>}
    {submission && <div className={`mt-3 rounded-lg border p-3 text-sm ${submission.status === 'late' ? 'border-red-500/40 bg-red-500/5' : 'border-emerald-500/40 bg-emerald-500/5'}`}><p className='font-semibold'>{submission.status === 'late' ? `Late submission — ${durationLabel(submission.lateSeconds)}` : 'Submitted on time'}</p><a className='mt-1 inline-block text-primary underline' href={submission.fileUrl} target='_blank' rel='noreferrer'>{submission.fileName}</a></div>}
    {submission && <p className='mt-2 text-xs text-muted-foreground'>{submission.status === 'late' ? 'Submitted after deadline: ' : 'Submitted before deadline: '}{new Date(submission.submittedAt).toLocaleString()}</p>}
    {submission && <p className={`mt-2 rounded-lg p-2 text-xs ${deadlinePassed ? 'bg-red-500/10 text-red-600' : 'bg-emerald-500/10 text-emerald-700'}`}>{deadlinePassed ? 'The deadline has passed. This submission is locked.' : 'The deadline is still open. You may replace this submission.'}</p>}
    <div className='mt-4 space-y-3'><label className={`block rounded-lg border border-dashed p-3 text-sm ${canEditSubmission ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}`}><span className='flex items-center gap-2 font-medium'><Upload className='h-4 w-4' />{submission ? 'Choose a replacement file' : 'Choose any assignment file'}</span><input className='mt-2 block w-full text-sm' type='file' disabled={!canEditSubmission || uploading} onChange={(event) => selectFile(event.target.files?.[0] || null)} /></label>{file && <label className='block text-sm font-medium'>Rename before upload<Input className='mt-1' value={fileName} onChange={(event) => setFileName(event.target.value)} /><span className='mt-1 block text-xs font-normal text-muted-foreground'>The original file extension is preserved automatically.</span></label>}{error && <p className='text-sm text-red-600'>{error}</p>}<button disabled={!canEditSubmission || !file || uploading} className='rounded bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-50' onClick={() => void upload()}>{uploading ? 'Uploading...' : submission ? 'Replace submission' : deadlinePassed ? 'Upload late submission' : 'Upload assignment'}</button></div>
  </div>
}

function ResourceCard({ block }: { block: PageBlock }) {
  const marker = '__FILE__:'
  const index = block.content.lastIndexOf(marker)
  const text = index >= 0 ? block.content.slice(0, index).trim() : ''
  const fileName = index >= 0 ? block.content.slice(index + marker.length).trim() : block.content || 'Document'
  const extension = fileName.split('.').pop()?.toLowerCase() || ''
  const Icon = ['pdf', 'doc', 'docx', 'txt', 'rtf'].includes(extension) ? FileText : ['xls', 'xlsx', 'csv'].includes(extension) ? FileSpreadsheet : ['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(extension) ? FileImage : ['mp3', 'wav', 'm4a', 'webm'].includes(extension) ? FileAudio : ['mp4', 'mov'].includes(extension) ? FileVideo : ['zip', 'rar'].includes(extension) ? FileArchive : ['html', 'css', 'js', 'ts', 'py'].includes(extension) ? FileCode2 : FileType2
  const documentRow = createElement('div', { className: 'flex flex-col gap-3 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between' }, createElement('div', { className: 'flex min-w-0 items-center gap-3' }, createElement(Icon, { className: 'h-8 w-8 shrink-0 text-primary' }), createElement('p', { className: 'truncate font-medium' }, fileName)), createElement('div', { className: 'flex gap-2' }, createElement('a', { className: 'inline-flex h-8 items-center gap-1 rounded-md border px-3 text-sm', href: block.url || '#', target: '_blank', rel: 'noreferrer' }, createElement(Eye, { className: 'h-4 w-4' }), 'Preview'), createElement('a', { className: 'inline-flex h-8 items-center gap-1 rounded-md bg-primary px-3 text-sm text-primary-foreground', href: block.url || '#', download: true }, createElement(Download, { className: 'h-4 w-4' }), 'Download')))
  const audioPreview = ['mp3', 'wav', 'm4a', 'webm'].includes(extension) && block.url ? createElement('audio', { className: 'w-full', controls: true, src: block.url }) : null
  const addedAt = new Date(block.createdAt).toLocaleString()
  return createElement('div', { className: 'space-y-3', title: 'Added: ' + addedAt }, text && createElement('p', { className: 'rounded-lg px-3 py-2 text-base' }, text), documentRow, audioPreview)
}

export function PageBlockRenderer({ block, previewMode = false }: { block: PageBlock; previewMode?: boolean }) {
  const style = { color: block.color, backgroundColor: block.background === 'transparent' ? undefined : block.background, textAlign: block.align, fontStyle: block.fontStyle ?? 'normal', textDecoration: block.textDecoration ?? 'none' } as const
  const classes = `rounded-lg px-3 py-2 ${sizes[block.fontSize]} ${weights[block.fontWeight]}`
  const addedAt = `Added: ${new Date(block.createdAt).toLocaleString()}`
  if ((block as PageBlock).type === 'resource') return <ResourceCard block={block} />
  if (block.type === 'quiz') return <QuizCard block={block} addedAt={addedAt} previewMode={previewMode} />
  if (block.type === 'assignment') return <AssignmentCard block={block} addedAt={addedAt} />
  if (block.type === 'divider') return <hr className="my-4 border-border" title={addedAt} />
  if (block.type === 'notice') return <div className={`${classes} border-l-4`} style={{ ...style, borderLeftColor: block.borderColor ?? block.color }} title={addedAt}>{block.content}</div>
  if (block.type === 'link') return <a className={`${classes} block underline`} style={style} href={block.url || '#'} target="_blank" rel="noreferrer" title={addedAt}>{block.content || block.url}</a>
  if (block.type === 'resource') return <a className={`${classes} block border border-border hover:shadow-sm`} style={style} href={block.url || '#'} target="_blank" rel="noreferrer"><span className="block font-bold">{block.content}</span><span className="text-sm opacity-70">Open resource</span></a>
  const Tag = block.type === 'heading' ? 'h2' : 'p'
  return <Tag className={classes} style={style} title={addedAt}>{block.content}</Tag>
}
