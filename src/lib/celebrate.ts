import { goalStatus, MACRO_KEYS } from './macros'
import type { Macros } from './types'

export type Celebration = 'protein' | 'all'

/** Which goals are newly reached. "All" means every bar is in its green zone at once. */
export function newlyReached(totals: Macros, goal: Macros, tolerancePct: number, seen: Celebration[]): Celebration[] {
  const hit = (k: (typeof MACRO_KEYS)[number]) => goal[k] > 0 && goalStatus(k, totals[k], goal[k], tolerancePct) === 'hit'
  const reached: Celebration[] = []
  if (hit('protein') && !seen.includes('protein')) reached.push('protein')
  if (MACRO_KEYS.every(hit) && !seen.includes('all')) reached.push('all')
  return reached
}

const SEEN_KEY = 'macros-celebrated'
const OFF_KEY = 'macros-celebrations'

// Only today is remembered, so nothing piles up.
export function seenOn(date: string): Celebration[] {
  try {
    const saved = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '{}')
    return saved.date === date ? saved.goals : []
  } catch { return [] }
}
export function markSeen(date: string, goals: Celebration[]) {
  try { localStorage.setItem(SEEN_KEY, JSON.stringify({ date, goals: [...new Set([...seenOn(date), ...goals])] })) } catch { /* private mode */ }
}

export function celebrationsOn() {
  try { return localStorage.getItem(OFF_KEY) !== 'off' } catch { return true }
}
export function setCelebrations(on: boolean) {
  try { localStorage.setItem(OFF_KEY, on ? 'on' : 'off') } catch { /* private mode */ }
}
