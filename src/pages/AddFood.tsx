import { useEffect, useMemo, useRef, useState } from 'react'
import { FoodCard } from '../components/FoodCard'
import { FoodEditor } from '../components/FoodEditor'
import { FoodSheet } from '../components/FoodSheet'
import { Button, inputCls, Toast } from '../components/ui'
import { searchOnline, useAddEntries, useDeleteEntry, useFoods, usePrefs, usePresets, useRecent, useSaveFood, type OnlineFood } from '../lib/api'
import { friendlyDate } from '../lib/dates'
import { fmt } from '../lib/macros'
import { MEALS, type Food, type FoodPref, type LogEntry, type Meal } from '../lib/types'

type Tab = 'quick' | 'presets' | 'dining' | 'all' | 'online'
const TABS: { id: Tab; label: string }[] = [
  { id: 'quick', label: 'My foods' },
  { id: 'presets', label: 'Meals' },
  { id: 'dining', label: 'Dining hall' },
  { id: 'all', label: 'All foods' },
  { id: 'online', label: 'Search USDA' },
]
// Penn State daily menu page. It opens in the browser; the app does not scrape it.
const PSU_MENU_URL = 'https://www.absecom.psu.edu/menus/user-pages/daily-menu.cfm?locationNum=16&exp=up'

