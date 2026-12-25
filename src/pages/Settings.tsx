import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, Dumbbell, LogOut, Moon, Plus, Trash2, X } from 'lucide-react'
import { ThemePicker } from '../components/ThemePicker'
import { CelebrationSettings } from '../components/CelebrationSettings'
import { liquidOn, rainbowOn, setLiquid, setRainbow } from '../lib/celebrate'
import { FoodEditor } from '../components/FoodEditor'
import { Button, Collapse, Field, inputCls, Skeleton } from '../components/ui'
import { useArchiveFood, useDeletePreset, useFoods, useGoals, usePrefs, usePresets, useProfile, useSaveGoals, useSavePreset, useSaveProfile, useSetPref } from '../lib/api'
import { supabase } from '../lib/supabase'
import type { DayType, Food, Goal, Preset } from '../lib/types'

export function Settings({ email }: { email?: string }) {
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">Settings</h1>
      <GoalsSection />
      <ThemePicker />
      <CelebrationSettings />
      <PinnedSection />
      <PresetsSection />
      <MyFoodsSection />
      <EasterEggs />
      <section className="space-y-2">
        <h2 className="font-semibold">Account</h2>
        <p className="text-sm text-slate-400">Signed in as {email}</p>
        <Button variant="ghost" className="w-full" onClick={() => supabase.auth.signOut()}><LogOut size={16} />Sign out</Button>
        <p className="pt-2 text-xs text-slate-500">Install: on iPhone open this site in Safari → Share → Add to Home Screen. On Android Chrome → ⋮ → Install app.</p>
      </section>
    </div>
  )
}

function GoalsSection() {
  const goals = useGoals()
  const profile = useProfile()
  const saveGoals = useSaveGoals()
  const saveProfile = useSaveProfile()
  const [draft, setDraft] = useState<Record<DayType, Goal> | null>(null)
  const [tol, setTol] = useState(5)
  const [def, setDef] = useState<DayType>('rest')
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (goals.data?.lifting && goals.data?.rest && !draft) setDraft({ lifting: goals.data.lifting, rest: goals.data.rest })
  }, [goals.data, draft])
  useEffect(() => { if (profile.data) { setTol(profile.data.tolerance_pct); setDef(profile.data.default_day_type) } }, [profile.data])
  if (!draft || !profile.data) return <Skeleton rows={2} className="h-40" />

  const set = (t: DayType, k: keyof Goal, v: number) => setDraft({ ...draft, [t]: { ...draft[t], [k]: v } })
  async function save() {
    await saveGoals.mutateAsync([draft!.lifting, draft!.rest])
    await saveProfile.mutateAsync({ ...profile.data!, tolerance_pct: tol, default_day_type: def })
    setSaved(true); setTimeout(() => setSaved(false), 2000)
  }

  return (
    <section className="space-y-4">
      <h2 className="font-semibold">Daily goals</h2>
      {(['lifting', 'rest'] as const).map((t) => {
        const g = draft[t]
        const fromMacros = Math.round(g.protein * 4 + g.carbs * 4 + g.fat * 9)
        return (
          <div key={t} className="card space-y-3 p-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold">{t === 'lifting' ? <><Dumbbell size={16} className="text-accent" />Lifting day</> : <><Moon size={16} className="text-accent" />Rest day</>}</h3>
            <div className="grid grid-cols-2 gap-3">
              {(['calories', 'protein', 'carbs', 'fat'] as const).map((k) => (
                <Field key={k} label={k === 'calories' ? 'Calories' : `${k[0].toUpperCase() + k.slice(1)} (g)`}>
                  <input type="number" inputMode="decimal" min={0} className={inputCls} value={g[k]} onChange={(e) => set(t, k, parseFloat(e.target.value) || 0)} />
                </Field>
              ))}
            </div>
            {Math.abs(fromMacros - g.calories) > 50 && (
              <button className="text-xs text-accent underline" onClick={() => set(t, 'calories', fromMacros)}>Macros add up to {fromMacros} kcal. Use that?</button>
            )}
          </div>
        )
      })}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Counts as hit within ±%">
          <input type="number" inputMode="decimal" min={0} max={50} className={inputCls} value={tol} onChange={(e) => setTol(parseFloat(e.target.value) || 0)} />
        </Field>
        <Field label="New days start as">
          <select className={inputCls} value={def} onChange={(e) => setDef(e.target.value as DayType)}>
            <option value="rest">Rest day</option><option value="lifting">Lifting day</option>
          </select>
        </Field>
      </div>
      <p className="text-xs text-slate-500">Protein counts as a minimum, so going over still shows as hit.</p>
      <Button className="w-full" onClick={save} disabled={saveGoals.isPending}>{saved ? 'Saved' : 'Save goals'}</Button>
    </section>
  )
}

