'use client'

import { useMemo } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { useAppSettings } from '@/lib/app-settings-context'

export function DashboardSeasonalEffects() {
  const { settings } = useAppSettings()
  const now = new Date()
  const month = now.getMonth() + 1
  const day = now.getDate()
  const christmas = month === 12 && day >= 24 && day <= 26
  const newYear = (month === 12 && day === 31) || (month === 1 && day <= 2)
  const greeting = christmas ? 'Merry Christmas! Wishing you joy, peace, and success.' : newYear ? 'Happy New Year! May this year bring learning, happiness, and achievement.' : ''
  const effect = settings.visualEffects
  const enabled = effect.fallingEnabled || Boolean(greeting && effect.holidayGreetings)
  const count = Math.max(0, Math.min(60, effect.fallingCount))
  const items = useMemo(() => Array.from({ length: count }, (_, index) => ({
    id: index,
    left: ((index * 37 + 11) % 100) + '%',
    delay: -((index * 0.73) % 12) + 's',
    duration: (7 + (index * 17 % 8)) + 's',
    size: (12 + (index * 7 % 17)) + 'px',
  })), [count])
  return <>
    {greeting && effect.holidayGreetings && <Card className='border-sky-300/40 bg-gradient-to-r from-sky-500/10 via-white/5 to-violet-500/10'><CardContent className='py-5 text-center'><p className='text-xl font-bold'>{greeting}</p></CardContent></Card>}
    {enabled && <div className='dashboard-fall-layer' aria-hidden='true'>{items.map((item) => effect.fallingAssetUrl ? <img key={item.id} src={effect.fallingAssetUrl} alt='' className='dashboard-fall-item object-contain' style={{ left: item.left, animationDelay: item.delay, animationDuration: item.duration, width: item.size, height: item.size }} /> : <span key={item.id} className='dashboard-fall-item' style={{ left: item.left, animationDelay: item.delay, animationDuration: item.duration, fontSize: item.size }}>{effect.fallingSymbol || '❄'}</span>)}</div>}
  </>
}