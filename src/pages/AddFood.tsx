import { useEffect, useMemo, useRef, useState } from 'react'
import { Camera, ExternalLink, Mic, Plus, ScanBarcode, Search, X } from 'lucide-react'
import { suggestionScores } from '../lib/suggest'
import { BarcodeScanner } from '../components/BarcodeScanner'
import { FoodCard } from '../components/FoodCard'
import { FoodEditor } from '../components/FoodEditor'
import { FoodSheet } from '../components/FoodSheet'
import { VoiceLog } from '../components/VoiceLog'
import { SubjectPhotoButton, Thumb } from '../components/SubjectPhoto'
import { useCopyPhoto, useSubjectPhotos } from '../lib/photos'
import { Button, inputCls, Segmented, Skeleton, Toast } from '../components/ui'
import { Macros } from '../components/MacroBar'
import { haptic } from '../lib/ui-hooks'
import { searchOnline, useAddEntries, useDayLog, useDayLogs, useDeleteEntry, useFoods, useProfile, usePrefs, usePresets, useRecent, useSaveFood, type FoodInput, type OnlineFood } from '../lib/api'
import { barcodeId, lookupBarcode } from '../lib/barcode'
import { addDays, friendlyDate } from '../lib/dates'
import { fmt } from '../lib/macros'
import { MEALS, type Food, type FoodPref, type LogEntry, type Meal } from '../lib/types'

export type AddTab = 'quick' | 'favorites' | 'recent' | 'all' | 'presets' | 'dining' | 'online'
const TABS: { id: AddTab; label: string }[] = [
  { id: 'quick', label: 'Suggested' },
  { id: 'favorites', label: 'Favorites' },
  { id: 'recent', label: 'Recent' },
  { id: 'all', label: 'All foods' },
  { id: 'presets', label: 'Meals' },
  { id: 'dining', label: 'Dining hall' },
  { id: 'online', label: 'Search USDA' },
]
// Penn State daily menu page. It opens in the browser; the app does not scrape it.
const PSU_MENU_URL = 'https://www.absecom.psu.edu/menus/user-pages/daily-menu.cfm?locationNum=16&exp=up'

