import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Trophy } from 'lucide-react'
import { celebrationsOn, markSeen, newlyReached, seenOn, type Celebration } from '../lib/celebrate'
import { confetti } from '../lib/confetti'
import type { Macros } from '../lib/types'

/** Plays a celebration. Returns the protein glow flag and the "all goals" message to render. */
export function useCelebration() {
  const [glow, setGlow] = useState(false)
  const [banner, setBanner] = useState(false)
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach(window.clearTimeout), [])

  const play = useCallback((what: Celebration[]) => {
    const big = what.includes('all')
    const bar = document.querySelector('[role="meter"][aria-label="Protein"]')
    confetti(big, bar?.getBoundingClientRect())
    // Android only: iPhone doesn't let web apps vibrate.
    navigator.vibrate?.(big ? [18, 60, 28] : 18)
    if (what.includes('protein')) { setGlow(true); timers.current.push(window.setTimeout(() => setGlow(false), 2600)) }
    if (big) { setBanner(true); timers.current.push(window.setTimeout(() => setBanner(false), 3200)) }
  }, [])

  const message = banner ? createPortal(
    <button onClick={() => setBanner(false)} role="status"
      className="fixed inset-x-6 top-[32%] z-[55] mx-auto flex max-w-xs animate-fade flex-col items-center gap-2 rounded-3xl border-2 border-amber-300/80 bg-raised px-6 py-5 text-center shadow-[0_0_0_100vmax_rgb(0_0_0/0.45),0_20px_50px_rgb(0_0_0/0.5)]">
      <Trophy size={34} className="text-amber-300" />
      <span className="text-xl font-bold">Daily Goals Complete!</span>
      <span className="text-sm text-slate-400">Every bar is in the green.</span>
    </button>, document.body) : null

  return { glow, play, message }
}

/** Watches today's totals and celebrates each goal the first time it is reached that day. */
export function useGoalCelebration({ ready, date, totals, goal, tolerancePct }: { ready: boolean; date: string; totals: Macros; goal?: Macros; tolerancePct: number }) {
  const { glow, play, message } = useCelebration()
  useEffect(() => {
    if (!ready || !goal) return
    const due = newlyReached(totals, goal, tolerancePct, seenOn(date))
    if (!due.length) return
    // Let the bar finish filling first.
    const t = window.setTimeout(() => {
      markSeen(date, due)
      if (celebrationsOn()) play(due)
    }, 350)
    return () => window.clearTimeout(t)
  }, [ready, date, totals, goal, tolerancePct, play])
  return { glow, message }
}
