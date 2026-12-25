import { goalStatus } from './macros'

export type Celebration = 'protein'

/** True the first time protein is reached on a day. The other bars don't matter. */
export const proteinNewlyReached = (protein: number, goal: number, tolerancePct: number, seen: Celebration[]) =>
  goal > 0 && !seen.includes('protein') && goalStatus('protein', protein, goal, tolerancePct) === 'hit'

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

const RAINBOW_KEY = 'macros-rainbow'
export function rainbowOn() {
  try { return localStorage.getItem(RAINBOW_KEY) !== 'off' } catch { return true }
}
export function setRainbow(on: boolean) {
  try { localStorage.setItem(RAINBOW_KEY, on ? 'on' : 'off') } catch { /* private mode */ }
}

const LIQUID_KEY = 'macros-liquid'
export function liquidOn() {
  try { return localStorage.getItem(LIQUID_KEY) !== 'off' } catch { return true }
}
export function setLiquid(on: boolean) {
  try { localStorage.setItem(LIQUID_KEY, on ? 'on' : 'off') } catch { /* private mode */ }
}