export function AddFood({ date, today, meal, setMeal, onDone, initialTab = 'quick' }: { date: string; today: string; meal: Meal; setMeal: (m: Meal) => void; onDone: () => void; initialTab?: AddTab }) {
  const foods = useFoods()
  const prefs = usePrefs()
  const recent = useRecent()
  const presets = usePresets()
  const foodPhotos = useSubjectPhotos('foods')
  const presetPhotos = useSubjectPhotos('presets')
  const copyPhoto = useCopyPhoto()
  const add = useAddEntries()
  const del = useDeleteEntry()
  const saveFood = useSaveFood()
  const [tab, setTab] = useState<AddTab>(initialTab)
  const [q, setQ] = useState('')
  const [sheetFood, setSheetFood] = useState<Food | null>(null)
  const [editor, setEditor] = useState<{ food?: Food | null; dining?: boolean; draft?: FoodInput } | null>(null)
  const [scan, setScan] = useState<{ busy: boolean; error?: string } | null>(null)
  const scanId = useRef(0)
  const [voice, setVoice] = useState(false)
  const [snap, setSnap] = useState<File | null>(null)
  const [toast, setToast] = useState<{ msg: string; undo?: LogEntry[] } | null>(null)
  const toastTimer = useRef<number | undefined>(undefined)

  const prefMap = useMemo(() => new Map<string, FoodPref>((prefs.data ?? []).map((p) => [p.food_id, p])), [prefs.data])
  const all = foods.data ?? []
  const byId = useMemo(() => new Map(all.map((f) => [f.id, f])), [all])
  const visible = all.filter((f) => !prefMap.get(f.id)?.hidden)

  const dayLog = useDayLog(date)
  const dayLogs = useDayLogs(addDays(today, -90), today)
  const profile = useProfile()
  const defaultDayType = profile.data?.default_day_type ?? 'rest'
  const dayType = dayLog.data?.day_type ?? defaultDayType

  // Pinned foods first, in your order. Everything else is ranked by what you're likely to eat now.
  const quick = useMemo(() => {
    const now = new Date()
    const scores = suggestionScores(recent.data?.rows ?? [], {
      meal, dayType, today, hour: now.getHours() + now.getMinutes() / 60, defaultDayType,
      dayTypes: Object.fromEntries((dayLogs.data ?? []).map((d) => [d.log_date, d.day_type])),
    })
    const score = (f: Food) => {
      const p = prefMap.get(f.id)
      if (p?.pinned) return 1e9 - p.sort_order
      const learned = scores[f.id] ?? 0
      return p?.favorite ? learned * 1.5 + 1 : learned
    }
    return visible
      .filter((f) => prefMap.get(f.id)?.pinned || prefMap.get(f.id)?.favorite || scores[f.id] || (f.user_id && f.source !== 'dining'))
      .sort((a, b) => score(b) - score(a))
  }, [visible, prefMap, recent.data, dayLogs.data, meal, dayType, today, defaultDayType])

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
    haptic()
    const rows = await add.mutateAsync({ date, items }).catch((e: Error) => { showToast(`Couldn't add: ${e.message}`); return null })
    if (rows) showToast(`Added ${label}`, rows)
    return Boolean(rows)
  }
  /** A saved meal brings its picture along into the day's meal. */
  async function logPreset(presetId: string, name: string, items: { food: Food; servings: number }[]) {
    const into = meal
    const ok = await log(items.map((i) => ({ food: i.food, servings: i.servings, meal: into })), name)
    const picture = presetPhotos.data?.[presetId]
    if (ok && picture) copyPhoto.mutate({ from: picture.path, date, meal: into }, { onError: () => showToast("Added, but the picture didn't come along.") })
  }
  const usual = (id: string) => recent.data?.usual?.[id] ?? 1
  const quickLog = (f: Food, servings = usual(f.id)) => log([{ food: f, meal, servings }], f.name)

  function undo() {
    toast?.undo?.forEach((e) => del.mutate({ id: e.id, log_date: e.log_date }))
    setToast(null)
  }

  async function found(code: string) {
    haptic()
    const mine = all.find((f) => f.user_id && f.external_id === barcodeId(code))
    if (mine) { setScan(null); setSheetFood(mine); return }
    const id = ++scanId.current
    setScan({ busy: true })
    try {
      const { food, complete } = await lookupBarcode(code)
      if (id !== scanId.current) return // closed or rescanned in the meantime
      const saved = complete ? await saveFood.mutateAsync(food) : null
      if (id !== scanId.current) return
      setScan(null)
      if (saved) setSheetFood(saved)
      else {
        showToast(food.name ? 'Some nutrition is missing. Fill it in from the label.' : 'Not in the database. Add it from the label.')
        setEditor({ draft: food })
      }
    } catch (e) {
      if (id === scanId.current) setScan({ busy: false, error: (e as Error).message })
    }
  }

  const grid = (list: Food[], empty: string) =>
    foods.isLoading ? <Skeleton rows={5} className="h-[76px]" /> : list.length ? (
      <div className="grid items-start gap-2 md:grid-cols-2">
        {list.map((f) => (
          <FoodCard key={f.id} food={f} photo={foodPhotos.data?.[f.id]?.url} usual={usual(f.id)} favorite={prefMap.get(f.id)?.favorite} pinned={prefMap.get(f.id)?.pinned} onLog={(n) => quickLog(f, n)} onOpen={() => setSheetFood(f)} />
        ))}
      </div>
    ) : <p className="rounded-card border border-dashed border-line px-6 py-8 text-center text-sm text-slate-400">{empty}</p>

  const favorites = visible.filter((f) => prefMap.get(f.id)?.favorite).sort((a, b) => (recent.data?.counts[b.id] ?? 0) - (recent.data?.counts[a.id] ?? 0))
  const recents = (recent.data?.order ?? []).map((id) => byId.get(id)).filter((f): f is Food => Boolean(f) && !prefMap.get(f!.id)?.hidden).slice(0, 30)

  const saveOnline = (o: OnlineFood) => saveFood.mutateAsync({ ...o, brand: o.brand, category: 'Custom', source: 'usda' })
  const online = (term: string) => (
    <OnlineSearch query={term}
      onAdd={async (o) => quickLog(await saveOnline(o))}
      onOpen={async (o) => setSheetFood(await saveOnline(o))} />
  )

  return (
    <div className="space-y-3">
      {/* Search, meal and filters stay put while the list scrolls. */}
      <div className="sticky top-0 z-20 -mx-4 space-y-2 bg-ink px-4 pb-2 pt-safe">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">Add food</h1>
            <p className="text-xs text-slate-400">{friendlyDate(date, today)}. Tap + to log, or the name for details.</p>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" className="py-2" onClick={onDone}>Done</Button>
          </div>
        </header>
        <div className="flex gap-2">
        <div className="relative flex-1">
          <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input type="search" placeholder="Search foods…" aria-label="Search foods" className={`${inputCls} px-10 [&::-webkit-search-cancel-button]:hidden`} value={q} onChange={(e) => setQ(e.target.value)} />
          {q && <button aria-label="Clear search" onClick={() => setQ('')} className="press absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-slate-400"><X size={18} /></button>}
        </div>
          <button aria-label="Say what you ate" onClick={() => setVoice(true)} className="press flex h-11 w-12 shrink-0 items-center justify-center rounded-control bg-accent/15 text-accent"><Mic size={22} /></button>
          <label className="press flex h-11 w-12 shrink-0 cursor-pointer items-center justify-center rounded-control bg-accent/15 text-accent">
            <Camera size={22} />
            <input type="file" accept="image/*" aria-label="Snap your food" className="sr-only"
              onChange={(e) => { setSnap(e.target.files?.[0] ?? null); e.target.value = '' }} />
          </label>
          <button aria-label="Scan barcode" onClick={() => setScan({ busy: false })} className="press flex h-11 w-12 shrink-0 items-center justify-center rounded-control bg-accent/15 text-accent"><ScanBarcode size={22} /></button>
        </div>
        <Segmented label="Meal" options={MEALS} value={meal} onChange={setMeal} />
        {!searched && (
          <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4">
            {TABS.map((t) => (
              <button key={t.id} aria-pressed={tab === t.id} onClick={() => setTab(t.id)}
                className={`press min-h-10 shrink-0 rounded-full px-4 text-sm font-medium ${tab === t.id ? 'bg-slate-100 text-slate-900' : 'bg-raised text-slate-300'}`}>{t.label}</button>
            ))}
          </div>
        )}
      </div>

      {searched ? (
        <div className="space-y-3">
          {grid(searched, 'No match in your foods.')}
          <div className="flex gap-2">
            <Button variant="ghost" className="flex-1 text-sm" onClick={() => setTab('online')}><Search size={16} />Search USDA for "{q}"</Button>
            <Button variant="ghost" className="text-sm" onClick={() => setEditor({ food: null })}><Plus size={16} />New food</Button>
          </div>
          {tab === 'online' && online(q)}
        </div>
      ) : (
        <div key={tab} className="animate-from-right space-y-3">
          {tab === 'quick' && (
            <>
              <p className="text-xs text-slate-500">Suggested for {MEALS.find((m) => m.id === meal)?.label.toLowerCase()} on a {dayType} day. Pinned foods stay first.</p>
              {grid(quick, 'Your pinned, favorite, custom and logged foods show up here. Open any food to pin or favorite it.')}
              <Button variant="ghost" className="w-full" onClick={() => setEditor({ food: null })}><Plus size={18} />New custom food</Button>
            </>
          )}
          {tab === 'favorites' && grid(favorites, 'No favorites yet. Open a food and tap Favorite.')}
          {tab === 'recent' && grid(recents, 'Foods you log will show up here.')}

          {tab === 'presets' && (
            <div className="space-y-2">
              {presets.isLoading && <Skeleton />}
              {(presets.data ?? []).map((p) => {
                const items = p.meal_preset_items.map((i) => ({ food: byId.get(i.food_id), servings: i.servings })).filter((i): i is { food: Food; servings: number } => Boolean(i.food))
                const kcal = items.reduce((s, i) => s + i.food.calories * i.servings, 0)
                const prot = items.reduce((s, i) => s + i.food.protein * i.servings, 0)
                return (
                  <div key={p.id} className="card flex items-center gap-1 pr-2">
                  <button onClick={() => logPreset(p.id, p.name, items)}
                    className="press flex min-w-0 flex-1 items-center gap-3 p-3.5 text-left">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 font-semibold">{p.name}<Thumb url={presetPhotos.data?.[p.id]?.url} name={p.name} /></div>
                      <div className="truncate text-xs text-slate-400">{items.map((i) => `${i.servings !== 1 ? i.servings + '× ' : ''}${i.food.name}`).join(', ')}</div>
                      <div className="mt-1 text-sm tabular-nums text-slate-300"><b className="text-white">{fmt(kcal)}</b> kcal, {fmt(prot, 'protein')}g protein</div>
                    </div>
                    <span className="flex h-12 w-14 shrink-0 items-center justify-center rounded-control bg-accent/15 text-accent"><Plus /></span>
                  </button>
                  <SubjectPhotoButton kind="presets" id={p.id} name={p.name} onResult={showToast} className="h-12 w-10 shrink-0 rounded-control text-slate-400" />
                  </div>
                )
              })}
              {!presets.isLoading && !presets.data?.length && <p className="rounded-card border border-dashed border-line px-6 py-8 text-center text-sm text-slate-400">No saved meals yet. On the Today screen, log a meal and tap "Save meal".</p>}
            </div>
          )}

          {tab === 'dining' && (
            <div className="space-y-3">
              <div className="card p-4 text-sm text-slate-300">
                <p>Check today's menu, then add items you've saved below. Add new items once with the macros from the menu's nutrition info and they'll be here next time.</p>
                <div className="mt-3 flex gap-2">
                  <a href={PSU_MENU_URL} target="_blank" rel="noreferrer" className="press flex min-h-11 flex-1 items-center justify-center gap-2 rounded-control border border-line bg-raised px-3 font-medium">Today's menu<ExternalLink size={15} /></a>
                  <Button className="flex-1 py-2.5" onClick={() => setEditor({ food: null, dining: true })}><Plus size={16} />Dining item</Button>
                </div>
              </div>
              {grid(visible.filter((f) => f.source === 'dining' || f.category === 'Dining Hall'), 'No dining hall items saved yet.')}
            </div>
          )}

          {tab === 'all' && <AllFoods foods={visible} grid={grid} />}

          {tab === 'online' && (
            <p className="py-6 text-center text-sm text-slate-400">Type in the search box above, then tap "Search USDA".</p>
          )}
        </div>
      )}

      <FoodSheet food={sheetFood} pref={sheetFood ? prefMap.get(sheetFood.id) : undefined} meal={meal} usual={sheetFood ? usual(sheetFood.id) : 1}
        onClose={() => setSheetFood(null)}
        onLog={(f, m, s) => log([{ food: f, meal: m, servings: s }], f.name)}
        onEdit={(f) => setEditor({ food: f })} />
      {editor && <FoodEditor open food={editor.food} dining={editor.dining} draft={editor.draft} onClose={() => setEditor(null)} onSaved={editor.draft ? setSheetFood : undefined} />}
      {voice && <VoiceLog date={date} onNotice={showToast} foods={visible} meal={meal} setMeal={setMeal} onClose={() => setVoice(false)} onLog={log} />}
      {snap && <VoiceLog snap={snap} date={date} onNotice={showToast} foods={visible} meal={meal} setMeal={setMeal} onClose={() => setSnap(null)} onLog={log} />}
      {scan && <BarcodeScanner busy={scan.busy} error={scan.error} onCode={found} onClose={() => { scanId.current++; setScan(null) }} />}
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
          <button key={c} onClick={() => setCat(c)} className={`press min-h-10 rounded-full px-3 text-xs ${active === c ? 'bg-slate-100 text-slate-900' : 'bg-slate-900 text-slate-300'}`}>{c}</button>
        ))}
      </div>
      {grid(foods.filter((f) => f.category === active), 'Nothing here.')}
    </div>
  )
}

