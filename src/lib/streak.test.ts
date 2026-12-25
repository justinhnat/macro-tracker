import { describe, expect, it } from 'vitest'
import { flameFor, streakLine, streakOf } from './streak'

const days = (...d: string[]) => new Set(d)

describe('logging streak', () => {
  it('counts days in a row across months', () => {
    expect(streakOf(days('2026-11-30', '2026-12-01', '2026-12-02'), '2026-12-02')).toEqual({ count: 3, loggedToday: true })
  })
  it('stays alive until today is over', () => {
    expect(streakOf(days('2026-12-23', '2026-12-24'), '2026-12-25')).toEqual({ count: 2, loggedToday: false })
  })
  it('resets after a missed day', () => {
    expect(streakOf(days('2026-12-22'), '2026-12-25').count).toBe(0)
  })
  it('changes the flame and message as it grows', () => {
    expect(flameFor(7).size).toBeGreaterThan(flameFor(6).size)
    expect(flameFor(100).color).not.toBe(flameFor(30).color)
    expect(streakLine(1)).toContain('started')
  })
})
