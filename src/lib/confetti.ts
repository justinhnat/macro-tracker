import { reducedMotion } from './ui-hooks'

const COLORS = ['#34d399', '#10b981', '#6ee7b7', '#fbbf24', '#f5c451', '#fde68a']

/** A short confetti burst on its own canvas, which removes itself. Never blocks taps. */
export function confetti(big: boolean, from?: DOMRect) {
  if (reducedMotion()) return
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext?.('2d')
  if (!ctx) return
  const w = window.innerWidth, h = window.innerHeight, dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = w * dpr
  canvas.height = h * dpr
  canvas.setAttribute('aria-hidden', 'true')
  canvas.dataset.confetti = big ? 'big' : 'small'
  canvas.style.cssText = `position:fixed;inset:0;width:${w}px;height:${h}px;pointer-events:none;z-index:60`
  document.body.appendChild(canvas)
  ctx.scale(dpr, dpr)

  const origins = big
    ? [{ x: w * 0.1, y: h * 0.7, aim: -1.15 }, { x: w * 0.9, y: h * 0.7, aim: -2 }, { x: w / 2, y: h * 0.45, aim: -Math.PI / 2 }]
    : [{ x: from ? from.left + from.width / 2 : w / 2, y: from ? from.top : h * 0.3, aim: -Math.PI / 2 }]
  const bits = Array.from({ length: big ? 170 : 60 }, (_, i) => {
    const o = origins[i % origins.length]
    const angle = o.aim + (Math.random() - 0.5) * (big ? 1.1 : 2.2)
    const speed = (big ? 420 : 220) + Math.random() * (big ? 520 : 240)
    return { x: o.x, y: o.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, size: 4 + Math.random() * 5, spin: Math.random() * 6, turn: 4 + Math.random() * 8, color: COLORS[i % COLORS.length] }
  })

  const life = big ? 2.6 : 1.4
  let last = performance.now(), age = 0
  const frame = (now: number) => {
    const dt = Math.min(0.033, (now - last) / 1000)
    last = now
    age += dt
    ctx.clearRect(0, 0, w, h)
    ctx.globalAlpha = Math.max(0, Math.min(1, (life - age) / 0.5))
    const drag = Math.exp(-1.8 * dt)
    for (const b of bits) {
      b.vx *= drag
      b.vy = b.vy * drag + 520 * dt
      b.x += b.vx * dt
      b.y += b.vy * dt
      b.spin += b.turn * dt
      ctx.save()
      ctx.translate(b.x, b.y)
      ctx.rotate(b.spin)
      ctx.fillStyle = b.color
      ctx.fillRect(-b.size / 2, -b.size / 4, b.size, (b.size / 2) * (0.35 + Math.abs(Math.cos(b.spin * 1.7))))
      ctx.restore()
    }
    if (age < life) requestAnimationFrame(frame)
    else canvas.remove()
  }
  requestAnimationFrame(frame)
}
