import { useEffect, useState } from 'react'
import { useArchiveFood, useSetPref } from '../lib/api'
import { fmt } from '../lib/macros'
import { MEALS, type Food, type FoodPref, type Meal } from '../lib/types'
import { Button, Sheet, Stepper } from './ui'

export function FoodSheet({ food, pref, meal, onClose, onLog, onEdit }: {
  food: Food | null; pref?: FoodPref; meal: Meal
  onClose: () => void
  onLog: (food: Food, meal: Meal, servings: number) => void
  onEdit: (food: Food) => void
}) {
  const [servings, setServings] = useState(1)
  const [m, setM] = useState<Meal>(meal)
  const setPref = useSetPref()
  const archive = useArchiveFood()
  useEffect(() => { setServings(1); setM(meal) }, [food?.id, meal])
  if (!food) return null
  const p: FoodPref = pref ?? { food_id: food.id, favorite: false, pinned: false, sort_order: 0, hidden: false }
  const toggle = (k: 'favorite' | 'pinned' | 'hidden') =>
    setPref.mutate({ ...p, [k]: !p[k], sort_order: k === 'pinned' && !p.pinned ? Date.now() % 1_000_000_000 : p.sort_order })

  return (
    <Sheet open onClose={onClose} title={food.name}>
      <p className="-mt-3 mb-4 text-sm text-slate-400">{food.serving_size} {food.serving_unit} per serving{food.brand ? ` · ${food.brand}` : ''}</p>
      <div className="mb-4 grid grid-cols-4 gap-2 text-center">
        {(['calories', 'protein', 'carbs', 'fat'] as const).map((k) => (
          <div key={k} className="rounded-xl bg-slate-800 p-2">
            <div className="text-lg font-bold tabular-nums">{fmt(food[k] * servings, k)}</div>
            <div className="text-[11px] uppercase text-slate-400">{k === 'calories' ? 'kcal' : k}</div>
          </div>
        ))}
      </div>
      <div className="mb-4"><Stepper value={servings} onChange={setServings} /></div>
      <div className="mb-5 flex gap-2 overflow-x-auto">
        {MEALS.map((x) => (
          <button key={x.id} onClick={() => setM(x.id)} className={`rounded-full px-3 py-1.5 text-sm ${m === x.id ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>{x.label}</button>
        ))}
      </div>
      <Button className="w-full text-lg" onClick={() => { onLog(food, m, servings); onClose() }}>Add to {MEALS.find((x) => x.id === m)?.label}</Button>
      <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
        <Button variant="ghost" onClick={() => toggle('favorite')}>{p.favorite ? '★ Favorited' : '☆ Favorite'}</Button>
        <Button variant="ghost" onClick={() => toggle('pinned')}>{p.pinned ? '📌 Unpin' : '📌 Pin to top'}</Button>
        <Button variant="ghost" onClick={() => { onEdit(food); onClose() }}>{food.user_id ? 'Edit food' : 'Edit a copy'}</Button>
        {food.user_id
          ? <Button variant="danger" onClick={() => { if (confirm(`Delete ${food.name}? Past log entries stay.`)) { archive.mutate(food.id); onClose() } }}>Delete food</Button>
          : <Button variant="ghost" onClick={() => { toggle('hidden'); onClose() }}>{p.hidden ? 'Show in list' : 'Hide from list'}</Button>}
      </div>
    </Sheet>
  )
}
