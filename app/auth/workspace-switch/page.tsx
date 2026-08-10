'use client'

import { useEffect, useState } from 'react'
import { browserLocalPersistence, setPersistence, signInWithCustomToken } from 'firebase/auth'
import { Building2, Loader2 } from 'lucide-react'
import { auth } from '@/lib/firebase'
import { getMyProfile } from '@/lib/backend-api'

export default function WorkspaceSwitchPage() {
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false

    const openWorkspace = async () => {
      const token = new URLSearchParams(window.location.hash.slice(1)).get('token')
      if (!token) {
        setError('The workspace switch link is missing or expired. Return to the previous app and try again.')
        return
      }

      try {
        await setPersistence(auth, browserLocalPersistence)
        const credential = await signInWithCustomToken(auth, token)
        // Wait for Firebase to refresh the ID token and confirm the profile before
        // entering the protected portal. This prevents a second sign-in prompt.
        await credential.user.getIdToken(true)
        const { profile } = await getMyProfile()
        if (!profile) throw new Error('Your profile could not be loaded.')
        sessionStorage.setItem('magical-ict-session-profile', JSON.stringify(profile))
        if (!cancelled) window.location.replace('/teacher')
      } catch (switchError: any) {
        if (!cancelled) setError(switchError?.message || 'The workspace switch link expired. Return to the previous app and try again.')
      }
    }

    void openWorkspace()
    return () => { cancelled = true }
  }, [])

  return <main className='grid min-h-screen place-items-center bg-background p-6'><section className='w-full max-w-md rounded-2xl border bg-card p-8 text-center shadow-sm'><Building2 className='mx-auto h-12 w-12 text-primary' />{error ? <><h1 className='mt-5 text-xl font-bold'>Could not open workspace</h1><p className='mt-3 text-sm text-muted-foreground'>{error}</p></> : <><h1 className='mt-5 text-xl font-bold'>Switching workspace</h1><p className='mt-3 text-sm text-muted-foreground'>Signing you in automatically and loading your workspace...</p><Loader2 className='mx-auto mt-6 h-6 w-6 animate-spin text-primary' /></>}</section></main>
}