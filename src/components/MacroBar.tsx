import { fmt, goalStatus, MACRO_LABEL, MACRO_UNIT, type MacroKey } from '../lib/macros'

const COLORS = {
  under: 'bg-sky-400',
  hit: 'bg-emerald-400',
  over: 'bg-rose-400',
} as const

/**
 * Horizontal "thermometer": the scale runs to 130% of the goal, the white tick
 * is the goal, the shaded band is the tolerance zone that counts as a hit.
 */
export function MacroBar({ k, value, goal, tolerancePct, compact = false }: { k: MacroKey; value: number; goal: number; tolerancePct: number; compact?: boolean }) {
  const status = goalStatus(k, value, goal, tolerancePct)
  const max = Math.max(goal * 1.3, value, 1)
  const pct = (v: number) => `${Math.min(100, (v / max) * 100)}%`
  const tol = (goal * tolerancePct) / 100
  const bandStart = goal - tol
  const bandEnd = k === 'protein' ? max : goal + tol
  const diff = value - goal
  const unit = MACRO_UNIT[k]
  const note =
    status === 'over' ? `${fmt(diff, k)} ${unit} over`
    : status === 'hit' ? (diff > 0 ? `hit · +${fmt(diff, k)}` : 'hit')
    : `${fmt(-diff, k)} ${unit} left`

  return (
    <div className={compact ? 'space-y-1' : 'space-y-1.5'}>
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-medium text-slate-200">{MACRO_LABEL[k]}</span>
        <span className="tabular-nums text-slate-300">
          <span className="font-semibold text-slate-100">{fmt(value, k)}</span> / {fmt(goal, k)} {unit}
          <span className={`ml-2 text-xs ${status === 'over' ? 'text-rose-300' : status === 'hit' ? 'text-emerald-300' : 'text-slate-400'}`}>{note}</span>
        </span>
      </div>
      <div className={`relative w-full overflow-hidden rounded-full bg-slate-800 ${compact ? 'h-2.5' : 'h-4'}`} role="meter" aria-valuenow={value} aria-valuemax={goal} aria-label={MACRO_LABEL[k]}>
        <div className="absolute inset-y-0 bg-emerald-400/15" style={{ left: pct(bandStart), width: `calc(${pct(bandEnd)} - ${pct(bandStart)})` }} />
        <div className={`absolute inset-y-0 left-0 rounded-full transition-all duration-500 ${COLORS[status]}`} style={{ width: pct(value) }} />
        <div className="absolute inset-y-0 w-0.5 bg-white/90" style={{ left: pct(goal) }} />
      </div>
    </div>
  )
}
