import type { DailyTotal, LogEntry, Macros } from './types'

export const MACRO_KEYS = ['calories', 'protein', 'carbs', 'fat'] as const
export type MacroKey = (typeof MACRO_KEYS)[number]
export const MACRO_LABEL: Record<MacroKey, string> = { calories: 'Calories', protein: 'Protein', carbs: 'Carbs', fat: 'Fat' }
export const MACRO_UNIT: Record<MacroKey, string> = { calories: 'kcal', protein: 'g', carbs: 'g', fat: 'g' }

export const zero = (): Macros => ({ calories: 0, protein: 0, carbs: 0, fat: 0 })

export function entryMacros(e: Pick<LogEntry, MacroKey | 'servings'>): Macros {
  return {
    calories: e.calories * e.servings,
    protein: e.protein * e.servings,
    carbs: e.carbs * e.servings,
    fat: e.fat * e.servings,
  }
}

export function sumEntries(entries: Pick<LogEntry, MacroKey | 'servings'>[]): Macros {
  return entries.reduce((acc, e) => {
    const m = entryMacros(e)
    return { calories: acc.calories + m.calories, protein: acc.protein + m.protein, carbs: acc.carbs + m.carbs, fat: acc.fat + m.fat }
  }, zero())
}

export type GoalStatus = 'under' | 'hit' | 'over'

/**
 * Within ±tolerance of the goal counts as hit.
 * Protein is a minimum: anything at or above (goal - tolerance) is a hit.
 */
export function goalStatus(key: MacroKey, value: number, goal: number, tolerancePct: number): GoalStatus {
  if (goal <= 0) return 'hit'
  const tol = (goal * tolerancePct) / 100
  if (value < goal - tol) return 'under'
  if (key !== 'protein' && value > goal + tol) return 'over'
  return 'hit'
}

export function averages(days: DailyTotal[]): Macros & { days: number } {
  const logged = days.filter((d) => d.entry_count > 0)
  if (logged.length === 0) return { ...zero(), days: 0 }
  const s = logged.reduce((a, d) => ({
    calories: a.calories + Number(d.calories), protein: a.protein + Number(d.protein),
    carbs: a.carbs + Number(d.carbs), fat: a.fat + Number(d.fat),
  }), zero())
  const n = logged.length
  return { calories: s.calories / n, protein: s.protein / n, carbs: s.carbs / n, fat: s.fat / n, days: n }
}

export const fmt = (n: number, key?: MacroKey) =>
  key === 'calories' || key === undefined ? Math.round(n).toLocaleString() : (Math.round(n * 10) / 10).toString()

/** Protein, carbs and fat all on target. Calories don't count. */
export const isPerfectDay = (totals: Record<'protein' | 'carbs' | 'fat', number>, goal: Record<'protein' | 'carbs' | 'fat', number>, tolerancePct: number) =>
  (['protein', 'carbs', 'fat'] as const).every((k) => goal[k] > 0 && goalStatus(k, Number(totals[k]), goal[k], tolerancePct) === 'hit')
