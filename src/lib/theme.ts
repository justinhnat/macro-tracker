// Every color theme lives here. The same variables style the app and the previews in Settings.

interface Theme {
  id: string
  label: string
  light: boolean
  accent: string
  accentHi?: string // lighter end of the button gradient
  ink: string      // page background
  surface: string  // cards and nav
  cardTop: string  // top of the card gradient
  raised: string   // inputs and secondary buttons
  over?: string    // color of a bar past its goal
  track?: string   // empty part of the bars
  bars: [calories: string, protein: string, carbs: string, fat: string]
}

const dark = (id: string, label: string, accent: string, ink: string, surface: string, cardTop: string, raised: string, bars: Theme['bars'] = ['#60a5fa', '#a78bfa', '#fbbf24', '#22d3ee']): Theme =>
  ({ id, label, light: false, accent, ink, surface, cardTop, raised, bars })
const light = (id: string, label: string, accent: string, ink: string, raised: string, bars: Theme['bars'] = ['#2563eb', '#7c3aed', '#b45309', '#0e7490']): Theme =>
  ({ id, label, light: true, accent, ink, surface: '#ffffff', cardTop: '#ffffff', raised, bars })

export const THEMES: Theme[] = [
  // The default: the app icon's navy, green, blue and pink.
  { ...dark('original', 'Original', '#34d399', '#0f172a', '#131c31', '#131c31', '#1e293b', ['#94a3b8', '#34d399', '#38bdf8', '#fb7185']), over: '#ef4444', track: '#1e293b' },
  dark('emerald', 'Emerald', '#34d399', '#070b12', '#101724', '#131b2a', '#19212f'),
  dark('ocean', 'Ocean', '#38bdf8', '#051019', '#0b1a28', '#0f2133', '#142739', ['#818cf8', '#38bdf8', '#fcd34d', '#2dd4bf']),
  dark('violet', 'Violet', '#a78bfa', '#0c0915', '#171226', '#1c1630', '#231c37', ['#818cf8', '#c084fc', '#f9a8d4', '#67e8f9']),
  dark('sunset', 'Sunset', '#fb923c', '#120b08', '#1e1410', '#251914', '#2d1f18', ['#fda4af', '#fb923c', '#fde047', '#c084fc']),
  dark('pink', 'Pink', '#f472b6', '#120910', '#1f111b', '#271522', '#2f1b29', ['#93c5fd', '#f472b6', '#fcd34d', '#c4b5fd']),
  dark('forest', 'Forest', '#a3e635', '#080d07', '#121b10', '#172214', '#1f2c1b', ['#7dd3fc', '#bef264', '#fbbf24', '#5eead4']),
  dark('gold', 'Gold', '#facc15', '#0d0b05', '#19160c', '#201c0f', '#2a2514', ['#93c5fd', '#facc15', '#fb923c', '#a5f3fc']),
  dark('black', 'Black', '#e5e7eb', '#000000', '#0c0c0e', '#111114', '#1a1a1e'),
  { ...dark('midnight-emerald', 'Midnight Emerald', '#10b981', '#08101f', '#111a2b', '#142033', '#172234', ['#38bdf8', '#a5b4fc', '#fcd34d', '#5eead4']), accentHi: '#a7f3d0' },
  { ...dark('ocean-blue', 'Ocean Blue', '#0ea5e9', '#081527', '#10213a', '#132641', '#152b44', ['#818cf8', '#67e8f9', '#fcd34d', '#2dd4bf']), accentHi: '#67e8f9' },
  { ...dark('royal-purple', 'Royal Purple', '#8b5cf6', '#130f21', '#1c1530', '#1b152d', '#1e1730', ['#818cf8', '#c4b5fd', '#f9a8d4', '#67e8f9']), accentHi: '#c4b5fd' },
  { ...dark('crimson', 'Crimson', '#ef4444', '#141416', '#1e1e22', '#1d1d21', '#202023', ['#cbd5e1', '#f9a8d4', '#fdba74', '#d8b4fe']), accentHi: '#fca5a5' },
  { ...dark('charcoal-sunset', 'Charcoal Sunset', '#f97316', '#1c1411', '#261b16', '#2b1f19', '#30221b', ['#fda4af', '#fdba74', '#fde047', '#c084fc']), accentHi: '#fdba74' },
  { ...dark('sage-forest', 'Sage Forest', '#86a98e', '#111b16', '#18261e', '#1c2c23', '#213329', ['#a9bfd0', '#dbe7c9', '#e9c46a', '#8ecfc1']), accentHi: '#cbd2c6' },
  { ...dark('amoled', 'AMOLED', '#a3a3a3', '#000000', '#0d0d0d', '#121212', '#1a1a1a', ['#808080', '#f5f5f5', '#a3a3a3', '#d4d4d4']), accentHi: '#f5f5f5' },
  { ...light('arctic', 'Arctic', '#2563eb', '#f8fafc', '#e2e8f0', ['#1d4ed8', '#7c3aed', '#b45309', '#0e7490']), accentHi: '#2563eb' },
  light('snow', 'Snow', '#047857', '#f4f6f8', '#eceff3'),
  light('sky', 'Sky', '#0369a1', '#eef7fd', '#e0f0fb', ['#4f46e5', '#0369a1', '#b45309', '#0f766e']),
  light('mint', 'Mint', '#0f766e', '#ecfaf5', '#dcf3ea'),
  light('lavender', 'Lavender', '#6d28d9', '#f5f2fd', '#ebe5fb', ['#4f46e5', '#9333ea', '#be185d', '#0e7490']),
  light('blush', 'Blush', '#be185d', '#fdf1f6', '#fbe4ee', ['#2563eb', '#db2777', '#b45309', '#7c3aed']),
  light('peach', 'Peach', '#c2410c', '#fff4ec', '#ffe8d9', ['#be185d', '#c2410c', '#a16207', '#7e22ce']),
  light('sand', 'Sand', '#92400e', '#f7f2e9', '#efe7d8', ['#1d4ed8', '#7c2d12', '#a16207', '#155e75']),
]

