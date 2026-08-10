'use client'

import { useEffect, useRef } from 'react'
import { toast } from 'react-hot-toast'
import { useAuth } from '@/lib/auth-context'
import { listConversations } from '@/lib/backend-api'

export function MessageNotifications() {
  const { user, role } = useAuth()
  const known = useRef<Record<string, string>>({})
  const ready = useRef(false)

  useEffect(() => {
    if (!user || (role !== 'teacher' && role !== 'student')) return
    let active = true
    const check = async () => {
      try {
        const { conversations } = await listConversations()
        if (!active) return
        for (const conversation of conversations) {
          const previous = known.current[conversation.studentUid]
          const next = conversation.lastMessageId || conversation.lastMessageAt
          if (ready.current && next && next !== previous && conversation.lastMessageSenderUid !== user.uid) {
            const title = role === 'teacher' ? 'New message from ' + conversation.studentName : 'New message from your teacher'
            toast.success(title + ': ' + (conversation.lastMessage || 'Attachment'))
            if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
              new Notification(title, { body: conversation.lastMessage || 'New attachment' })
            }
          }
          known.current[conversation.studentUid] = next || ''
        }
        ready.current = true
      } catch { /* Keep the app usable while the backend reconnects. */ }
    }
    void check()
    const timer = window.setInterval(check, 8000)
    return () => { active = false; window.clearInterval(timer) }
  }, [user?.uid, role])
  return null
}
