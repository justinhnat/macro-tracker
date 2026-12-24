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
