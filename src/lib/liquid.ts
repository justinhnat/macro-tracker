/**
 * A tiny 1D water simulation for the liquid bars. The bar is cut into columns, `h` is how thick
 * the liquid is in each, and `flow` is what is moving from a column to the next one.
 */
export type Water = { h: number[]; flow: number[]; rest: number[] }

export function makeWater(columns: number, filled: number, thickness: number): Water {
  const rest = Array.from({ length: columns }, (_, i) => thickness * Math.max(0, Math.min(1, filled - i)))
  return { h: [...rest], flow: new Array(columns - 1).fill(0), rest }
}

/** Empties the columns under the finger and shoves that liquid out to both sides. */
export function part(w: Water, center: number, radius: number, direction: number) {
  const n = w.h.length
  const from = Math.max(0, Math.ceil(center - radius)), to = Math.min(n - 1, Math.floor(center + radius))
  if (to < from) return
  let moved = 0
  for (let i = from; i <= to; i++) {
    const out = w.h[i]
    w.h[i] -= out
    moved += out
  }
  for (let i = Math.max(0, from - 1); i < Math.min(n - 1, to + 1); i++) w.flow[i] *= 0.4
  // More goes the way the finger is heading. A wall sends everything the other way.
  const left = from === 0 ? 0 : to === n - 1 ? 1 : 0.5 - 0.15 * Math.max(-1, Math.min(1, direction))
  pile(w, from - 1, -1, moved * left)
  pile(w, to + 1, 1, moved * (1 - left))
}

function pile(w: Water, start: number, step: number, amount: number) {
  if (amount <= 0) return
  const spots: number[] = []
  for (let i = start; spots.length < 11 && i >= 0 && i < w.h.length; i += step) spots.push(i)
  const total = spots.reduce((sum, _, k) => sum + spots.length - k, 0)
  spots.forEach((i, k) => { w.h[i] += (amount * (spots.length - k)) / total })
}

/** One small time step: waves travel, bounce off the ends and slowly die down. */
export function step(w: Water, held = false) {
  const { h, flow, rest } = w
  // All the flows first, then all the columns: doing both at once makes the waves blow up.
  for (let i = 0; i < flow.length; i++) {
    // Liquid thrown past the end of the bar is pulled back, so it stays in one body.
    const pull = rest[i + 1] === 0 ? (held ? 0.008 : 0.022) * h[i + 1] : 0
    const f = (flow[i] + 0.3 * (h[i] - rest[i] - (h[i + 1] - rest[i + 1])) - pull) * 0.991
    // A column can't give away more than it holds.
    flow[i] = f > 0 ? Math.min(f, h[i] * 0.5) : Math.max(f, -h[i + 1] * 0.5)
  }
  for (let i = 0; i < flow.length; i++) {
    h[i] -= flow[i]
    h[i + 1] += flow[i]
  }
}

export function isCalm(w: Water) {
  return w.h.every((v, i) => Math.abs(v - w.rest[i]) < 0.6) && w.flow.every((f) => Math.abs(f) < 0.12)
}
