import { useEffect, useState } from 'react'
import { Copy, Eye, EyeOff, Pencil, Pin, PinOff, Star, Trash2 } from 'lucide-react'
import { useArchiveFood, useRecent, useSetPref } from '../lib/api'
import { friendlyDate, useToday } from '../lib/dates'
import { fmt, MACRO_KEYS, MACRO_LABEL } from '../lib/macros'
import { MEALS, type Food, type FoodPref, type Meal } from '../lib/types'
import { MACRO_STYLE } from './MacroBar'
import { SubjectPhotoPanel } from './SubjectPhoto'
import { Button, inputCls, Segmented, Sheet, Stepper } from './ui'

export function FoodSheet({ food, pref, meal, usual = 1, onClose, onLog, onEdit }: {
  food: Food | null; pref?: FoodPref; meal: Meal; usual?: number
  onClose: () => void
  onLog: (food: Food, meal: Meal, servings: number) => void
  onEdit: (food: Food) => void
}) {
  const [servings, setServings] = useState(usual)
  const [m, setM] = useState<Meal>(meal)
  const setPref = useSetPref()
  const archive = useArchiveFood()
  const recent = useRecent()
  const today = useToday()
  useEffect(() => { setServings(usual); setM(meal) }, [food?.id, meal, usual])
  if (!food) return null
  // Rows are newest first.
  const last = recent.data?.rows.find((r) => r.food_id === food.id)
  const had = last && `You've had this before. Last: ${friendlyDate(last.log_date, today)}, ${MEALS.find((x) => x.id === last.meal)?.label.toLowerCase()}.`
  const p: FoodPref = pref ?? { food_id: food.id, favorite: false, pinned: false, sort_order: 0, hidden: false }
  const toggle = (k: 'favorite' | 'pinned' | 'hidden') =>
    setPref.mutate({ ...p, [k]: !p[k], sort_order: k === 'pinned' && !p.pinned ? Date.now() % 1_000_000_000 : p.sort_order })
  // Foods measured in grams or ml can be typed as an amount instead of servings.
  const metric = /^(g|ml)\b/i.exec(food.serving_unit)?.[1].toLowerCase()

  return (
    <Sheet open onClose={onClose} title={food.name}>
      <p className="-mt-3 mb-4 text-sm text-slate-400">{food.serving_size} {food.serving_unit} per serving{food.brand ? `, ${food.brand}` : ''}</p>
      <SubjectPhotoPanel kind="foods" id={food.id} name={food.name} note={had} />
      <div className="mb-4 grid grid-cols-4 gap-2 text-center">
        {MACRO_KEYS.map((k) => (
          <div key={k} className="rounded-control bg-raised p-2">
            <div className="text-xl font-bold tabular-nums">{fmt(food[k] * servings, k)}</div>
            <div className={`text-xs ${MACRO_STYLE[k].text}`}>{k === 'calories' ? 'kcal' : MACRO_LABEL[k]}</div>
          </div>
        ))}
      </div>
      <div className="mb-3"><Stepper value={servings} onChange={setServings} /></div>
      {metric && (
        <label className="mb-3 flex items-center gap-3 text-sm text-slate-400">
          <span className="shrink-0">Or amount in {metric}</span>
          <input type="number" inputMode="decimal" step="any" min={0} className={inputCls}
            value={Math.round(servings * food.serving_size * 10) / 10}
            onChange={(e) => { const v = parseFloat(e.target.value); if (v > 0) setServings(Math.min(100, Math.round((v / food.serving_size) * 100) / 100)) }} />
        </label>
      )}
      <div className="mb-4"><Segmented label="Meal" options={MEALS} value={m} onChange={setM} /></div>
      <Button className="w-full text-lg" disabled={!(servings > 0)} onClick={() => { onLog(food, m, servings); onClose() }}>Add to {MEALS.find((x) => x.id === m)?.label}</Button>
      <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
        <Button variant="ghost" onClick={() => toggle('favorite')}><Star size={16} className={p.favorite ? 'fill-carbs text-carbs' : ''} />{p.favorite ? 'Favorited' : 'Favorite'}</Button>
        <Button variant="ghost" onClick={() => toggle('pinned')}>{p.pinned ? <><PinOff size={16} />Unpin</> : <><Pin size={16} />Pin to top</>}</Button>
        <Button variant="ghost" onClick={() => { onEdit(food); onClose() }}>{food.user_id ? <><Pencil size={16} />Edit food</> : <><Copy size={16} />Edit a copy</>}</Button>
        {food.user_id
          ? <Button variant="danger" onClick={() => { if (confirm(`Delete ${food.name}? Past log entries stay.`)) { archive.mutate(food.id); onClose() } }}><Trash2 size={16} />Delete food</Button>
          : <Button variant="ghost" onClick={() => { toggle('hidden'); onClose() }}>{p.hidden ? <><Eye size={16} />Show in list</> : <><EyeOff size={16} />Hide from list</>}</Button>}
      </div>
    </Sheet>
  )
}
