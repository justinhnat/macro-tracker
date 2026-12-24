import { parseISO } from './dates'
import type { DayType, Meal } from './types'

export interface HistoryRow { food_id: string | null; meal: Meal; log_date: string; created_at: string }

export interface Context {
  meal: Meal
  dayType: DayType
  today: string
  hour: number // 0-24, fractions allowed
  dayTypes: Record<string, DayType>
  defaultDayType: DayType
}

/**
 * How likely you are to log each food right now, learned from your own history.
 * Every past log counts for less as it ages (half as much after two weeks), and
 * for more when it was the same meal, a similar time of day and the same kind of day.
 */
export function suggestionScores(rows: HistoryRow[], ctx: Context): Record<string, number> {
  const scores: Record<string, number> = {}
  const now = parseISO(ctx.today).getTime()
  for (const r of rows) {
    if (!r.food_id) continue
    const age = Math.max(0, Math.round((now - parseISO(r.log_date).getTime()) / 86_400_000))
    const recency = 0.5 ** (age / 14)
    let match = 1
    if (r.meal === ctx.meal) match += 2
    if ((ctx.dayTypes[r.log_date] ?? ctx.defaultDayType) === ctx.dayType) match += 0.6
    // The clock only means something if the food was logged on the day it was eaten.
    const logged = new Date(r.created_at)
    if (r.created_at && sameDay(logged, parseISO(r.log_date))) {
      const gap = Math.abs(logged.getHours() + logged.getMinutes() / 60 - ctx.hour)
      match += Math.max(0, 1 - Math.min(gap, 24 - gap) / 3)
    }
    scores[r.food_id] = (scores[r.food_id] ?? 0) + recency * match
  }
  return scores
}

const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
