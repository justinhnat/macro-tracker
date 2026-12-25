import { useEffect, useRef, useState } from 'react'

export const reducedMotion = () =>
  typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

/** Short vibration where the browser supports it (Android). iPhone Safari does not. */
export const haptic = (ms = 10) => { navigator.vibrate?.(ms) }

/** Counts from the previous value to the new one. */
export function useTween(target: number, ms = 220) {
  const [value, setValue] = useState(target)
  const from = useRef(target)
  useEffect(() => {
    if (from.current === target) return
    if (reducedMotion()) { from.current = target; setValue(target); return }
    const start = from.current
    let raf = 0, t0 = 0
    const step = (t: number) => {
      t0 ||= t
      const p = Math.min(1, (t - t0) / ms)
      const v = p === 1 ? target : start + (target - start) * (1 - (1 - p) ** 3)
      from.current = v
      setValue(v)
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return value
}

/** Sideways swipe: -1 for swiping right (previous page), 1 for swiping left (next page). */
export function useSwipe(onSwipe: (step: 1 | -1) => void) {
  const start = useRef<{ x: number; y: number; at: number } | null>(null)
  return {
    onTouchStart: (e: React.TouchEvent) => {
      const t = e.touches[0]
      // Leave panels, sliders, sideways-scrolling rows and the screen edges alone.
      const busy = (e.target as Element).closest('[role=dialog], input[type=range], .no-scrollbar, [data-no-swipe]')
      start.current = e.touches.length === 1 && !busy && t.clientX > 20 && t.clientX < window.innerWidth - 20
        ? { x: t.clientX, y: t.clientY, at: e.timeStamp } : null
    },
    onTouchEnd: (e: React.TouchEvent) => {
      const s = start.current
      start.current = null
      if (!s) return
      const dx = e.changedTouches[0].clientX - s.x
      const dy = e.changedTouches[0].clientY - s.y
      // A clear, quick, mostly-flat movement, so scrolling up and down never flips pages.
      if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy) && e.timeStamp - s.at < 600) onSwipe(dx < 0 ? 1 : -1)
    },
    onTouchCancel: () => { start.current = null },
  }
}
