import { useMemo, useState } from 'react'
import { MacroBar } from '../components/MacroBar'
import { useDayLogs, useGoals, useProfile, useTotals } from '../lib/api'
import { addDays, endOfMonth, parseISO, startOfMonth, startOfWeek } from '../lib/dates'
import { averages, fmt, goalStatus, MACRO_KEYS } from '../lib/macros'
import type { DailyTotal, DayType } from '../lib/types'

export function History({ today, openDay }: { today: string; openDay: (d: string) => void }) {
  const [month, setMonth] = useState(startOfMonth(today))
  // Load enough to cover the visible month plus the last-30-day window.
  const from = [startOfMonth(month), addDays(today, -30), startOfWeek(today)].sort()[0]
  const to = [endOfMonth(month), today].sort().reverse()[0]
  const totals = useTotals(from, to)
  const dayLogs = useDayLogs(from, to)
  const goals = useGoals()
  const profile = useProfile()
  const tol = profile.data?.tolerance_pct ?? 5
  const defaultType: DayType = profile.data?.default_day_type ?? 'rest'

  const byDate = useMemo(() => new Map((totals.data ?? []).map((t) => [t.log_date, t])), [totals.data])
  const logByDate = useMemo(() => new Map((dayLogs.data ?? []).map((d) => [d.log_date, d])), [dayLogs.data])
  const range = (a: string, b: string): DailyTotal[] => (totals.data ?? []).filter((t) => t.log_date >= a && t.log_date <= b)

  const summaries = [
    { label: 'This week', a: startOfWeek(today), b: today },
    { label: 'Last 7 days', a: addDays(today, -6), b: today },
    { label: startOfMonth(month) === startOfMonth(today) ? 'This month' : parseISO(month).toLocaleDateString(undefined, { month: 'long' }), a: startOfMonth(month), b: endOfMonth(month) },
    { label: 'Last 30 days', a: addDays(today, -29), b: today },
  ]

  const days: string[] = []
  for (let d = endOfMonth(month) > today ? today : endOfMonth(month); d >= startOfMonth(month); d = addDays(d, -1)) days.push(d)

  const monthDays = range(startOfMonth(month), endOfMonth(month))
  const creatineDays = days.filter((d) => logByDate.get(d)?.creatine).length

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between">
        <button className="h-11 w-11 rounded-xl bg-slate-900 text-xl" onClick={() => setMonth(startOfMonth(addDays(month, -1)))} aria-label="Previous month">‹</button>
        <h1 className="text-xl font-bold">{parseISO(month).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h1>
        <button className="h-11 w-11 rounded-xl bg-slate-900 text-xl disabled:opacity-30" disabled={startOfMonth(month) >= startOfMonth(today)} onClick={() => setMonth(startOfMonth(addDays(endOfMonth(month), 1)))} aria-label="Next month">›</button>
      </header>

      <div className="grid grid-cols-2 gap-2.5">
        {summaries.map((s) => {
          const a = averages(range(s.a, s.b))
          return (
            <div key={s.label} className="rounded-2xl bg-slate-900 p-3">
              <div className="text-xs text-slate-400">{s.label} · avg of {a.days} day{a.days === 1 ? '' : 's'}</div>
              <div className="mt-1 text-xl font-bold tabular-nums">{a.days ? fmt(a.calories) : '–'}<span className="ml-1 text-xs font-normal text-slate-400">kcal</span></div>
              <div className="text-xs tabular-nums text-slate-300">{a.days ? `${fmt(a.protein, 'protein')}P · ${fmt(a.carbs, 'carbs')}C · ${fmt(a.fat, 'fat')}F` : 'No logs'}</div>
            </div>
          )
        })}
      </div>

      <p className="text-sm text-slate-400">{monthDays.length} days logged · creatine on {creatineDays} day{creatineDays === 1 ? '' : 's'}</p>

      <div className="space-y-2">
        {days.map((d) => {
          const t = byDate.get(d)
          const log = logByDate.get(d)
          const type = log?.day_type ?? defaultType
          const goal = goals.data?.[type]
          const hits = t && goal ? MACRO_KEYS.filter((k) => goalStatus(k, Number(t[k]), goal[k], tol) === 'hit').length : 0
          return (
            <button key={d} onClick={() => openDay(d)} className="w-full rounded-2xl bg-slate-900 p-3 text-left active:bg-slate-800">
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="font-semibold">{parseISO(d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span>
                <span className="flex items-center gap-2 text-xs text-slate-400">
                  {log?.creatine && <span className="text-emerald-300">✓ creatine</span>}
                  <span>{type === 'lifting' ? '🏋️' : '😴'}</span>
                  {t ? <span className={hits === 4 ? 'text-emerald-300' : ''}>{hits}/4 goals</span> : <span>not logged</span>}
                </span>
              </div>
              {t && goal && (
                <div className="space-y-1.5">
                  {MACRO_KEYS.map((k) => <MacroBar key={k} k={k} value={Number(t[k])} goal={goal[k]} tolerancePct={tol} compact />)}
                </div>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
