import { useMemo, useState } from 'react'
import { MacroBar } from '../components/MacroBar'
import { Button, Sheet, Stepper } from '../components/ui'
import { useDayLog, useDeleteEntry, useEntries, useGoals, useProfile, useSavePreset, useSetDayLog, useUpdateEntry } from '../lib/api'
import { addDays, friendlyDate } from '../lib/dates'
import { entryMacros, fmt, MACRO_KEYS, sumEntries } from '../lib/macros'
import { MEALS, type DayType, type LogEntry, type Meal } from '../lib/types'

export function Today({ date, today, setDate, onAdd }: { date: string; today: string; setDate: (d: string) => void; onAdd: (meal: Meal) => void }) {
  const entries = useEntries(date)
  const dayLog = useDayLog(date)
  const goals = useGoals()
  const profile = useProfile()
  const setDay = useSetDayLog()
  const savePreset = useSavePreset()
  const [editing, setEditing] = useState<LogEntry | null>(null)

  const dayType: DayType = dayLog.data?.day_type ?? profile.data?.default_day_type ?? 'rest'
  const creatine = dayLog.data?.creatine ?? false
  const goal = goals.data?.[dayType]
  const tol = profile.data?.tolerance_pct ?? 5
  const list = entries.data ?? []
  const totals = useMemo(() => sumEntries(list), [list])
  const update = (patch: Partial<{ day_type: DayType; creatine: boolean }>) =>
    setDay.mutate({ log_date: date, day_type: dayType, creatine, ...patch })

  async function saveMealAsPreset(meal: Meal, items: LogEntry[]) {
    const withFood = items.filter((e) => e.food_id)
    if (!withFood.length) return
    const name = prompt('Name this meal preset', `${MEALS.find((m) => m.id === meal)?.label} ${friendlyDate(date, today)}`)
    if (!name) return
    await savePreset.mutateAsync({ name, default_meal: meal, items: withFood.map((e) => ({ food_id: e.food_id!, servings: e.servings })) })
    alert(`Saved "${name}". Find it under Presets when adding food.`)
  }

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between">
        <button className="h-11 w-11 rounded-xl bg-slate-900 text-xl" onClick={() => setDate(addDays(date, -1))} aria-label="Previous day">‹</button>
        <button className="text-center" onClick={() => setDate(today)}>
          <div className="text-xl font-bold">{friendlyDate(date, today)}</div>
          {date !== today && <div className="text-xs text-emerald-300">Tap for today</div>}
        </button>
        <button className="h-11 w-11 rounded-xl bg-slate-900 text-xl" onClick={() => setDate(addDays(date, 1))} aria-label="Next day">›</button>
      </header>

      <div className="flex gap-2">
        <div className="flex flex-1 rounded-xl bg-slate-900 p-1">
          {(['lifting', 'rest'] as const).map((t) => (
            <button key={t} onClick={() => update({ day_type: t })}
              className={`flex-1 rounded-lg py-2 text-sm font-semibold ${dayType === t ? 'bg-slate-700 text-white' : 'text-slate-400'}`}>
              {t === 'lifting' ? '🏋️ Lifting' : '😴 Rest'}
            </button>
          ))}
        </div>
        <button onClick={() => update({ creatine: !creatine })}
          className={`rounded-xl px-4 text-sm font-semibold ${creatine ? 'bg-emerald-500 text-slate-950' : 'bg-slate-900 text-slate-300'}`}>
          {creatine ? '✓ Creatine' : 'Creatine?'}
        </button>
      </div>

      <section className="space-y-3 rounded-2xl bg-slate-900 p-4">
        {goal ? MACRO_KEYS.map((k) => <MacroBar key={k} k={k} value={totals[k]} goal={goal[k]} tolerancePct={tol} />)
          : <p className="text-sm text-slate-400">Loading goals…</p>}
      </section>

      {MEALS.map(({ id, label }) => {
        const items = list.filter((e) => e.meal === id)
        const sub = sumEntries(items)
        return (
          <section key={id}>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-semibold">{label} <span className="ml-1 text-sm font-normal text-slate-400">{items.length ? `${fmt(sub.calories)} kcal · ${fmt(sub.protein, 'protein')}g P` : ''}</span></h3>
              <div className="flex gap-1">
                {items.some((e) => e.food_id) && <button className="rounded-lg px-2 py-1 text-xs text-slate-400" onClick={() => saveMealAsPreset(id, items)}>Save meal</button>}
                <button className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-semibold text-emerald-300" onClick={() => onAdd(id)}>+ Add</button>
              </div>
            </div>
            <div className="space-y-1.5">
              {items.map((e) => {
                const m = entryMacros(e)
                return (
                  <button key={e.id} onClick={() => setEditing(e)} className="flex w-full items-center justify-between rounded-xl bg-slate-900/60 px-3 py-2.5 text-left active:bg-slate-800">
                    <div className="min-w-0">
                      <div className="truncate font-medium">{e.name}</div>
                      <div className="text-xs text-slate-400">{e.servings !== 1 && `${e.servings} × `}{e.serving_size} {e.serving_unit}</div>
                    </div>
                    <div className="shrink-0 text-right text-sm tabular-nums">
                      <div className="font-semibold">{fmt(m.calories)}</div>
                      <div className="text-xs text-slate-400">{fmt(m.protein, 'protein')}P {fmt(m.carbs, 'carbs')}C {fmt(m.fat, 'fat')}F</div>
                    </div>
                  </button>
                )
              })}
            </div>
          </section>
        )
      })}

      <EntrySheet entry={editing} onClose={() => setEditing(null)} />
    </div>
  )
}

function EntrySheet({ entry, onClose }: { entry: LogEntry | null; onClose: () => void }) {
  const update = useUpdateEntry()
  const del = useDeleteEntry()
  const [servings, setServings] = useState(entry?.servings ?? 1)
  const [meal, setMeal] = useState<Meal>(entry?.meal ?? 'snack')
  const [lastId, setLastId] = useState<string | null>(null)
  if (entry && entry.id !== lastId) { setLastId(entry.id); setServings(entry.servings); setMeal(entry.meal) }
  if (!entry) return null
  const m = entryMacros({ ...entry, servings })
  return (
    <Sheet open onClose={onClose} title={entry.name}>
      <p className="-mt-3 mb-4 text-sm text-slate-400">{fmt(m.calories)} kcal · {fmt(m.protein, 'protein')}g P · {fmt(m.carbs, 'carbs')}g C · {fmt(m.fat, 'fat')}g F</p>
      <div className="mb-4"><Stepper value={servings} onChange={setServings} /></div>
      <div className="mb-5 flex gap-2 overflow-x-auto">
        {MEALS.map((x) => (
          <button key={x.id} onClick={() => setMeal(x.id)} className={`rounded-full px-3 py-1.5 text-sm ${meal === x.id ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>{x.label}</button>
        ))}
      </div>
      <div className="flex gap-2">
        <Button variant="danger" className="flex-1" onClick={() => { del.mutate(entry); onClose() }}>Remove</Button>
        <Button className="flex-1" onClick={() => { update.mutate({ id: entry.id, log_date: entry.log_date, servings, meal }); onClose() }}>Save</Button>
      </div>
    </Sheet>
  )
}
