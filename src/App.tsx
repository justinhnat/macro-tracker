import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { useQueryClient } from '@tanstack/react-query'
import { Login } from './components/Login'
import { configured, supabase } from './lib/supabase'
import { defaultMealForNow, useToday } from './lib/dates'
import { useRealtimeSync } from './lib/realtime'
import type { Meal } from './lib/types'
import { Today } from './pages/Today'
import { AddFood } from './pages/AddFood'
import { History } from './pages/History'
import { Settings } from './pages/Settings'

type Tab = 'today' | 'add' | 'history' | 'settings'

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const qc = useQueryClient()

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      if (event === 'SIGNED_OUT') qc.clear()
    })
    return () => sub.subscription.unsubscribe()
  }, [qc])

  if (!configured) return <NotConfigured />
  if (session === undefined) return <div className="flex h-full items-center justify-center text-slate-500">Loading…</div>
  if (!session) return <Login />
  return <Shell userId={session.user.id} email={session.user.email} />
}

function Shell({ userId, email }: { userId: string; email?: string }) {
  const today = useToday()
  const [date, setDate] = useState(today)
  const [followToday, setFollowToday] = useState(true)
  const [tab, setTab] = useState<Tab>('today')
  const [meal, setMeal] = useState<Meal>(defaultMealForNow())
  useRealtimeSync(userId)

  // At midnight, move to the new day if you were looking at "today". Nothing is deleted.
  useEffect(() => { if (followToday) setDate(today) }, [today, followToday])
  const pickDate = (d: string) => { setDate(d); setFollowToday(d === today) }

  const tabs: { id: Tab; label: string; icon: string }[] = [
    { id: 'today', label: 'Today', icon: '◎' },
    { id: 'add', label: 'Add', icon: '＋' },
    { id: 'history', label: 'History', icon: '▤' },
    { id: 'settings', label: 'Settings', icon: '⚙' },
  ]

  return (
    <div className="mx-auto flex min-h-full max-w-2xl flex-col">
      <main className="flex-1 px-4 pb-28 pt-safe">
        <div className="pt-3">
          {tab === 'today' && <Today date={date} today={today} setDate={pickDate} onAdd={(m) => { setMeal(m); setTab('add') }} />}
          {tab === 'add' && <AddFood date={date} today={today} meal={meal} setMeal={setMeal} onDone={() => setTab('today')} />}
          {tab === 'history' && <History today={today} openDay={(d) => { pickDate(d); setTab('today') }} />}
          {tab === 'settings' && <Settings email={email} />}
        </div>
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-800 bg-slate-950/95 pb-safe backdrop-blur">
        <div className="mx-auto flex max-w-2xl">
          {tabs.map((t) => (
            <button key={t.id}
              onClick={() => { if (t.id === 'add') setMeal(date === today ? defaultMealForNow() : meal); setTab(t.id) }}
              className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-xs ${tab === t.id ? 'text-emerald-300' : 'text-slate-400'}`}>
              <span className={`text-xl leading-none ${t.id === 'add' ? 'flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500 text-slate-950' : ''}`}>{t.icon}</span>
              {t.id !== 'add' && t.label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  )
}

function NotConfigured() {
  return (
    <div className="mx-auto max-w-md p-6 text-sm text-slate-300">
      <h1 className="mb-2 text-xl font-bold text-white">Almost there</h1>
      <p>Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in <code>.env.local</code> (local) or in Vercel's environment variables, then reload. See docs/SETUP.md.</p>
    </div>
  )
}
