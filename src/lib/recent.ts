/** Rows are newest first. "Usual" is the serving count you pick most; ties go to the latest one. */
export function summarizeRecent(rows: { food_id: string | null; servings: number | string }[]) {
  const counts: Record<string, number> = {}
  const order: string[] = []
  const tally: Record<string, Map<number, number>> = {}
  for (const r of rows) {
    if (!r.food_id) continue
    if (!counts[r.food_id]) { order.push(r.food_id); counts[r.food_id] = 0; tally[r.food_id] = new Map() }
    counts[r.food_id]++
    const s = Number(r.servings)
    if (s > 0) tally[r.food_id].set(s, (tally[r.food_id].get(s) ?? 0) + 1)
  }
  const usual: Record<string, number> = {}
  for (const id of order) {
    let best = 1, n = 0
    for (const [s, c] of tally[id]) if (c > n) { best = s; n = c } // Map keeps newest-first order
    usual[id] = best
  }
  return { counts, order, usual }
}