function PinnedSection() {
  const prefs = usePrefs()
  const foods = useFoods()
  const setPref = useSetPref()
  const byId = useMemo(() => new Map((foods.data ?? []).map((f) => [f.id, f])), [foods.data])
  const pinned = (prefs.data ?? []).filter((p) => p.pinned && byId.has(p.food_id)).sort((a, b) => a.sort_order - b.sort_order)
  if (!pinned.length) return null
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir
    if (j < 0 || j >= pinned.length) return
    const order = [...pinned];[order[i], order[j]] = [order[j], order[i]]
    order.forEach((p, idx) => { if (p.sort_order !== idx) setPref.mutate({ ...p, sort_order: idx }) })
  }
  return (
    <section className="space-y-2">
      <h2 className="font-semibold">Pinned foods order</h2>
      <p className="text-xs text-slate-400">These show first when you add food.</p>
      {pinned.map((p, i) => (
        <div key={p.food_id} className="card flex items-center gap-2 px-3 py-2">
          <span className="flex-1 truncate">{byId.get(p.food_id)?.name}</span>
          <button className="press flex h-11 w-11 items-center justify-center rounded-control bg-raised" onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp size={16} /></button>
          <button className="press flex h-11 w-11 items-center justify-center rounded-control bg-raised" onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown size={16} /></button>
          <button className="press flex h-11 w-11 items-center justify-center rounded-control bg-raised text-slate-400" onClick={() => setPref.mutate({ ...p, pinned: false })} aria-label="Unpin"><X size={16} /></button>
        </div>
      ))}
    </section>
  )
}

function PresetsSection() {
  const presets = usePresets()
  const foods = useFoods()
  const del = useDeletePreset()
  const save = useSavePreset()
  const byId = useMemo(() => new Map((foods.data ?? []).map((f) => [f.id, f])), [foods.data])
  const [open, setOpen] = useState<string | null>(null)
  if (!presets.data?.length) return null

  const changeServings = (p: Preset, itemId: string, servings: number) =>
    save.mutate({ id: p.id, name: p.name, default_meal: p.default_meal,
      items: p.meal_preset_items.filter((i) => servings > 0 || i.id !== itemId).map((i) => ({ food_id: i.food_id, servings: i.id === itemId ? servings : i.servings })) })

  return (
    <section className="space-y-2">
      <h2 className="font-semibold">Saved meals</h2>
      {presets.data.map((p) => (
        <div key={p.id} className="card">
          <button className="press flex min-h-12 w-full items-center justify-between px-3 text-left" aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? null : p.id)}>
            <span className="font-medium">{p.name}</span><ChevronDown size={18} className={`text-slate-400 transition-transform ${open === p.id ? 'rotate-180' : ''}`} />
          </button>
          <Collapse open={open === p.id}>
            <div className="space-y-2 border-t border-line p-3">
              {p.meal_preset_items.map((i) => (
                <div key={i.id} className="flex items-center gap-2 text-sm">
                  <span className="flex-1 truncate">{byId.get(i.food_id)?.name ?? 'Deleted food'}</span>
                  <input type="number" inputMode="decimal" step="any" min={0} className={`${inputCls} w-20 py-1.5`} defaultValue={i.servings}
                    onBlur={(e) => { const v = parseFloat(e.target.value); if (!Number.isNaN(v) && v !== i.servings) changeServings(p, i.id, v) }} />
                  <span className="text-xs text-slate-500">×</span>
                </div>
              ))}
              <p className="text-xs text-slate-500">Set servings to 0 to remove an item.</p>
              <div className="flex gap-2">
                <Button variant="ghost" className="flex-1 py-2 text-sm" onClick={() => { const n = prompt('Rename meal', p.name); if (n) save.mutate({ id: p.id, name: n, default_meal: p.default_meal, items: p.meal_preset_items.map((i) => ({ food_id: i.food_id, servings: i.servings })) }) }}>Rename</Button>
                <Button variant="danger" className="flex-1 py-2 text-sm" onClick={() => { if (confirm(`Delete "${p.name}"?`)) del.mutate(p.id) }}>Delete</Button>
              </div>
            </div>
          </Collapse>
        </div>
      ))}
    </section>
  )
}

