import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Flame } from 'lucide-react'
import { useEntries, useLoggedDays } from '../lib/api'
import { celebrationsOn } from '../lib/celebrate'
import { confetti } from '../lib/confetti'
import { flameFor, MILESTONES, nextMilestone, streakLine, streakOf } from '../lib/streak'

export function useStreak(today: string) {
  const logged = useLoggedDays()
  const entries = useEntries(today)
  const days = new Set(logged.data)
  // Today's list updates the instant you add or remove something.
  if (entries.data?.length) days.add(today)
  else if (entries.isSuccess) days.delete(today)
  return { ...streakOf(days, today), ready: logged.isSuccess && entries.isSuccess }
}

function BigFlame({ count, size }: { count: number; size?: number }) {
  const f = flameFor(count)
  return <Flame aria-hidden size={size ?? f.size} className={`${f.color} ${count ? 'flame-flicker fill-current' : ''}`} />
}

/** The streak, shown on the History page. */
export function StreakCard({ today }: { today: string }) {
  const { count, loggedToday, ready } = useStreak(today)
  // Easter egg: five quick taps on the flame and it dances.
  const taps = useRef<number[]>([])
  const [dancing, setDancing] = useState(false)
  useEffect(() => {
    if (!dancing) return
    const t = window.setTimeout(() => setDancing(false), 3500)
    return () => window.clearTimeout(t)
  }, [dancing])
  function tapFlame() {
    const now = Date.now()
    taps.current = [...taps.current.filter((t) => now - t < 2000), now]
    if (taps.current.length < 5) return
    taps.current = []
    setDancing(true)
    navigator.vibrate?.([20, 40, 20])
  }
  if (!ready) return null
  const next = nextMilestone(count)
  const message = !count ? 'Log any food to start a streak.'
    : !loggedToday ? 'Log something today to keep it going.'
    : next ? `${next - count} more ${next - count === 1 ? 'day' : 'days'} to the ${next}-day milestone.` : 'Legendary. Keep it burning.'
  return (
    <section aria-label={`${count}-day logging streak`} className="card flex items-center gap-3 p-3">
      <button aria-label="Streak flame" onClick={tapFlame} className={`press relative flex h-12 w-12 shrink-0 items-center justify-center ${loggedToday || dancing ? '' : 'opacity-60'}`}>
        {dancing ? (
          <span data-testid="dancing-flame" className="flame-party relative flex items-end">
            <Flame aria-hidden size={18} className="flame-dance fill-current text-orange-400 [animation-delay:-0.2s]" />
            <Flame aria-hidden size={34} className="flame-dance -mx-1.5 fill-current text-red-400" />
            <Flame aria-hidden size={18} className="flame-dance fill-current text-amber-300 [animation-delay:-0.35s]" />
          </span>
        ) : <BigFlame count={count} size={flameFor(count).size + 10} />}
      </button>
      <div>
        <div className="text-2xl font-bold tabular-nums">{count}<span className="ml-1.5 text-sm font-normal text-slate-400">day streak</span></div>
        <div className="text-xs text-slate-400">{dancing ? 'You found the flame dance.' : message}</div>
      </div>
    </section>
  )
}

const SEEN = 'macros-streak-seen'

/** After the first log of the day: a short message, or a bigger moment at 7, 30, 100 and 365 days. */
export function useStreakRewards(today: string) {
  const { count, loggedToday, ready } = useStreak(today)
  const [show, setShow] = useState<number | null>(null)
  useEffect(() => {
    if (!ready || !loggedToday || !celebrationsOn()) return
    try { if (localStorage.getItem(SEEN) === today) return } catch { return }
    const t = window.setTimeout(() => {
      try { localStorage.setItem(SEEN, today) } catch { /* private mode */ }
      setShow(count)
      if (MILESTONES.includes(count)) confetti(true)
    }, 500)
    return () => window.clearTimeout(t)
  }, [ready, loggedToday, today, count])
  useEffect(() => {
    if (show === null) return
    const t = window.setTimeout(() => setShow(null), MILESTONES.includes(show) ? 3800 : 2600)
    return () => window.clearTimeout(t)
  }, [show])

  if (show === null) return null
  return createPortal(
    MILESTONES.includes(show) ? (
      <button onClick={() => setShow(null)} role="status"
        className="fixed inset-x-6 top-[30%] z-[55] mx-auto flex max-w-xs animate-fade flex-col items-center gap-2 rounded-3xl border-2 border-orange-400/80 bg-raised px-6 py-5 text-center shadow-[0_0_0_100vmax_rgb(0_0_0/0.45),0_20px_50px_rgb(0_0_0/0.5)]">
        <BigFlame count={show} size={56} />
        <span className="text-2xl font-bold">{show}-day streak!</span>
        <span className="text-sm text-slate-300">{show >= 100 ? "That's elite consistency." : show >= 30 ? 'A whole month. You built a habit.' : "One full week. You're on fire."}</span>
      </button>
    ) : (
      <div role="status" className="pointer-events-none fixed inset-x-4 top-[calc(env(safe-area-inset-top)+0.75rem)] z-[55] mx-auto flex w-fit max-w-sm animate-rise items-center gap-2 rounded-full border border-line bg-raised px-4 py-2.5 text-sm font-semibold shadow-2xl">
        <BigFlame count={show} />{streakLine(show)}
      </div>
    ), document.body)
}
