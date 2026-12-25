import { fmt, goalStatus, MACRO_LABEL, type MacroKey } from './macros'

export interface CardData {
  date: string // already formatted
  values: Record<'protein' | 'carbs' | 'fat', number>
  goals: Record<'protein' | 'carbs' | 'fat', number>
  tolerancePct: number
  streak: number
  rainbow: boolean
}

const W = 1080, H = 1350
const RAINBOW = ['#f87171', '#fb923c', '#facc15', '#4ade80', '#38bdf8', '#a78bfa']

/** A picture of the day's numbers in your current theme. No foods, photos or email. */
export function drawCard(data: CardData): HTMLCanvasElement {
  const css = getComputedStyle(document.documentElement)
  const color = (name: string, fallback: string) => css.getPropertyValue(`--color-${name}`).trim() || fallback
  const text = color('white', '#ffffff'), dim = color('slate-400', '#cbd5e1')
  const font = getComputedStyle(document.body).fontFamily
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const c = canvas.getContext('2d')!
  const write = (s: string, x: number, y: number, size: number, fill: string, weight = 600, align: CanvasTextAlign = 'left') => {
    c.font = `${weight} ${size}px ${font}`
    c.fillStyle = fill
    c.textAlign = align
    c.fillText(s, x, y)
    return c.measureText(s).width
  }
  const pill = (x: number, y: number, w: number, h: number, fill: string | CanvasGradient) => {
    c.fillStyle = fill
    c.beginPath()
    c.roundRect(x, y, Math.max(w, h), h, h / 2)
    c.fill()
  }

  c.fillStyle = color('ink', '#0f172a')
  c.fillRect(0, 0, W, H)
  write('My macros', 80, 150, 76, text, 800)
  write(data.date, 80, 215, 40, dim, 500)

  c.fillStyle = color('surface', '#131c31')
  c.beginPath()
  c.roundRect(50, 280, W - 100, 860, 48)
  c.fill()

  ;(['protein', 'carbs', 'fat'] as const).forEach((k: MacroKey & ('protein' | 'carbs' | 'fat'), i) => {
    const y = 370 + i * 265
    const value = data.values[k], goal = data.goals[k]
    const status = goalStatus(k, value, goal, data.tolerancePct)
    write(MACRO_LABEL[k], 100, y, 40, color(k, text), 700)
    const big = write(fmt(value, k), 100, y + 90, 92, text, 800)
    write(`/ ${fmt(goal, k)} g`, 100 + big + 18, y + 90, 40, dim, 500)
    if (status !== 'under') write(status, W - 100, y + 90, 42, color(status === 'hit' ? 'hit' : 'over', text), 700, 'right')

    const x = 100, width = W - 200, max = Math.max(goal * 1.3, value, 1)
    pill(x, y + 125, width, 44, color('slate-800', '#1e293b'))
    if (value > 0) {
      let fill: string | CanvasGradient = color(status === 'under' ? k : status, '#34d399')
      if (data.rainbow) {
        fill = c.createLinearGradient(x, 0, x + (width * value) / max, 0)
        RAINBOW.forEach((stop, n) => (fill as CanvasGradient).addColorStop(n / (RAINBOW.length - 1), stop))
      }
      pill(x, y + 125, Math.min(width, (width * value) / max), 44, fill)
    }
    c.fillStyle = text
    c.fillRect(x + (width * goal) / max - 3, y + 113, 6, 68)
  })

  if (data.streak > 0) write(`🔥 ${data.streak}-day streak`, W / 2, 1245, 52, text, 700, 'center')
  if (data.rainbow) write('Perfect day', W / 2, 1310, 36, dim, 600, 'center')
  return canvas
}

/** Opens the phone's share sheet with the card, or downloads it where sharing isn't supported. */
export async function shareCard(data: CardData) {
  // Built without any waiting, so iPhone still counts it as part of your tap.
  const url = drawCard(data).toDataURL('image/png')
  const bytes = Uint8Array.from(atob(url.split(',')[1]), (ch) => ch.charCodeAt(0))
  const file = new File([bytes], 'my-macros.png', { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
    } catch (e) {
      if ((e as Error).name !== 'AbortError') throw e // closing the sheet isn't an error
    }
    return
  }
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
}
