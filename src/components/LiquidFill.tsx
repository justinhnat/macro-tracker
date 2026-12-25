import { useEffect, useRef } from 'react'
import { isCalm, makeWater, part, step, type Water } from '../lib/liquid'

const PAD = 20 // room above and below the bar for waves
const COLUMN = 3 // px per column of water
const GAP = 23 // px cleared either side of the finger

/**
 * Easter egg: press the filled part of a bar and the liquid splits around your finger. Drag to
 * shove it about; let go and it crashes back together. Drawing only: it never touches your numbers.
 */
export function LiquidFill({ value, goal, className }: { value: number; goal: number; className: string }) {
  const hit = useRef<HTMLDivElement>(null)
  const liquid = useRef<HTMLDivElement>(null)
  const sim = useRef({ water: null as Water | null, last: 0, released: 0, from: 0, finger: null as null | { x: number; y: number }, frame: 0, crossed: false })
  const actual = useRef({ value, goal })
  actual.current = { value, goal }

  const geometry = () => {
    const box = hit.current!.parentElement!.getBoundingClientRect()
    return { box, rest: box.width * value, mark: box.width * goal }
  }

  function stop() {
    const s = sim.current
    cancelAnimationFrame(s.frame)
    s.frame = 0
    s.finger = null
    s.water = null
    if (liquid.current) liquid.current.style.display = 'none'
    hit.current?.parentElement?.removeAttribute('data-sloshing')
  }

  function draw(time: number) {
    const s = sim.current, el = liquid.current!, w = s.water!
    const { box } = geometry()
    const H = box.height, r = H / 2
    // Fixed small steps, so it moves at the same speed on any screen.
    const steps = Math.max(1, Math.min(6, Math.round((time - (s.last || time - 16)) / 5.5)))
    s.last = time
    const heading = s.finger ? (s.finger.x - s.from) / 4 : 0
    if (s.finger) s.from = s.finger.x
    for (let k = 0; k < steps; k++) {
      if (s.finger) part(w, (s.finger.x - r) / COLUMN, GAP / COLUMN, heading)
      step(w, !!s.finger)
    }
    if (s.finger) part(w, (s.finger.x - r) / COLUMN, GAP / COLUMN, heading)

    // Very tall waves are squashed so they stay close to the bar.
    const tall = (h: number) => (h <= H ? h : H + 0.9 * H * Math.tanh((h - H) / (2.2 * H)))
    const n = w.h.length
    const smooth = (a: number[]) => a.map((v, i) => (a[Math.max(0, i - 1)] + 2 * v + a[Math.min(n - 1, i + 1)]) / 4)
    const shape = smooth(smooth(w.h)).map(tall)
    const thinnest = H * 0.3 // thinner than this counts as a real break
    const x = (i: number) => (r + i * COLUMN).toFixed(1)
    const mid = PAD + r
    let path = '', far = H
    // Each unbroken stretch of liquid is its own blob with rounded ends.
    for (let i = 0; i < n; i++) {
      if (shape[i] < thinnest) continue
      let j = i
      while (j + 1 < n && shape[j + 1] >= thinnest) j++
      // Cut off thin tails so every blob ends full and round.
      let a = i, b = j
      while (b > a && shape[b] < shape[b - 1] * 0.82) b--
      while (a < b && shape[a] < shape[a + 1] * 0.82) a++
      const top = (k: number) => `${x(k)} ${(mid - shape[k] / 2).toFixed(1)}`
      const bottom = (k: number) => `${x(k)} ${(mid + shape[k] / 2).toFixed(1)}`
      const cap = (k: number) => `${Math.min(r, shape[k] / 2).toFixed(1)} ${(shape[k] / 2).toFixed(1)} 0 0 1`
      path += `M${top(a)}`
      for (let k = a + 1; k <= b; k++) path += `L${top(k)}`
      path += `A${cap(b)} ${bottom(b)}`
      for (let k = b - 1; k >= a; k--) path += `L${bottom(k)}`
      path += `A${cap(a)} ${top(a)}Z`
      far = Math.max(far, Number(x(b)) + r)
      i = j
    }
    el.style.clipPath = `path('${path || 'M0 0Z'}')`
    el.style.backgroundSize = `${far + 10}px 100%`

    if (!s.finger && (isCalm(w) || time - s.released > 4500)) return stop()
    s.frame = requestAnimationFrame(draw)
  }

  function point(e: React.PointerEvent) {
    const { box } = geometry()
    return { x: e.clientX - box.left, y: e.clientY - box.top }
  }

  function down(e: React.PointerEvent) {
    const s = sim.current
    const { box, rest, mark } = geometry()
    const el = liquid.current!
    if (!s.water) {
      const columns = Math.max(2, Math.floor((box.width - box.height) / COLUMN) + 1)
      s.water = makeWater(columns, Math.max(1, (rest - box.height) / COLUMN + 1), box.height)
      s.last = 0
    }
    s.finger = point(e)
    s.from = s.finger.x
    s.crossed = s.finger.x >= mark
    el.style.display = 'block'
    hit.current!.parentElement!.setAttribute('data-sloshing', '')
    hit.current!.setPointerCapture(e.pointerId)
    navigator.vibrate?.(8)
    // Draw straight away, so the bar never shows a frame without its shape.
    if (!s.frame) draw(performance.now())
  }

  function move(e: React.PointerEvent) {
    const s = sim.current
    if (!s.finger) return
    s.finger = point(e)
    const past = s.finger.x >= geometry().mark
    if (past !== s.crossed) { s.crossed = past; navigator.vibrate?.(12) }
  }

  // Letting go, or the page starting to scroll, lets the liquid flow back together.
  function up() {
    const s = sim.current
    if (!s.finger) return
    s.finger = null
    s.released = performance.now()
    navigator.vibrate?.(6)
  }

  useEffect(() => stop, [])

  return (
    <>
      <div ref={liquid} aria-hidden data-testid="liquid" className={`pointer-events-none absolute inset-x-0 hidden bg-no-repeat ${className}`} style={{ top: -PAD, bottom: -PAD }} />
      <div ref={hit} aria-hidden data-no-swipe onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up}
        onContextMenu={(e) => e.preventDefault()}
        className="absolute -inset-y-3 left-0 z-10 touch-pan-y select-none [-webkit-touch-callout:none]"
        style={{ width: value > 0 ? `calc(${value * 100}% + 12px)` : 0 }} />
    </>
  )
}