export function AddFood({ date, today, meal, setMeal, onDone }: { date: string; today: string; meal: Meal; setMeal: (m: Meal) => void; onDone: () => void }) {
  const foods = useFoods()
  const prefs = usePrefs()
  const recent = useRecent()
  const presets = usePresets()
  const add = useAddEntries()
  const del = useDeleteEntry()
  const saveFood = useSaveFood()
  const [tab, setTab] = useState<Tab>('quick')
  const [q, setQ] = useState('')
  const [sheetFood, setSheetFood] = useState<Food | null>(null)
  const [editor, setEditor] = useState<{ food?: Food | null; dining?: boolean } | null>(null)
  const [toast, setToast] = useState<{ msg: string; undo?: LogEntry[] } | null>(null)
  const toastTimer = useRef<number | undefined>(undefined)

  const prefMap = useMemo(() => new Map<string, FoodPref>((prefs.data ?? []).map((p) => [p.food_id, p])), [prefs.data])
  const all = foods.data ?? []
  const byId = useMemo(() => new Map(all.map((f) => [f.id, f])), [all])
  const visible = all.filter((f) => !prefMap.get(f.id)?.hidden)

  const quick = useMemo(() => {
    const counts = recent.data?.counts ?? {}
    const score = (f: Food) => {
      const p = prefMap.get(f.id)
      if (p?.pinned) return 1e9 - p.sort_order          // pinned, in your chosen order
      return (p?.favorite ? 1e6 : 0) + (counts[f.id] ?? 0) * 10 + (f.user_id && f.source !== 'dining' ? 5 : 0)
    }
    return visible
      .filter((f) => prefMap.get(f.id)?.pinned || prefMap.get(f.id)?.favorite || counts[f.id] || (f.user_id && f.source !== 'dining'))
      .sort((a, b) => score(b) - score(a))
  }, [visible, prefMap, recent.data])

  const searched = useMemo(() => {
    const term = q.trim().toLowerCase()
    if (!term) return null
    const words = term.split(/\s+/)
    return visible
      .filter((f) => words.every((w) => `${f.name} ${f.brand ?? ''} ${f.category}`.toLowerCase().includes(w)))
      .sort((a, b) => Number(Boolean(b.user_id)) - Number(Boolean(a.user_id)) || a.name.length - b.name.length)
      .slice(0, 60)
  }, [q, visible])

  function showToast(msg: string, undo?: LogEntry[]) {
    window.clearTimeout(toastTimer.current)
    setToast({ msg, undo })
    toastTimer.current = window.setTimeout(() => setToast(null), 3500)
  }

  async function log(items: { food: Food; meal: Meal; servings: number }[], label: string) {
    if (!navigator.vibrate) { /* no haptics on iOS web */ } else navigator.vibrate(10)
    const rows = await add.mutateAsync({ date, items }).catch((e: Error) => { showToast(`Couldn't add: ${e.message}`); return null })
    if (rows) showToast(`Added ${label}`, rows)
  }
  const quickLog = (f: Food) => log([{ food: f, meal, servings: 1 }], f.name)

  function undo() {
    toast?.undo?.forEach((e) => del.mutate({ id: e.id, log_date: e.log_date }))
    setToast(null)
  }

  const grid = (list: Food[], empty: string) =>
    list.length ? (
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {list.map((f) => (
          <FoodCard key={f.id} food={f} favorite={prefMap.get(f.id)?.favorite} pinned={prefMap.get(f.id)?.pinned} onTap={() => quickLog(f)} onMore={() => setSheetFood(f)} />
        ))}
      </div>
    ) : <p className="py-8 text-center text-sm text-slate-400">{empty}</p>

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Add food</h1>
          <p className="text-xs text-slate-400">{friendlyDate(date, today)} · tap a card to add 1 serving</p>
        </div>
        <Button variant="ghost" className="py-2" onClick={onDone}>Done</Button>
      </header>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {MEALS.map((m) => (
          <button key={m.id} onClick={() => setMeal(m.id)} className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium ${meal === m.id ? 'bg-emerald-500 text-slate-950' : 'bg-slate-900 text-slate-300'}`}>{m.label}</button>
        ))}
      </div>

      <input type="search" placeholder="Search foods…" className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} />

      {searched ? (
        <div className="space-y-3">
          {grid(searched, 'No match in your foods.')}
          <div className="flex gap-2">
            <Button variant="ghost" className="flex-1 text-sm" onClick={() => { setTab('online'); }}>Search USDA for "{q}"</Button>
            <Button variant="ghost" className="flex-1 text-sm" onClick={() => setEditor({ food: null })}>+ New food</Button>
          </div>
          {tab === 'online' && <OnlineSearch query={q} onPick={async (o) => {
            const f = await saveFood.mutateAsync({ ...o, brand: o.brand, category: 'Custom', source: 'usda' })
            quickLog(f)
          }} />}
        </div>
      ) : (
        <>
          <div className="flex gap-1 overflow-x-auto border-b border-slate-800">
            {TABS.map((t) => (
              <button key={t.id} onClick={() => setTab(t.id)} className={`shrink-0 border-b-2 px-3 py-2 text-sm font-medium ${tab === t.id ? 'border-emerald-400 text-white' : 'border-transparent text-slate-400'}`}>{t.label}</button>
            ))}
          </div>

          {tab === 'quick' && (
            <div className="space-y-3">
              {grid(quick, 'Your pinned, favorite, recent and custom foods show up here. Tap ⋯ on any food to pin or favorite it.')}
              <Button variant="ghost" className="w-full" onClick={() => setEditor({ food: null })}>+ New custom food</Button>
            </div>
          )}

          {tab === 'presets' && (
            <div className="space-y-2">
              {(presets.data ?? []).map((p) => {
                const items = p.meal_preset_items.map((i) => ({ food: byId.get(i.food_id), servings: i.servings })).filter((i): i is { food: Food; servings: number } => Boolean(i.food))
                const kcal = items.reduce((s, i) => s + i.food.calories * i.servings, 0)
                const prot = items.reduce((s, i) => s + i.food.protein * i.servings, 0)
                return (
                  <button key={p.id} onClick={() => log(items.map((i) => ({ food: i.food, servings: i.servings, meal })), p.name)}
                    className="w-full rounded-2xl border border-slate-800 bg-slate-900 p-4 text-left active:border-emerald-500">
                    <div className="flex justify-between"><span className="font-semibold">{p.name}</span><span className="tabular-nums text-slate-300">{fmt(kcal)} kcal · {fmt(prot, 'protein')}g P</span></div>
                    <div className="mt-1 truncate text-xs text-slate-400">{items.map((i) => `${i.servings !== 1 ? i.servings + '× ' : ''}${i.food.name}`).join(', ')}</div>
                  </button>
                )
              })}
              {!presets.data?.length && <p className="py-8 text-center text-sm text-slate-400">No saved meals yet. On the Today screen, log a meal and tap "Save meal".</p>}
            </div>
          )}

          {tab === 'dining' && (
            <div className="space-y-3">
              <div className="rounded-2xl bg-slate-900 p-4 text-sm text-slate-300">
                <p>Check today's menu, then tap items you've saved below. Add new items once with the macros from the menu's nutrition info and they'll be here next time.</p>
                <div className="mt-3 flex gap-2">
                  <a href={PSU_MENU_URL} target="_blank" rel="noreferrer" className="flex-1 rounded-xl bg-slate-800 px-3 py-2.5 text-center font-medium">Open today's menu ↗</a>
                  <Button className="flex-1 py-2.5" onClick={() => setEditor({ food: null, dining: true })}>+ Dining item</Button>
                </div>
              </div>
              {grid(visible.filter((f) => f.source === 'dining' || f.category === 'Dining Hall'), 'No dining hall items saved yet.')}
            </div>
          )}

          {tab === 'all' && <AllFoods foods={visible} grid={grid} />}

          {tab === 'online' && (
            <p className="py-6 text-center text-sm text-slate-400">Type in the search box above, then tap "Search USDA".</p>
          )}
        </>
      )}

      <FoodSheet food={sheetFood} pref={sheetFood ? prefMap.get(sheetFood.id) : undefined} meal={meal}
        onClose={() => setSheetFood(null)}
        onLog={(f, m, s) => log([{ food: f, meal: m, servings: s }], f.name)}
        onEdit={(f) => setEditor({ food: f })} />
      {editor && <FoodEditor open food={editor.food} dining={editor.dining} onClose={() => setEditor(null)} />}
      <Toast message={toast?.msg ?? null} action={toast?.undo ? 'Undo' : undefined} onAction={undo} />
    </div>
  )
}

function AllFoods({ foods, grid }: { foods: Food[]; grid: (l: Food[], e: string) => React.ReactNode }) {
  const cats = useMemo(() => [...new Set(foods.map((f) => f.category))].sort(), [foods])
  const [cat, setCat] = useState<string>('')
  const active = cat || cats[0] || ''
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {cats.map((c) => (
          <button key={c} onClick={() => setCat(c)} className={`rounded-full px-3 py-1 text-xs ${active === c ? 'bg-slate-100 text-slate-900' : 'bg-slate-900 text-slate-300'}`}>{c}</button>
        ))}
      </div>
      {grid(foods.filter((f) => f.category === active), 'Nothing here.')}
    </div>
  )
}

function OnlineSearch({ query, onPick }: { query: string; onPick: (f: OnlineFood) => void }) {
  const [state, setState] = useState<{ q: string; loading: boolean; results: OnlineFood[]; error?: string }>({ q: '', loading: false, results: [] })
  useEffect(() => {
    const term = query.trim()
    if (!term) return
    let cancelled = false
    const t = window.setTimeout(() => {
      setState({ q: term, loading: true, results: [] })
      searchOnline(term)
        .then((results) => { if (!cancelled) setState({ q: term, loading: false, results }) })
        .catch((e: Error) => { if (!cancelled) setState({ q: term, loading: false, results: [], error: e.message }) })
    }, 400)
    return () => { cancelled = true; window.clearTimeout(t) }
  }, [query])
  if (state.loading) return <p className="text-center text-sm text-slate-400">Searching USDA…</p>
  if (state.error) return <p className="text-center text-sm text-rose-300">Search failed: {state.error}. Is the food-search function deployed?</p>
  return (
    <div className="space-y-1.5">
      {state.results.map((r) => (
        <button key={r.external_id} onClick={() => onPick(r)} className="flex w-full items-center justify-between rounded-xl bg-slate-900 px-3 py-2.5 text-left active:bg-slate-800">
          <div className="min-w-0 pr-2">
            <div className="truncate text-sm font-medium">{r.name}</div>
            <div className="text-xs text-slate-400">{r.brand ? `${r.brand} · ` : ''}{r.serving_size} {r.serving_unit}</div>
          </div>
          <div className="shrink-0 text-right text-xs tabular-nums text-slate-300">
            <div className="text-sm font-semibold">{fmt(r.calories)} kcal</div>
            {fmt(r.protein, 'protein')}P {fmt(r.carbs, 'carbs')}C {fmt(r.fat, 'fat')}F
          </div>
        </button>
      ))}
      {state.q && !state.results.length && <p className="text-center text-sm text-slate-400">No USDA results.</p>}
    </div>
  )
}
