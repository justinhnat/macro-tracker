import { describe, expect, it } from 'vitest'
import { summarizeRecent } from './recent'
import { averages, goalStatus, sumEntries } from './macros'
import { addDays, endOfMonth, startOfWeek } from './dates'

describe('macros', () => {
  it('sums servings', () => {
    const t = sumEntries([
      { calories: 100, protein: 10, carbs: 5, fat: 2, servings: 2 },
      { calories: 50, protein: 1, carbs: 10, fat: 0, servings: 0.5 },
    ])
    expect(t).toEqual({ calories: 225, protein: 20.5, carbs: 15, fat: 4 })
  })
  it('classifies under/hit/over with tolerance', () => {
    expect(goalStatus('calories', 2000, 2500, 5)).toBe('under')
    expect(goalStatus('calories', 2400, 2500, 5)).toBe('hit')
    expect(goalStatus('calories', 2700, 2500, 5)).toBe('over')
    expect(goalStatus('protein', 260, 180, 5)).toBe('hit') // protein is a minimum
  })
  it('averages only logged days', () => {
    const a = averages([
      { log_date: '2026-12-01', calories: 2000, protein: 150, carbs: 200, fat: 60, entry_count: 3 },
      { log_date: '2026-12-02', calories: 0, protein: 0, carbs: 0, fat: 0, entry_count: 0 },
      { log_date: '2026-12-03', calories: 3000, protein: 170, carbs: 300, fat: 80, entry_count: 4 },
    ])
    expect(a.days).toBe(2)
    expect(a.calories).toBe(2500)
  })
})

describe('dates', () => {
  it('handles month and week edges', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29')
    expect(startOfWeek('2026-12-23')).toBe('2026-12-21')
    expect(endOfMonth('2026-02-10')).toBe('2026-02-28')
  })
})

describe('usual servings', () => {
  it('picks the most common amount, latest on a tie', () => {
    const r = summarizeRecent([{ food_id: 'a', servings: 2 }, { food_id: 'a', servings: '1.50' }, { food_id: 'a', servings: 1.5 }, { food_id: 'b', servings: 2 }, { food_id: 'b', servings: 1 }])
    expect(r.usual).toEqual({ a: 1.5, b: 2 })
    expect(r.order).toEqual(['a', 'b'])
    expect(r.counts).toEqual({ a: 3, b: 2 })
  })
})
