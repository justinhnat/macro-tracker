// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { markSeen, newlyReached, seenOn } from './celebrate'

const goal = { calories: 2400, protein: 180, carbs: 240, fat: 75 }
const all = { calories: 2400, protein: 182, carbs: 240, fat: 75 }

describe('goal celebrations', () => {
  it('celebrates protein once it is in range', () => {
    expect(newlyReached({ ...all, calories: 900, protein: 100 }, goal, 5, [])).toEqual([])
    expect(newlyReached({ ...all, calories: 900, protein: 171 }, goal, 5, [])).toEqual(['protein'])
  })
  it('needs every goal in range for the big one, so going over does not count', () => {
    expect(newlyReached(all, goal, 5, [])).toEqual(['protein', 'all'])
    expect(newlyReached({ ...all, fat: 120 }, goal, 5, [])).toEqual(['protein'])
  })
  it('does not repeat the same day, but does the next', () => {
    markSeen('2026-12-24', ['protein'])
    markSeen('2026-12-24', ['all'])
    expect(newlyReached(all, goal, 5, seenOn('2026-12-24'))).toEqual([])
    expect(newlyReached(all, goal, 5, seenOn('2026-12-25'))).toEqual(['protein', 'all'])
  })
})