function MyFoodsSection() {
  const foods = useFoods()
  const archive = useArchiveFood()
  const [editing, setEditing] = useState<Food | null | undefined>(undefined)
  const mine = (foods.data ?? []).filter((f) => f.user_id)
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">My foods ({mine.length})</h2>
        <button className="press flex min-h-11 items-center gap-1 px-2 text-sm font-semibold text-accent" onClick={() => setEditing(null)}><Plus size={16} />New</button>
      </div>
      {mine.map((f) => (
        <div key={f.id} className="card flex items-center gap-2 px-3 py-2">
          <button className="min-w-0 flex-1 text-left" onClick={() => setEditing(f)}>
            <div className="truncate text-sm font-medium">{f.name}</div>
            <div className="text-xs text-slate-400">{f.serving_size} {f.serving_unit} · {Math.round(f.calories)} kcal · {f.protein}P {f.carbs}C {f.fat}F</div>
          </button>
          <button className="press flex h-11 w-11 items-center justify-center rounded-control bg-raised text-slate-400" aria-label={`Delete ${f.name}`} onClick={() => { if (confirm(`Delete ${f.name}? Past log entries stay.`)) archive.mutate(f.id) }}><Trash2 size={16} /></button>
        </div>
      ))}
      {editing !== undefined && <FoodEditor open food={editing} onClose={() => setEditing(undefined)} />}
    </section>
  )
}

function Switch({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button role="switch" aria-checked={on} onClick={() => onChange(!on)} className="press flex min-h-11 w-full items-center justify-between gap-3 text-left text-sm font-semibold">
      {label}
      <span className={`flex h-7 w-12 shrink-0 rounded-full p-1 transition-colors ${on ? 'bg-accent' : 'bg-slate-600'}`}>
        <span className={`h-5 w-5 rounded-full bg-white transition-transform ${on ? 'translate-x-5' : ''}`} />
      </span>
    </button>
  )
}

function EasterEggs() {
  const [rainbow, setOn] = useState(rainbowOn)
  const [liquid, setLiquidState] = useState(liquidOn)
  return (
    <section className="card space-y-2 p-4">
        <h2 className="font-semibold">Easter eggs</h2>
        <p className="text-sm text-slate-300"><b>Flame dance:</b> go to History and tap the streak flame 5 times fast.</p>
        <p className="text-sm text-slate-300"><b>Rainbow wave:</b> hit your protein, carbs and fat targets on the same day, then open Today. That day keeps its rainbow bars.</p>
        <p className="text-sm text-slate-300"><b>Heavy lifting:</b> on Today, switch to Lifting and watch the dumbbell.</p>
        <p className="text-sm text-slate-300"><b>Liquid bars:</b> on Today, press the filled part of a protein, carbs or fat bar and drag sideways. It's just for fun and changes nothing.</p>
        <Switch label="Rainbow bars on perfect days" on={rainbow} onChange={(v) => { setRainbow(v); setOn(v) }} />
        <Switch label="Liquid bars" on={liquid} onChange={(v) => { setLiquid(v); setLiquidState(v) }} />
      </section>
  )
}
