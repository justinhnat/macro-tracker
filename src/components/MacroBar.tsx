import { Beef, Check, Droplet, Flame, RotateCcw, Wheat } from 'lucide-react'
import { fmt, goalStatus, MACRO_LABEL, MACRO_UNIT, type MacroKey } from '../lib/macros'
import { useTween } from '../lib/ui-hooks'
import { liquidOn } from '../lib/celebrate'
import { LiquidFill } from './LiquidFill'

export const MACRO_STYLE: Record<MacroKey, { fill: string; text: string; icon: typeof Flame }> = {
  calories: { fill: 'bg-calories', text: 'text-calories', icon: Flame },
  protein: { fill: 'bg-protein', text: 'text-protein', icon: Beef },
  carbs: { fill: 'bg-carbs', text: 'text-carbs', icon: Wheat },
  fat: { fill: 'bg-fat', text: 'text-fat', icon: Droplet },
}

/**
 * Horizontal "thermometer": the scale runs to 130% of the goal, the white tick
 * is the goal, the shaded band is the tolerance zone that counts as a hit.
 * Fill: the macro's own color while under, green once hit, red when over.
 */
export function MacroBar({ k, value, goal, tolerancePct, compact = false, large = false, glow = false, rainbow = false, onReplay }: { k: MacroKey; value: number; goal: number; tolerancePct: number; compact?: boolean; large?: boolean; glow?: boolean; rainbow?: boolean; onReplay?: () => void }) {
  const status = goalStatus(k, value, goal, tolerancePct)
  const max = Math.max(goal * 1.3, value, 1)
  const at = (v: number) => Math.min(100, (v / max) * 100)
  const pct = (v: number) => `${at(v)}%`
  const tol = (goal * tolerancePct) / 100
  const bandStart = goal - tol
  const bandEnd = k === 'protein' ? max : goal + tol
  const diff = value - goal
  const unit = MACRO_UNIT[k]
  const note =
    status === 'over' ? `${fmt(diff, k)} ${unit} over`
    : status === 'hit' ? (diff > 0 ? `hit, +${fmt(diff, k)}` : 'hit')
    : `${fmt(-diff, k)} ${unit} left`
  const shown = useTween(value)
  const { fill, text, icon: Icon } = MACRO_STYLE[k]
  const color = rainbow ? 'rainbow-fill' : status === 'over' ? 'bg-over' : status === 'hit' ? 'bg-hit' : fill
  const noteColor = status === 'over' ? 'text-over' : status === 'hit' ? 'text-hit' : 'text-slate-400'
  const track = (
    <div className={`relative w-full ${glow ? 'goal-glow ' : ''}${large ? 'h-5' : compact ? 'h-2.5' : 'h-3.5'}`} role="meter" aria-valuenow={Math.round(value * 10) / 10} aria-valuemin={0} aria-valuemax={goal} aria-valuetext={`${fmt(value, k)} of ${fmt(goal, k)} ${unit}, ${note}`} aria-label={MACRO_LABEL[k]}>
      <div className="absolute inset-0 overflow-hidden rounded-full bg-slate-800/80 shadow-inner">
        <div className={`absolute inset-y-0 opacity-25 ${fill}`} style={{ left: pct(bandStart), width: `calc(${pct(bandEnd)} - ${pct(bandStart)})` }} />
        {/* overflow zone, past the goal range */}
        {k !== 'protein' && <div className="hatch absolute inset-y-0 right-0" style={{ left: pct(goal + tol) }} />}
        <div className={`liquid-rest absolute inset-y-0 left-0 rounded-full transition-[width,background-color] duration-250 ease-out-soft ${color}`} style={{ width: pct(value) }}>
          <div className="h-1/2 rounded-full bg-gradient-to-b from-white/25 to-transparent" />
        </div>
      </div>
      {large && liquidOn() && <LiquidFill value={at(value) / 100} goal={at(goal) / 100} className={color} />}
      <div className="pointer-events-none absolute -inset-y-1 z-[1] w-0.5 -translate-x-1/2 rounded-full bg-white shadow-[0_0_0_1px_rgb(0_0_0/0.45)] transition-[left] duration-250" style={{ left: pct(goal) }} />
    </div>
  )

  if (large) return (
    <div className="space-y-2">
      <div className="flex items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-200"><Icon size={16} className={text} />{MACRO_LABEL[k]}</div>
          <div className="text-4xl font-bold leading-tight tracking-tight tabular-nums">{fmt(shown, k)}<span className="ml-1.5 text-base font-normal text-slate-400">/ {fmt(goal, k)} {unit}</span></div>
        </div>
        <div className="flex items-center gap-2 pb-1">
          {onReplay && status === 'hit' && (
            <button onClick={onReplay} aria-label="Replay celebration" title="Replay celebration" className="press flex h-7 w-7 items-center justify-center rounded-full border border-line bg-raised text-slate-300 relative after:absolute after:-inset-2"><RotateCcw size={13} /></button>
          )}
          <div className={`flex items-center gap-1 text-right text-base font-semibold tabular-nums ${noteColor}`}>{status === 'hit' && <Check size={16} />}{note}</div>
        </div>
      </div>
      {track}
    </div>
  )

  return (
    <div className={compact ? 'space-y-1' : 'space-y-2'}>
      <div className={`flex items-baseline justify-between gap-2 ${compact ? 'text-xs' : 'text-sm'}`}>
        <span className="flex items-center gap-1.5 self-center font-medium text-slate-200"><Icon size={compact ? 13 : 16} className={text} />{MACRO_LABEL[k]}</span>
        <span className="text-right tabular-nums text-slate-400">
          <span className={`font-bold text-white ${compact ? '' : 'text-lg'}`}>{fmt(shown, k)}</span> / {fmt(goal, k)} {unit}
          <span className={`ml-2 text-xs ${noteColor}`}>{note}</span>
        </span>
      </div>
      {track}
    </div>
  )
}

/** "P 30  C 0  F 5" with each macro in its own color. */
export function Macros({ protein, carbs, fat, big = false }: { protein: number; carbs: number; fat: number; big?: boolean }) {
  return (
    <span className={`inline-flex tabular-nums ${big ? 'gap-3 text-sm font-semibold text-white' : 'gap-2'}`}>
      <span><b className="text-protein">P</b> {fmt(protein, 'protein')}</span>
      <span><b className="text-carbs">C</b> {fmt(carbs, 'carbs')}</span>
      <span><b className="text-fat">F</b> {fmt(fat, 'fat')}</span>
    </span>
  )
}
