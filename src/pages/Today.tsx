import { useEffect, useMemo, useState } from 'react'
import { Apple, BookmarkPlus, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Dumbbell, Moon, Plus, Sandwich, Sunrise, Trash2, UtensilsCrossed } from 'lucide-react'
import { MealPictures, mealPicturesOf, PhotoButton } from '../components/MealPhotos'
import { SubjectPhotoButton, SubjectPhotoPanel, Thumb } from '../components/SubjectPhoto'
import { useCopyPhoto, useMealPhotos, useSubjectPhotos } from '../lib/photos'
import { celebrationsOn, rainbowOn } from '../lib/celebrate'
import { MacroBar, Macros } from '../components/MacroBar'
import { Button, Collapse, Segmented, Sheet, Skeleton, Stepper, Toast } from '../components/ui'
import { useAddEntries, useDayLog, useDeleteEntry, useEntries, useFoods, useGoals, useProfile, useSavePreset, useSetDayLog, useUpdateEntry } from '../lib/api'
import { addDays, friendlyDate } from '../lib/dates'
import { entryMacros, fmt, isPerfectDay, sumEntries } from '../lib/macros'
import { haptic } from '../lib/ui-hooks'
import { MEALS, type DayType, type LogEntry, type Meal } from '../lib/types'

export const MEAL_ICON = { breakfast: Sunrise, lunch: Sandwich, dinner: UtensilsCrossed, snack: Apple }

