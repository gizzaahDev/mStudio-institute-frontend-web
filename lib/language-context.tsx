'use client'

import { createContext, useContext, useEffect, useState } from 'react'

export type AppLanguage = 'en' | 'si'
const sinhala: Record<string, string> = {
  'Dashboard': 'මුල් පිටුව',
  'Student Dashboard': 'ශිෂ්‍ය මුල් පිටුව',
  'Teacher Dashboard': 'ගුරු මුල් පිටුව',
  'Reception': 'පිළිගැනීම',
  'My Learning Space': 'මගේ ICT අවකාශය',
  'Progress & Grades': 'ප්‍රගතිය සහ ලකුණු',
  'Attendance': 'පැමිණීම',
  'Assignments': 'පැවරුම්',
  'Messages': 'පණිවිඩ',
  'Calendar': 'දින දර්ශනය',
  'My Profile': 'මගේ පැතිකඩ',
  'Settings': 'සැකසුම්',
  'Classes': 'පන්ති',
  'Students': 'ශිෂ්‍යයන්',
  'Reports': 'වාර්තා',
  'Payments': 'ගෙවීම්',
  'Profile & Institutes': 'පැතිකඩ සහ ආයතන',
  'Quotes & Notices': 'උපුටා දැක්වීම් සහ දැන්වීම්',
  'QR & Quick Update': 'QR සහ ඉක්මන් යාවත්කාලීන',
  'Average score': 'සාමාන්‍ය ලකුණු',
  'Pending tasks': 'ඉතිරි කාර්යයන්',
  'Unread messages': 'නොකියවූ පණිවිඩ',
  'Active batches': 'ක්‍රියාත්මක කණ්ඩායම්',
  'Approved students': 'අනුමත ශිෂ්‍යයන්',
  'Attendance today': 'අද පැමිණීම',
  'Recent results': 'මෑත ප්‍රතිඵල',
  'Upcoming learning activities': 'ඉදිරි ඉගෙනුම් කටයුතු',
  'Quick actions': 'ඉක්මන් ක්‍රියා',
  'Special Notices': 'විශේෂ දැන්වීම්',
  'Sign Out': 'ඉවත් වන්න',
  'Good morning': 'සුභ උදෑසනක්',
  'Good afternoon': 'සුභ දහවලක්',
  'Good evening': 'සුභ සන්ධ්‍යාවක්',
  'Index': 'අංකය',
  'English': 'English',
  'Sinhala': 'සිංහල',
}
type LanguageContextValue = { language: AppLanguage; setLanguage: (language: AppLanguage) => void; translate: (text: string) => string }
const LanguageContext = createContext<LanguageContextValue | null>(null)

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<AppLanguage>('en')
  useEffect(() => { const saved = localStorage.getItem('magical-ict-language'); if (saved === 'si') setLanguageState('si') }, [])
  const setLanguage = (next: AppLanguage) => { setLanguageState(next); localStorage.setItem('magical-ict-language', next); document.documentElement.lang = next === 'si' ? 'si' : 'en' }
  const translate = (text: string) => language === 'si' ? sinhala[text] || text : text
  return <LanguageContext.Provider value={{ language, setLanguage, translate }}>{children}</LanguageContext.Provider>
}
export function useLanguage() { const value = useContext(LanguageContext); if (!value) throw new Error('useLanguage must be used inside LanguageProvider'); return value }

export function LanguageSwitcher() {
  const { language, setLanguage } = useLanguage()
  return <select aria-label='Language' value={language} onChange={(event) => setLanguage(event.target.value as AppLanguage)} className='h-9 rounded-md border bg-background px-2 text-xs font-medium text-foreground'><option value='en'>English</option><option value='si'>සිංහල</option></select>
}