export type ThemeId = string
const KEY = 'macros-theme-choice'
const DEFAULT = 'original'

/** Blends two hex colors; `amount` is how much of `b`. */
function mix(a: string, b: string, amount: number) {
  const ch = (h: string, i: number) => parseInt(h.slice(i, i + 2), 16)
  return '#' + [1, 3, 5].map((i) => Math.round(ch(a, i) * (1 - amount) + ch(b, i) * amount).toString(16).padStart(2, '0')).join('')
}

export function themeVars(t: Theme): Record<string, string> {
  const [calories, protein, carbs, fat] = t.bars
  // Grays are tinted with the theme's accent. Text shades run the other way on light backgrounds.
  const grays = t.light
    ? { 100: '#09090b', 200: '#111113', 300: '#1b1b1f', 400: '#2c2c32', 500: '#38383f', 600: '#7a7a83' }
    : { 100: '#ffffff', 200: '#fafafa', 300: '#f0f0f2', 400: '#dadae0', 500: '#c6c6ce', 600: '#7c7c85' }
  const tinted = Object.fromEntries(Object.entries(grays).map(([n, gray]) => [n, mix(gray, t.accent, 0.03)]))
  const strong = t.light ? '#09090b' : '#ffffff'
  const text = {
    ...tinted,
    white: strong,
    800: t.track ?? mix(t.surface, t.light ? t.accent : mix('#ffffff', t.accent, 0.5), t.light ? 0.13 : 0.11), // empty part of the bars
    900: t.light ? mix('#ffffff', t.accent, 0.07) : mix(t.ink, t.accent, 0.08),
    950: t.light ? '#ffffff' : mix('#000000', t.ink, 0.6),
  } as Record<string, string>
  return {
    '--color-accent': t.accent,
    '--color-accent-hi': t.accentHi ?? (t.light ? t.accent : `color-mix(in srgb, ${t.accent}, white 20%)`),
    '--color-accent-lo': `color-mix(in srgb, ${t.accent}, ${t.light ? 'white 55%' : 'black 55%'})`,
    '--color-ink': t.ink, '--color-surface': t.surface, '--color-card-top': t.cardTop, '--color-raised': t.raised,
    '--color-line': mix(tinted[t.light ? 600 : 400], t.accent, 0.35) + (t.light ? '45' : '2b'),
    '--color-calories': calories, '--color-protein': protein, '--color-carbs': carbs, '--color-fat': fat,
    '--color-hit': t.light ? '#047857' : '#34d399',
    '--color-over': t.over ?? (t.light ? '#dc2626' : '#f87171'),
    '--color-rose-200': t.light ? '#9f1239' : '#fecdd3',
    '--color-rose-300': t.light ? '#be123c' : '#fda4af',
    '--color-white': text.white,
    ...Object.fromEntries(([100, 200, 300, 400, 500, 600, 800, 900, 950] as const).map((n) => [`--color-slate-${n}`, text[n]])),
    '--card-shadow': t.light ? '0 6px 20px -14px rgb(15 23 42 / 0.35)' : '0 8px 24px -16px rgb(0 0 0 / 0.8)',
    // Solid strip behind the clock, so nothing shows through it. iPhone draws the clock in white, so light themes use a dark one.
    '--status-bar': t.light ? `color-mix(in srgb, ${t.accent}, black 25%)` : t.ink,
  }
}

export function getTheme(): ThemeId {
  try {
    // Older versions saved "emerald" on every launch, so that value alone doesn't mean you picked it.
    const old = localStorage.getItem('macros-theme')
    const saved = localStorage.getItem(KEY) ?? (old === 'emerald' ? null : old)
    if (THEMES.some((t) => t.id === saved)) return saved as ThemeId
  } catch { /* storage unavailable */ }
  return DEFAULT
}

export function applyTheme(id: ThemeId) {
  const t = THEMES.find((x) => x.id === id) ?? THEMES[0]
  const root = document.documentElement
  for (const [k, v] of Object.entries(themeVars(t))) root.style.setProperty(k, v)
  root.style.colorScheme = t.light ? 'light' : 'dark'
  root.dataset.theme = t.id
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.ink)
}

/** Cross-fades to the new theme where the browser supports it. */
export function switchTheme(id: ThemeId, onApplied: () => void) {
  const run = () => { applyTheme(id); onApplied() }
  try { localStorage.setItem(KEY, id) } catch { /* storage unavailable */ }
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown }
  if (!doc.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) run()
  else doc.startViewTransition(run)
}