export function Today({ date, today, setDate, onAdd, glow, onReplay }: { date: string; today: string; setDate: (d: string) => void; onAdd: (meal: Meal) => void; glow?: boolean; onReplay?: () => void }) {
  const entries = useEntries(date)
  const dayLog = useDayLog(date)
  const goals = useGoals()
  const profile = useProfile()
  const setDay = useSetDayLog()
  const savePreset = useSavePreset()
  const del = useDeleteEntry()
  const add = useAddEntries()
  const foods = useFoods()
  const foodPhotos = useSubjectPhotos('foods')
  const mealPhotos = useMealPhotos(date)
  const copyPhoto = useCopyPhoto()
  // The food's own picture, or else one taken for this particular entry.
  const pictureOf = (e: LogEntry) => (e.food_id ? foodPhotos.data?.[e.food_id]?.url : undefined) ?? mealPhotos.data?.find((p) => p.entryId === e.id)?.url
  const [editing, setEditing] = useState<LogEntry | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [removed, setRemoved] = useState<LogEntry | null>(null)
  const [closed, setClosed] = useState<Partial<Record<Meal, boolean>>>({})

  const dayType: DayType = dayLog.data?.day_type ?? profile.data?.default_day_type ?? 'rest'
  const creatine = dayLog.data?.creatine ?? false
  const goal = goals.data?.[dayType]
  const tol = profile.data?.tolerance_pct ?? 5
  const list = useMemo(() => entries.data ?? [], [entries.data])
  const totals = useMemo(() => sumEntries(list), [list])
  // Easter egg: a perfect day keeps rainbow bars, on any date, and waves the first time you see it today.
  const perfect = rainbowOn() && !!goal && isPerfectDay(totals, goal, tol)
  const wave = usePerfectDay(perfect && date === today, today)
  const [flex, setFlex] = useState(0) // Easter egg: the dumbbell does a rep
  const update = (patch: Partial<{ day_type: DayType; creatine: boolean }>) => {
    haptic()
    setDay.mutate({ log_date: date, day_type: dayType, creatine, ...patch })
  }

  async function saveMealAsPreset(meal: Meal, items: LogEntry[]) {
    const withFood = items.filter((e) => e.food_id)
    if (!withFood.length) return
    const name = prompt('Name this meal preset', `${MEALS.find((m) => m.id === meal)?.label} ${friendlyDate(date, today)}`)
    if (!name) return
    const presetId = await savePreset.mutateAsync({ name, default_meal: meal, items: withFood.map((e) => ({ food_id: e.food_id!, servings: e.servings })) })
    const picture = mealPicturesOf(mealPhotos.data, meal, list.map((e) => e.id)).at(-1)
    if (picture && presetId) await copyPhoto.mutateAsync({ from: picture.path, presetId }).catch(() => showNotice("Meal saved, but its picture didn't copy."))
    alert(`Saved "${name}". Find it under Meals.`)
  }

  function remove(e: LogEntry) {
    haptic()
    del.mutate(e)
    // Undo re-adds from the saved food, so only offer it when that food still exists unchanged.
    const f = foods.data?.find((x) => x.id === e.food_id)
    if (f && f.calories === e.calories && f.protein === e.protein && f.carbs === e.carbs && f.fat === e.fat) {
      setRemoved(e)
      window.setTimeout(() => setRemoved((r) => (r?.id === e.id ? null : r)), 4000)
    }
  }
  function undoRemove() {
    const f = foods.data?.find((x) => x.id === removed?.food_id)
    if (removed && f) add.mutate({ date: removed.log_date, items: [{ food: f, meal: removed.meal, servings: removed.servings }] })
    setRemoved(null)
  }

  function showNotice(message: string) {
    setNotice(message)
    window.setTimeout(() => setNotice((n) => (n === message ? null : n)), 4000)
  }

  const arrow = 'press flex h-12 w-12 shrink-0 items-center justify-center rounded-control border border-line bg-surface'

  return (
    <div className="space-y-3">
      <header className="flex items-center gap-2">
        <button className={arrow} onClick={() => setDate(addDays(date, -1))} aria-label="Previous day"><ChevronLeft /></button>
        <label className="press relative flex min-h-12 flex-1 cursor-pointer flex-col items-center justify-center">
          <span className="flex items-center gap-2 text-xl font-bold"><CalendarDays size={18} className="text-accent" />{friendlyDate(date, today)}</span>
          <input type="date" aria-label="Pick a date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)}
            onClick={(e) => { try { e.currentTarget.showPicker() } catch { /* native picker opens on its own */ } }}
            className="absolute inset-0 w-full cursor-pointer opacity-0" />
        </label>
        <button className={arrow} onClick={() => setDate(addDays(date, 1))} aria-label="Next day"><ChevronRight /></button>
      </header>
      {date !== today && <button onClick={() => setDate(today)} className="press mx-auto block min-h-11 px-4 text-sm font-semibold text-accent">Back to today</button>}

      <div className="space-y-3 lg:grid lg:grid-cols-2 lg:items-start lg:gap-5 lg:space-y-0">
        <div className="space-y-3 lg:sticky lg:top-4">
          <section className="card space-y-4 p-4">
            {goal ? (
              <>
                {(['protein', 'carbs', 'fat'] as const).map((k, i) => <div key={k} className={wave ? 'rainbow-wave' : ''} style={wave ? { animationDelay: `${i * 0.18}s` } : undefined}><MacroBar key={k} large rainbow={perfect} glow={k === 'protein' && date === today && glow} onReplay={k === 'protein' && celebrationsOn() ? onReplay : undefined} k={k} value={totals[k]} goal={goal[k]} tolerancePct={tol} /></div>)}
                <div className="border-t border-line pt-3">
                  <MacroBar compact k="calories" value={totals.calories} goal={goal.calories} tolerancePct={tol} />
                </div>
              </>
            ) : <Skeleton rows={4} className="h-10" />}
          </section>

          <div className="flex gap-2">
            <div className="flex-1">
              <Segmented label="Day type" value={dayType} onChange={(t) => { if (t === 'lifting' && dayType !== 'lifting') setFlex((n) => n + 1); update({ day_type: t }) }} options={[
                { id: 'lifting', label: <><Dumbbell key={flex} size={16} className={flex && dayType === 'lifting' ? 'lift-pop' : ''} />Lifting</> },
                { id: 'rest', label: <><Moon size={16} />Rest</> },
              ]} />
            </div>
            <button role="checkbox" aria-checked={creatine} onClick={() => update({ creatine: !creatine })}
              className={`press flex items-center gap-2 rounded-control border px-3 text-sm font-semibold ${creatine ? 'border-accent/50 bg-accent/15 text-accent' : 'border-line bg-surface text-slate-300'}`}>
              <CheckMark checked={creatine} />
              Creatine
            </button>
          </div>
        </div>

        <div className="space-y-2">
          {entries.isLoading ? <Skeleton rows={4} /> : MEALS.map(({ id, label }) => {
            const items = list.filter((e) => e.meal === id)
            const sub = sumEntries(items)
            const pictures = mealPicturesOf(mealPhotos.data, id, list.map((e) => e.id))
            const hasMore = items.length > 0 || pictures.length > 0
            const open = hasMore && !closed[id]
            const Icon = MEAL_ICON[id]
            return (
              <section key={id} className="card overflow-hidden" aria-label={label}>
                <div className="flex items-center gap-1 p-1.5">
                  <button disabled={!hasMore} aria-expanded={open} onClick={() => setClosed((c) => ({ ...c, [id]: !c[id] }))}
                    className="press flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-control px-2 text-left">
                    <Icon size={20} className={items.length ? 'text-accent' : 'text-slate-500'} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className={`flex items-center gap-2 font-semibold ${items.length ? '' : 'text-slate-400'}`}>{label}<Thumb url={pictures.at(-1)?.url} name={label} /></span>
                        {items.length > 0 && <span className="text-xs tabular-nums text-slate-500">{fmt(sub.calories)} kcal</span>}
                      </span>
                      {items.length > 0
                        ? <span className="block text-slate-400"><Macros big {...sub} /></span>
                        : <span className="block text-xs text-slate-500">Nothing logged</span>}
                    </span>
                    {hasMore && <ChevronDown size={18} className={`shrink-0 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} />}
                  </button>
                  <PhotoButton date={date} meal={id} onResult={showNotice} className="h-12 w-11 shrink-0 rounded-control text-slate-400" />
                  <button aria-label={`Add to ${label}`} onClick={() => onAdd(id)} className="press flex h-12 w-12 shrink-0 items-center justify-center rounded-control bg-accent/15 text-accent"><Plus size={22} strokeWidth={2.5} /></button>
                </div>
                <Collapse open={open}>
                  <MealPictures date={date} meal={id} list={pictures} />
                  <ul className="border-t border-line">
                    {items.map((e) => {
                      const m = entryMacros(e)
                      return (
                        <li key={e.id} className="border-b border-line/60">
                          <div className="flex items-center">
                          <button onClick={() => setEditing(e)} className="press flex min-h-14 min-w-0 flex-1 items-center justify-between gap-2 py-2 pl-3.5 text-left">
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center gap-2"><span className="truncate text-sm font-medium">{e.name}</span><Thumb url={pictureOf(e)} name={e.name} /></span>
                              <span className="block text-xs text-slate-400">{e.servings !== 1 && `${e.servings} × `}{e.serving_size} {e.serving_unit}</span>
                              <span className="block text-xs text-slate-400"><Macros {...m} /></span>
                            </span>
                            <span className="shrink-0 text-xs tabular-nums text-slate-500">{fmt(m.calories)} kcal</span>
                          </button>
                          {e.food_id
                            ? <SubjectPhotoButton kind="foods" id={e.food_id} name={e.name} onResult={showNotice} className="h-12 w-11 shrink-0 text-slate-500" />
                            : <PhotoButton date={date} meal={id} entry={e} onResult={showNotice} className="h-12 w-11 shrink-0 text-slate-500" />}
                          <button aria-label={`Remove ${e.name}`} onClick={() => remove(e)} className="press flex h-12 w-12 shrink-0 items-center justify-center text-slate-500"><Trash2 size={17} /></button>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                  {items.some((e) => e.food_id) && (
                    <button onClick={() => saveMealAsPreset(id, items)} className="press flex min-h-11 w-full items-center justify-center gap-2 text-sm text-slate-400"><BookmarkPlus size={16} />Save meal</button>
                  )}
                </Collapse>
              </section>
            )
          })}
        </div>
      </div>

      <EntrySheet entry={editing} picture={editing ? pictureOf(editing) : undefined} onClose={() => setEditing(null)} onRemove={remove} />
      <Toast message={removed ? `Removed ${removed.name}` : notice} action={removed ? 'Undo' : undefined} onAction={undoRemove} />
    </div>
  )
}

const PERFECT = 'macros-perfect-day'

/** True for a few seconds, once a day. Waits so it doesn't hide behind the protein celebration. */
function usePerfectDay(perfect: boolean, today: string) {
  const [wave, setWave] = useState(false)
  useEffect(() => {
    if (!perfect || !celebrationsOn()) return
    try { if (localStorage.getItem(PERFECT) === today) return } catch { return }
    const t = window.setTimeout(() => {
      try { localStorage.setItem(PERFECT, today) } catch { /* private mode */ }
      setWave(true)
    }, 3800)
    return () => window.clearTimeout(t)
  }, [perfect, today])
  useEffect(() => {
    if (!wave) return
    const t = window.setTimeout(() => setWave(false), 3500)
    return () => window.clearTimeout(t)
  }, [wave])
  return wave
}

/** Animates only when you tick it, not every time the page opens. */
function CheckMark({ checked }: { checked: boolean }) {
  const [was, setWas] = useState(checked)
  const [play, setPlay] = useState(false)
  if (checked !== was) { setWas(checked); setPlay(checked) }
  return (
    <span className="relative flex h-6 w-6 shrink-0">
      {play && <span aria-hidden className="check-ring pointer-events-none absolute inset-0 rounded-lg border-2 border-accent" />}
      <span className={`flex h-6 w-6 items-center justify-center rounded-lg border-2 transition-colors ${checked ? 'border-accent bg-accent text-slate-950' : 'border-slate-500'} ${play ? 'check-pop' : ''}`}>
        {checked && (
          <svg aria-hidden viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
            <path pathLength={1} d="M20 6 9 17l-5-5" className={play ? 'check-draw' : ''} />
          </svg>
        )}
      </span>
    </span>
  )
}

function EntrySheet({ entry, picture, onClose, onRemove }: { entry: LogEntry | null; picture?: string; onClose: () => void; onRemove: (e: LogEntry) => void }) {
  const update = useUpdateEntry()
  const [servings, setServings] = useState(entry?.servings ?? 1)
  const [meal, setMeal] = useState<Meal>(entry?.meal ?? 'snack')
  const [lastId, setLastId] = useState<string | null>(null)
  if (entry && entry.id !== lastId) { setLastId(entry.id); setServings(entry.servings); setMeal(entry.meal) }
  if (!entry) return null
  const m = entryMacros({ ...entry, servings })
  const close = () => { setLastId(null); onClose() }
  return (
    <Sheet open onClose={close} title={entry.name}>
      {entry.food_id
        ? <SubjectPhotoPanel kind="foods" id={entry.food_id} name={entry.name} fallback={picture} />
        : picture && <img src={picture} alt={`${entry.name} picture`} className="mb-4 max-h-56 w-full rounded-card object-cover" />}
      <div className="mb-4 flex items-baseline gap-3 text-sm text-slate-400">
        <span className="text-3xl font-bold tabular-nums text-white">{fmt(m.calories)}<span className="ml-1 text-sm font-normal text-slate-400">kcal</span></span>
        <Macros {...m} />
      </div>
      <div className="mb-4"><Stepper value={servings} onChange={setServings} /></div>
      <div className="mb-4"><Segmented label="Meal" options={MEALS} value={meal} onChange={setMeal} /></div>
      <div className="flex gap-2">
        <Button variant="danger" className="flex-1" onClick={() => { onRemove(entry); close() }}><Trash2 size={16} />Remove</Button>
        <Button className="flex-1" disabled={!(servings > 0)} onClick={() => { update.mutate({ id: entry.id, log_date: entry.log_date, servings, meal }); close() }}>Save</Button>
      </div>
    </Sheet>
  )
}
