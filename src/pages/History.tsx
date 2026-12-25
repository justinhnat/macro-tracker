import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Share2, Pill, Pencil, CalendarCheck } from 'lucide-react'
import { MacroBar, Macros, MACRO_STYLE } from '../components/MacroBar'
import { Button, Segmented, Skeleton } from '../components/ui'
import { rainbowOn } from '../lib/celebrate'
import { shareCard } from '../lib/shareCard'
import { streakOf } from '../lib/streak'
import { StreakCard } from '../components/Streak'
import { useDayLogs, useEntries, useGoals, useLoggedDays, useProfile, useTotals } from '../lib/api'
import { addDays, endOfMonth, parseISO, startOfMonth, startOfWeek } from '../lib/dates'
import { averages, fmt, goalStatus, isPerfectDay, MACRO_KEYS, MACRO_LABEL, MACRO_UNIT, type MacroKey } from '../lib/macros'
import { MEALS, type DailyTotal, type DayType, type Goal } from '../lib/types'

const span = (a: string, b: string) => { const out: string[] = []; for (let d = a; d <= b; d = addDays(d, 1)) out.push(d); return out }
const long = (d: string) => parseISO(d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
const short = (d: string) => parseISO(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

export function History({ today, openDay }: { today: string; openDay: (d: string) => void }) {
  const [view, setView] = useState<'week' | 'month'>('week')
  const [anchor, setAnchor] = useState(today)
  const [metric, setMetric] = useState<MacroKey>('protein')
  const [selected, setSelected] = useState(today)

  const start = view === 'week' ? startOfWeek(anchor) : startOfMonth(anchor)
  const end = view === 'week' ? addDays(start, 6) : endOfMonth(anchor)
  // Load enough to cover the visible period plus the last-30-day window.
  const from = [startOfMonth(anchor), startOfWeek(anchor), addDays(today, -30), startOfWeek(today)].sort()[0]
  const to = [endOfMonth(anchor), end, today].sort().reverse()[0]
  const totals = useTotals(from, to)
  const dayLogs = useDayLogs(from, to)
  const goals = useGoals()
  const profile = useProfile()
  const tol = profile.data?.tolerance_pct ?? 5
  const defaultType: DayType = profile.data?.default_day_type ?? 'rest'

  const byDate = useMemo(() => new Map((totals.data ?? []).filter((t) => t.entry_count > 0).map((t) => [t.log_date, t])), [totals.data])
  const logByDate = useMemo(() => new Map((dayLogs.data ?? []).map((d) => [d.log_date, d])), [dayLogs.data])
  const range = (a: string, b: string): DailyTotal[] => (totals.data ?? []).filter((t) => t.log_date >= a && t.log_date <= b)
  const goalFor = (d: string): Goal | undefined => goals.data?.[logByDate.get(d)?.day_type ?? defaultType]

  const days = span(start, end)
  const elapsed = days.filter((d) => d <= today)
  const avg = averages(range(start, end > today ? today : end))
  const logged = elapsed.filter((d) => byDate.has(d)).length
  const creatine = elapsed.filter((d) => logByDate.get(d)?.creatine).length
  const top = Math.max(1, ...days.map((d) => Math.max(Number(byDate.get(d)?.[metric] ?? 0), (goalFor(d)?.[metric] ?? 0) * 1.1)))

  const step = (dir: -1 | 1) => {
    const next = view === 'week' ? addDays(start, 7 * dir) : startOfMonth(dir < 0 ? addDays(start, -1) : addDays(end, 1))
    setAnchor(next > today ? today : next)
    const last = view === 'week' ? addDays(next, 6) : endOfMonth(next)
    setSelected(last > today ? today : last)
  }
  const title = view === 'month' ? parseISO(start).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : `${short(start)} to ${short(end)}`
  const arrow = 'press flex h-12 w-12 shrink-0 items-center justify-center rounded-control border border-line bg-surface disabled:opacity-30'

  return (
    <div className="space-y-3">
      <header className="flex items-center gap-2">
        <button className={arrow} onClick={() => step(-1)} aria-label={`Previous ${view}`}><ChevronLeft /></button>
        <h1 className="flex-1 text-center text-xl font-bold">{title}</h1>
        <button className={arrow} disabled={end >= today} onClick={() => step(1)} aria-label={`Next ${view}`}><ChevronRight /></button>
      </header>
      <Segmented label="Period" value={view} onChange={(v) => { setView(v); setAnchor(selected) }} options={[{ id: 'week', label: 'Week' }, { id: 'month', label: 'Month' }]} />

      <section className="card space-y-4 p-4">
        <div>
          <div className="text-sm text-slate-400">Average {MACRO_LABEL[metric].toLowerCase()}, {avg.days} logged day{avg.days === 1 ? '' : 's'}</div>
          <div className="text-4xl font-bold tabular-nums">{avg.days ? fmt(avg[metric], metric) : '–'}<span className="ml-1.5 text-base font-normal text-slate-400">{MACRO_UNIT[metric]}</span></div>
          {avg.days > 0 && <div className="flex flex-wrap items-baseline gap-x-3 text-xs text-slate-500"><Macros big {...avg} /><span className="tabular-nums">{fmt(avg.calories)} kcal</span></div>}
        </div>
        <Segmented label="Chart nutrient" value={metric} onChange={setMetric} options={(['protein', 'carbs', 'fat', 'calories'] as const).map((k) => ({ id: k, label: MACRO_LABEL[k] }))} />
        {totals.isLoading ? <Skeleton rows={1} className="h-40" /> : (
          <div>
            <div className={`flex h-40 items-stretch ${view === 'week' ? 'gap-2' : 'gap-px sm:gap-1'}`}>
              {days.map((d) => {
                const t = byDate.get(d)
                const goal = goalFor(d)?.[metric]
                const v = Number(t?.[metric] ?? 0)
                const status = t && goal !== undefined ? goalStatus(metric, v, goal, tol) : 'under'
                const color = status === 'over' ? 'bg-over' : status === 'hit' ? 'bg-hit' : MACRO_STYLE[metric].fill
                return (
                  <button key={d} disabled={d > today} onClick={() => setSelected(d)} aria-label={`${long(d)}: ${t ? `${fmt(v, metric)} ${MACRO_UNIT[metric]}` : 'not logged'}`} aria-pressed={selected === d}
                    className={`relative min-w-0 flex-1 rounded-md ${selected === d ? 'bg-white/10' : ''}`}>
                    {t ? <span className={`absolute inset-x-0 bottom-0 rounded-t-md transition-[height] duration-250 ease-out-soft ${color}`} style={{ height: `${(v / top) * 100}%` }} />
                      : d <= today && <span className="hatch absolute inset-x-0 bottom-0 h-3 rounded-sm" />}
                    {goal !== undefined && d <= today && <span className="absolute inset-x-0 h-0.5 bg-white/80" style={{ bottom: `${(goal / top) * 100}%` }} />}
                  </button>
                )
              })}
            </div>
            <div className={`mt-1 flex text-center text-xs text-slate-500 ${view === 'week' ? 'gap-2' : 'gap-px sm:gap-1'}`}>
              {days.map((d, i) => <span key={d} className="min-w-0 flex-1 overflow-visible whitespace-nowrap">{view === 'week' ? 'MTWTFSS'[i] : i % 7 === 0 ? i + 1 : ''}</span>)}
            </div>
            <p className="mt-2 text-xs text-slate-500">Marked line: that day's target. Striped stub: not logged.</p>
          </div>
        )}
      </section>

      <StreakCard today={today} />

      <div className="grid grid-cols-2 gap-2">
        <Stat icon={<CalendarCheck size={18} className="text-accent" />} label="Days logged" n={logged} of={elapsed.length} />
        <Stat icon={<Pill size={18} className="text-protein" />} label="Creatine" n={creatine} of={elapsed.length} />
      </div>
      <div className="space-y-0.5 px-1 text-xs tabular-nums text-slate-400">
        {[7, 30].map((n) => { const a = averages(range(addDays(today, 1 - n), today)); return <p key={n}>Last {n} days: {a.days ? `${fmt(a.protein, 'protein')}g protein, ${fmt(a.carbs, 'carbs')}g carbs, ${fmt(a.fat, 'fat')}g fat` : 'no logs'}</p> })}
      </div>

      <Calendar month={startOfMonth(anchor)} today={today} selected={selected} onSelect={(d) => { setSelected(d); setAnchor(d) }}
        status={(d) => {
          const t = byDate.get(d), g = goalFor(d)
          return { logged: Boolean(t), allHit: Boolean(t && g && MACRO_KEYS.every((k) => goalStatus(k, Number(t[k]), g[k], tol) === 'hit')), creatine: Boolean(logByDate.get(d)?.creatine) }
        }} />

      <DayRecord date={selected} total={byDate.get(selected)} goal={goalFor(selected)} tol={tol} creatine={Boolean(logByDate.get(selected)?.creatine)} openDay={openDay} />
    </div>
  )
}

function Stat({ icon, label, n, of }: { icon: React.ReactNode; label: string; n: number; of: number }) {
  return (
    <div className="card p-3">
      <div className="flex items-center gap-2 text-sm text-slate-400">{icon}{label}</div>
      <div className="text-2xl font-bold tabular-nums">{n}<span className="text-sm font-normal text-slate-400"> of {of} days</span></div>
    </div>
  )
}

function Calendar({ month, today, selected, onSelect, status }: {
  month: string; today: string; selected: string; onSelect: (d: string) => void
  status: (d: string) => { logged: boolean; allHit: boolean; creatine: boolean }
}) {
  const blanks = (parseISO(month).getDay() + 6) % 7
  return (
    <section className="card p-3" aria-label="Calendar">
      <div className="mb-2 text-sm font-semibold">{parseISO(month).toLocaleDateString(undefined, { month: 'long' })}</div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs">
        {[...'MTWTFSS'].map((c, i) => <span key={i} className="text-slate-500">{c}</span>)}
        {Array.from({ length: blanks }, (_, i) => <span key={`b${i}`} />)}
        {span(month, endOfMonth(month)).map((d) => {
          const s = status(d)
          return (
            <button key={d} disabled={d > today} onClick={() => onSelect(d)}
              aria-label={`${long(d)}, ${s.logged ? (s.allHit ? 'logged, all targets hit' : 'logged') : 'not logged'}${s.creatine ? ', creatine taken' : ''}`}
              className={`press relative flex h-11 items-center justify-center rounded-xl tabular-nums disabled:opacity-25 ${s.allHit ? 'bg-hit font-bold text-slate-950' : s.logged ? 'bg-accent/25 font-semibold text-white' : 'text-slate-500'} ${d === selected ? 'ring-2 ring-white' : d === today ? 'ring-1 ring-hit' : ''}`}>
              {Number(d.slice(8))}
              {s.creatine && <span className={`absolute bottom-1 h-1.5 w-1.5 rounded-full ${s.allHit ? 'bg-slate-950' : 'bg-protein'}`} />}
            </button>
          )
        })}
      </div>
      <p className="mt-2 text-xs text-slate-500">Solid: all targets hit. Faded: logged. Plain: nothing logged. Dot: creatine.</p>
    </section>
  )
}

function DayRecord({ date, total, goal, tol, creatine, openDay }: {
  date: string; total?: DailyTotal; goal?: Goal; tol: number; creatine: boolean; openDay: (d: string) => void
}) {
  const entries = useEntries(date)
  const loggedDays = useLoggedDays()
  const share = () => {
    if (!total || !goal) return
    const values = { protein: Number(total.protein), carbs: Number(total.carbs), fat: Number(total.fat) }
    shareCard({
      date: long(date), values, goals: goal, tolerancePct: tol,
      streak: streakOf(new Set(loggedDays.data), date).count,
      rainbow: rainbowOn() && isPerfectDay(values, goal, tol),
    }).catch(() => alert("Couldn't open sharing. Try again."))
  }
  return (
    <section key={date} className="card animate-fade space-y-3 p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">{long(date)}</h2>
        <span className="text-xs text-slate-400">{creatine ? 'Creatine taken' : 'No creatine'}</span>
      </div>
      {total && goal ? (['protein', 'carbs', 'fat', 'calories'] as const).map((k) => <MacroBar key={k} compact rainbow={rainbowOn() && k !== 'calories' && isPerfectDay(total, goal, tol)} k={k} value={Number(total[k])} goal={goal[k]} tolerancePct={tol} />)
        : <p className="text-sm text-slate-400">Nothing logged this day.</p>}
      {total && (entries.isLoading ? <Skeleton rows={2} className="h-6" /> : (
        <ul className="space-y-1 text-sm">
          {MEALS.flatMap((m) => (entries.data ?? []).filter((e) => e.meal === m.id).map((e) => (
            <li key={e.id} className="flex justify-between gap-3">
              <span className="min-w-0 truncate"><span className="text-slate-500">{m.label}: </span>{e.servings !== 1 && `${e.servings}× `}{e.name}</span>
              <span className="tabular-nums text-slate-400">{fmt(e.calories * e.servings)}</span>
            </li>
          )))}
        </ul>
      ))}
      {total && goal && <Button className="w-full" onClick={share}><Share2 size={16} />Share this day</Button>}
      <Button variant="ghost" className="w-full" onClick={() => openDay(date)}><Pencil size={16} />{total ? 'Edit this day' : 'Add to this day'}</Button>
    </section>
  )
}