function OnlineSearch({ query, onAdd, onOpen }: { query: string; onAdd: (f: OnlineFood) => void; onOpen: (f: OnlineFood) => void }) {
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
  if (state.loading) return <Skeleton rows={5} className="h-14" />
  if (state.error) return <p className="text-center text-sm text-rose-300">Search failed: {state.error}. Is the food-search function deployed?</p>
  return (
    <div className="card divide-y divide-line overflow-hidden empty:hidden">
      {state.results.map((r) => (
        <div key={r.external_id} className="flex items-center">
          <button onClick={() => onOpen(r)} className="press min-w-0 flex-1 px-3 py-2 text-left">
            <div className="truncate text-sm font-medium">{r.name}</div>
            <div className="truncate text-xs text-slate-400">{r.serving_size} {r.serving_unit}{r.brand ? `, ${r.brand}` : ''}</div>
            <div className="flex gap-2 text-xs text-slate-400"><b className="tabular-nums text-white">{fmt(r.calories)} kcal</b><Macros {...r} /></div>
          </button>
          <button onClick={() => onAdd(r)} aria-label={`Add ${r.name}`} className="press mr-1.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-control bg-accent/15 text-accent"><Plus /></button>
        </div>
      ))}
      {state.q && !state.results.length && <p className="p-4 text-center text-sm text-slate-400">No USDA results.</p>}
    </div>
  )
}
