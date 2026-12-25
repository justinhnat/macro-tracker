import { useEffect, useState } from 'react'
import { ChartColumn, House, Plus, Settings as Cog, Utensils } from 'lucide-react'
import type { Session } from '@supabase/supabase-js'
import { useQueryClient } from '@tanstack/react-query'
import { Skeleton } from './components/ui'
import { Login } from './components/Login'
import { useGoalCelebration } from './components/Celebration'
import { useStreakRewards } from './components/Streak'
import { configured, supabase } from './lib/supabase'
import { defaultMealForNow, useToday } from './lib/dates'
import { useRealtimeSync } from './lib/realtime'
import { haptic, useSwipe } from './lib/ui-hooks'
import type { Meal } from './lib/types'
import { Today } from './pages/Today'
import { AddFood } from './pages/AddFood'
import { History } from './pages/History'
import { Settings } from './pages/Settings'

type Tab = 'today' | 'history' | 'add' | 'meals' | 'settings'
// Left to right, so screens slide in from the side you tapped.
const NAV: { id: Tab; label: string; icon: typeof House }[] = [
  { id: 'today', label: 'Today', icon: House },
  { id: 'history', label: 'History', icon: ChartColumn },
  { id: 'add', label: 'Add', icon: Plus },
  { id: 'meals', label: 'Meals', icon: Utensils },
  { id: 'settings', label: 'Settings', icon: Cog },
]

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
  if (session === undefined) return <div className="mx-auto max-w-md p-4"><Skeleton rows={5} className="h-20" /></div>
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
  const celebration = useGoalCelebration(today)
  const streakReward = useStreakRewards(today)

  // At midnight, move to the new day if you were looking at "today". Nothing is deleted.
  useEffect(() => { if (followToday) setDate(today) }, [today, followToday])
  const pickDate = (d: string) => { setDate(d); setFollowToday(d === today) }

  const [slide, setSlide] = useState('animate-fade')
  const go = (next: Tab) => {
    setSlide(NAV.findIndex((n) => n.id === next) >= NAV.findIndex((n) => n.id === tab) ? 'animate-from-right' : 'animate-from-left')
    setTab(next)
    window.scrollTo(0, 0)
  }
  const current = NAV.findIndex((n) => n.id === tab)
  const swipe = useSwipe((step) => {
    const next = NAV[current + step]
    if (next) { haptic(); go(next.id) }
  })
  const addProps = { date, today, meal, setMeal, onDone: () => go('today') }

  return (
    <div className="mx-auto max-w-2xl overflow-x-clip lg:max-w-5xl">
      {celebration.message}
      {streakReward}
      <main className="min-h-dvh px-4 pb-36" {...swipe}>
        <div key={tab} className={slide}>
          <div className={tab === 'add' || tab === 'meals' ? '' : 'pt-safe'}>
            {tab === 'today' && <Today date={date} today={today} setDate={pickDate} onAdd={(m) => { setMeal(m); go('add') }} glow={celebration.glow} onReplay={celebration.play} />}
            {tab === 'add' && <AddFood {...addProps} />}
            {tab === 'meals' && <AddFood {...addProps} initialTab="presets" />}
            {tab === 'history' && <div className="mx-auto max-w-2xl"><History today={today} openDay={(d) => { pickDate(d); go('today') }} /></div>}
            {tab === 'settings' && <div className="mx-auto max-w-2xl"><Settings email={email} /></div>}
          </div>
        </div>
      </main>
      <nav aria-label="Main" className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pb-safe">
        <div className="pointer-events-auto relative mx-auto grid max-w-md grid-cols-5 rounded-3xl border border-line bg-surface/95 px-1 shadow-2xl backdrop-blur">
          <span aria-hidden className={`absolute left-1 top-1 h-[calc(100%-0.5rem)] rounded-2xl bg-accent/12 transition-[transform,opacity] duration-200 ease-out-soft`}
            style={{ width: 'calc((100% - 0.5rem) / 5)', transform: `translateX(${current * 100}%)` }} />
          {NAV.map(({ id, label, icon: Icon }) => (
            <button key={id} aria-current={tab === id ? 'page' : undefined}
              onClick={() => { haptic(); if (id === 'add' || id === 'meals') setMeal(date === today ? defaultMealForNow() : meal); go(id) }}
              className={`press relative flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium ${tab === id ? 'text-accent' : 'text-slate-400'}`}>
              {id === 'add' ? <AddIcon active={tab === 'add'} /> : <Icon size={22} />}
              {label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  )
}

/** The raised green button, which settles into an ordinary tab icon while you're on the Add page. */
function AddIcon({ active }: { active: boolean }) {
  return (
    <span className={`relative flex items-center justify-center rounded-full transition-all duration-300 ease-out-soft ${active ? 'mt-0 h-[22px] w-[22px] text-accent' : '-mt-8 h-16 w-16 text-slate-950'}`}>
      <span aria-hidden className={`absolute inset-0 rounded-full bg-gradient-to-b from-accent-hi to-accent shadow-lg shadow-accent/30 ring-4 ring-ink transition-all duration-300 ease-out-soft ${active ? 'scale-50 opacity-0' : ''}`} />
      <Plus aria-hidden className={`relative transition-all duration-300 ease-out-soft ${active ? 'h-[22px] w-[22px] rotate-180 stroke-[2.25]' : 'h-[30px] w-[30px] stroke-[2.75]'}`} />
    </span>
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
