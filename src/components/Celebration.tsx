import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Trophy } from 'lucide-react'
import { celebrationsOn, markSeen, proteinNewlyReached, seenOn } from '../lib/celebrate'
import { confetti } from '../lib/confetti'
import { useDayLog, useEntries, useGoals, useProfile } from '../lib/api'
import { sumEntries } from '../lib/macros'

/** Plays a celebration. Returns the protein glow flag and the message to render. */
export function useCelebration() {
  const [glow, setGlow] = useState(false)
  const [banner, setBanner] = useState(false)
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach(window.clearTimeout), [])

  const play = useCallback(() => {
    const bar = document.querySelector('[role="meter"][aria-label="Protein"]')
    confetti(true, bar?.getBoundingClientRect())
    // Android only: iPhone doesn't let web apps vibrate.
    navigator.vibrate?.([18, 60, 28])
    setGlow(true)
    setBanner(true)
    timers.current.push(window.setTimeout(() => setGlow(false), 2600), window.setTimeout(() => setBanner(false), 3200))
  }, [])

  const message = banner ? createPortal(
    <button onClick={() => setBanner(false)} role="status"
      className="fixed inset-x-6 top-[32%] z-[55] mx-auto flex max-w-xs animate-fade flex-col items-center gap-2 rounded-3xl border-2 border-amber-300/80 bg-raised px-6 py-5 text-center shadow-[0_0_0_100vmax_rgb(0_0_0/0.45),0_20px_50px_rgb(0_0_0/0.5)]">
      <Trophy size={34} className="text-amber-300" />
      <span className="text-xl font-bold">Protein Goal Reached!</span>
    </button>, document.body) : null

  return { glow, play, message }
}

/**
 * Celebrates the protein goal the first time it is reached each day. It watches today's
 * log from the app shell, so it plays on whichever screen you added the food from.
 */
export function useGoalCelebration(today: string) {
  const { glow, play, message } = useCelebration()
  const entries = useEntries(today)
  const dayLog = useDayLog(today)
  const goals = useGoals()
  const profile = useProfile()
  const ready = entries.isSuccess && dayLog.isSuccess && profile.isSuccess
  const protein = sumEntries(entries.data ?? []).protein
  const goal = goals.data?.[dayLog.data?.day_type ?? profile.data?.default_day_type ?? 'rest']?.protein
  const tolerancePct = profile.data?.tolerance_pct ?? 5
  useEffect(() => {
    if (!ready || goal === undefined) return
    if (!proteinNewlyReached(protein, goal, tolerancePct, seenOn(today))) return
    // Let the bar finish filling first.
    const t = window.setTimeout(() => {
      markSeen(today, ['protein'])
      if (celebrationsOn()) play()
    }, 350)
    return () => window.clearTimeout(t)
  }, [ready, today, protein, goal, tolerancePct, play])
  return { glow, play, message }
}
