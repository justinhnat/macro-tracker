import { describe, expect, it } from 'vitest'
import { isCalm, makeWater, part, step } from './liquid'

const total = (h: number[]) => h.reduce((a, b) => a + b, 0)

describe('liquid', () => {
  it('splits under the finger without losing any liquid', () => {
    const w = makeWater(100, 60, 20)
    for (let i = 0; i < 60; i++) { part(w, 30, 9, 0); step(w) }
    part(w, 30, 9, 0)
    expect(Math.max(...w.h.slice(22, 39))).toBeLessThan(2)
    expect(total(w.h)).toBeCloseTo(1200, 6)
  })

  it('flows back and settles after letting go', () => {
    const w = makeWater(100, 60, 20)
    for (let i = 0; i < 60; i++) { part(w, 30, 9, 1); step(w) }
    let steps = 0
    while (!isCalm(w) && steps < 3000) { step(w); steps++ }
    expect(isCalm(w)).toBe(true)
    expect(Math.min(...w.h)).toBeGreaterThanOrEqual(0)
  })
})
