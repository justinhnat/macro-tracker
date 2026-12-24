import { describe, expect, it } from 'vitest'
import { suggestionScores, type Context, type HistoryRow } from './suggest'

const ctx: Context = { meal: 'breakfast', dayType: 'lifting', today: '2026-12-24', hour: 8, dayTypes: {}, defaultDayType: 'rest' }
const row = (food_id: string, log_date: string, meal: HistoryRow['meal'] = 'breakfast', hour = 8): HistoryRow => {
  const [y, m, d] = log_date.split('-').map(Number)
  return { food_id, log_date, meal, created_at: new Date(y, m - 1, d, hour).toISOString() }
}

describe('suggestions', () => {
  it('ranks the meal you are logging above another meal', () => {
    const s = suggestionScores([row('oats', '2026-12-23'), row('steak', '2026-12-23', 'dinner', 19)], ctx)
    expect(s.oats).toBeGreaterThan(s.steak)
  })
  it('favors recent over old, and frequent over one-off', () => {
    const s = suggestionScores([row('new', '2026-12-23'), row('old', '2026-10-01'), row('often', '2026-12-23'), row('often', '2026-12-22')], ctx)
    expect(s.new).toBeGreaterThan(s.old)
    expect(s.often).toBeGreaterThan(s.new)
  })
  it('matches lifting days to lifting days', () => {
    const s = suggestionScores([row('a', '2026-12-22'), row('b', '2026-12-21')], { ...ctx, dayTypes: { '2026-12-21': 'lifting' } })
    expect(s.b).toBeGreaterThan(s.a)
  })
})
