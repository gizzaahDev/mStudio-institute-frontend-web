'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useTheme } from '@/lib/theme-context'
import { useAuth } from '@/lib/auth-context'
import { Navbar } from '@/components/layout/navbar'
import { AppFooter } from '@/components/layout/app-footer'
import { StudentMoodPicker } from '@/components/student/student-mood-picker'
import { StudentMoodTheme } from '@/components/student/student-mood-theme'
import { LogOut, Moon, Palette, Sun } from 'lucide-react'

export default function SettingsPage() {
  const { theme, setTheme, isDarkMode } = useTheme()
  const { logout } = useAuth()

  const handleLogout = async () => {
    await logout()
    window.location.href = '/'
  }

  return (
    <StudentMoodTheme>
      <Navbar />
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="space-y-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Settings</h1>
            <p className="text-muted-foreground mt-2">Customize your experience and mood colours.</p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Theme Preferences</CardTitle>
              <CardDescription>Keep the classic light/dark theme controls.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <Button variant={theme === 'light' ? 'default' : 'outline'} className="gap-2" onClick={() => setTheme('light')}>
                  <Sun className="h-4 w-4" />
                  Light
                </Button>
                <Button variant={theme === 'dark' ? 'default' : 'outline'} className="gap-2" onClick={() => setTheme('dark')}>
                  <Moon className="h-4 w-4" />
                  Dark
                </Button>
                <Button variant={theme === 'system' ? 'default' : 'outline'} className="gap-2" onClick={() => setTheme('system')}>
                  System
                </Button>
              </div>
              <p className="text-sm text-muted-foreground">
                Current: {isDarkMode ? 'Dark Mode' : 'Light Mode'}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Palette className="h-5 w-5 text-primary" />
                Student Mood Theme
              </CardTitle>
              <CardDescription>Pick one of the ready-made mood themes for the student app.</CardDescription>
            </CardHeader>
            <CardContent>
              <StudentMoodPicker showPreferences />
            </CardContent>
          </Card>


          <Card>
            <CardHeader>
              <CardTitle>Notifications</CardTitle>
              <CardDescription>Manage how you receive updates</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input type="checkbox" defaultChecked className="w-4 h-4 rounded border-border" />
                  <span className="text-foreground">Email notifications</span>
                </label>
                <label className="flex items-center gap-3 cursor-pointer">
                  <input type="checkbox" defaultChecked className="w-4 h-4 rounded border-border" />
                  <span className="text-foreground">In-app notifications</span>
                </label>
                <label className="flex items-center gap-3 cursor-pointer">
                  <input type="checkbox" className="w-4 h-4 rounded border-border" />
                  <span className="text-foreground">Push notifications</span>
                </label>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Privacy & Data</CardTitle>
              <CardDescription>Control your data and privacy</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input type="checkbox" defaultChecked className="w-4 h-4 rounded border-border" />
                  <span className="text-foreground">Allow data analytics</span>
                </label>
                <label className="flex items-center gap-3 cursor-pointer">
                  <input type="checkbox" defaultChecked className="w-4 h-4 rounded border-border" />
                  <span className="text-foreground">Enable offline access</span>
                </label>
              </div>
              <Button variant="outline" className="w-full">
                Download My Data
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Account</CardTitle>
              <CardDescription>Manage your account</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button variant="outline" className="w-full justify-start gap-2" onClick={handleLogout}>
                <LogOut className="h-4 w-4" />
                Sign Out
              </Button>
              <p className="text-xs text-muted-foreground text-center">
                For support, contact us at admin@magicalict.com
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
      <AppFooter />
    </StudentMoodTheme>
  )
}
