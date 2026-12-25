import { useEffect, useRef } from 'react'

const PAD = 10 // room above and below the bar for waves

/**
 * Easter egg: press the filled part of a bar and drag, and it sloshes like liquid towards your
 * finger, then springs back. Drawing only: it never touches your numbers.
 */
export function LiquidFill({ value, goal, className }: { value: number; goal: number; className: string }) {
  const hit = useRef<HTMLDivElement>(null)
  const liquid = useRef<HTMLDivElement>(null)
  const sim = useRef({ x: 0, v: 0, energy: 0, finger: null as null | { x: number; y: number }, frame: 0, crossed: false })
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
    if (liquid.current) liquid.current.style.display = 'none'
    hit.current?.parentElement?.removeAttribute('data-sloshing')
  }

  function draw(time: number) {
    const s = sim.current, el = liquid.current!
    const { box } = geometry()
    const W = box.width, H = box.height, rest = W * actual.current.value
    const target = s.finger ? Math.max(H, Math.min(W, s.finger.x)) : rest
    // A damped spring: loose enough to overshoot and settle.
    s.v = (s.v + (target - s.x) * (s.finger ? 0.16 : 0.07)) * (s.finger ? 0.72 : 0.8)
    s.x += s.v
    s.energy = Math.min(1, Math.max(s.energy * 0.95, Math.abs(s.v) / 14, s.finger ? 0.25 : 0))

    const L = Math.max(H, s.x), r = H / 2
    const stretch = Math.max(0, L - rest)
    const thin = Math.min(0.35, stretch / W) // stretched liquid gets thinner
    const fy = s.finger ? Math.max(-4, Math.min(H + 4, s.finger.y)) : r
    const wave = (x: number, phase: number) => Math.sin(x / 13 - time / 85 + phase) * 4 * s.energy * (0.3 + 0.7 * (x / L))
    const points: string[] = []
    const add = (x: number, y: number) => points.push(`${x.toFixed(1)}px ${(y + PAD).toFixed(1)}px`)
    for (let i = 0; i <= 24; i++) { const x = r + (i / 24) * Math.max(0, L - 2 * r); add(x, wave(x, 0) + thin * r * Math.sin((Math.PI * i) / 24)) }
    // The rounded front edge, bulging towards the finger.
    for (let i = 0; i <= 14; i++) {
      const y = (i / 14) * H
      const pull = s.finger ? Math.exp(-((y - fy) ** 2) / (H * H * 0.18)) * 9 : 0
      add(L - r + Math.sqrt(Math.max(0, r * r - (y - r) ** 2)) + pull * Math.min(1, s.energy + 0.4) + Math.sin(time / 90 + i * 0.45) * 1.2 * s.energy, y + wave(L, 0) * (1 - i / 14) + wave(L, 2) * (i / 14))
    }
    for (let i = 24; i >= 0; i--) { const x = r + (i / 24) * Math.max(0, L - 2 * r); add(x, H + wave(x, 2) - thin * r * Math.sin((Math.PI * i) / 24)) }
    // Rounded left end, like the rest of the thermometer.
    for (let i = 1; i < 10; i++) { const y = H - (i / 10) * H; add(r - Math.sqrt(Math.max(0, r * r - (y - r) ** 2)), y) }
    el.style.clipPath = `polygon(${points.join(',')})`
    el.style.backgroundSize = `${L + 10}px 100%`

    if (!s.finger && Math.abs(s.v) < 0.15 && Math.abs(target - s.x) < 0.5 && s.energy < 0.06) return stop()
    s.frame = requestAnimationFrame(draw)
  }

  function point(e: React.PointerEvent) {
    const { box } = geometry()
    return { x: e.clientX - box.left, y: e.clientY - box.top }
  }

  function down(e: React.PointerEvent) {
    const s = sim.current
    const { rest, mark } = geometry()
    const el = liquid.current!
    if (!s.frame) { s.x = rest; s.v = 0 }
    s.finger = point(e)
    s.energy = 1
    s.crossed = s.finger.x >= mark
    el.style.display = 'block'
    hit.current!.parentElement!.setAttribute('data-sloshing', '')
    hit.current!.setPointerCapture(e.pointerId)
    navigator.vibrate?.(8)
    if (!s.frame) s.frame = requestAnimationFrame(draw)
  }

  function move(e: React.PointerEvent) {
    const s = sim.current
    if (!s.finger) return
    s.finger = point(e)
    const past = s.finger.x >= geometry().mark
    if (past !== s.crossed) { s.crossed = past; navigator.vibrate?.(12) }
  }

  // Letting go, or the page starting to scroll, lets the liquid spring back.
  function up() {
    const s = sim.current
    if (!s.finger) return
    s.finger = null
    s.energy = 1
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
