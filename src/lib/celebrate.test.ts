// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { markSeen, proteinNewlyReached, seenOn } from './celebrate'

describe('protein celebration', () => {
  it('plays once protein is in range', () => {
    expect(proteinNewlyReached(100, 180, 5, [])).toBe(false)
    expect(proteinNewlyReached(171, 180, 5, [])).toBe(true)
  })
  it('does not repeat the same day, but does the next', () => {
    markSeen('2026-12-24', ['protein'])
    expect(proteinNewlyReached(182, 180, 5, seenOn('2026-12-24'))).toBe(false)
    expect(proteinNewlyReached(182, 180, 5, seenOn('2026-12-25'))).toBe(true)
  })
})
