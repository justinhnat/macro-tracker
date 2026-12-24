import { describe, expect, it } from 'vitest'
import { THEMES, themeVars } from './theme'

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05)

describe('themes stay readable', () => {
  it.each(THEMES)('$label', (t) => {
    const v = themeVars(t)
    for (const bg of [t.ink, t.surface, t.raised]) {
      expect(contrast(v['--color-white'], bg)).toBeGreaterThan(7)
      expect(contrast(v['--color-slate-400'], bg)).toBeGreaterThan(4.5)
      expect(contrast(t.accent, bg)).toBeGreaterThan(4)
    }
    expect(contrast(v['--color-slate-950'], t.accent)).toBeGreaterThan(4.5) // button labels
    for (const bar of t.bars) expect(contrast(bar, t.surface)).toBeGreaterThan(3)
  })
})
