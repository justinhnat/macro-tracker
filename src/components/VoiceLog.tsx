import { useState } from 'react'
import { LoaderCircle, Mic, X } from 'lucide-react'
import { useSaveFood } from '../lib/api'
import { fmt } from '../lib/macros'
import { MEALS, type Food, type Meal } from '../lib/types'
import { readMeal, type VoiceItem } from '../lib/voice'
import { Button, inputCls, Segmented, Sheet } from './ui'

const FIELDS = [['calories', 'kcal'], ['protein', 'Protein'], ['carbs', 'Carbs'], ['fat', 'Fat']] as const

/** Say what you ate (with the keyboard's mic), check the list, then add it. */
export function VoiceLog({ foods, meal, setMeal, onClose, onLog }: {
  foods: Food[]; meal: Meal; setMeal: (m: Meal) => void; onClose: () => void
  onLog: (items: { food: Food; meal: Meal; servings: number }[], label: string) => void
}) {
  const [text, setText] = useState('')
  const [items, setItems] = useState<VoiceItem[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const saveFood = useSaveFood()

  async function run(work: () => Promise<void>) {
    setBusy(true)
    setError('')
    try { await work() } catch (e) { setError((e as Error).message) }
    setBusy(false)
  }

  const find = () => run(async () => {
    const found = await readMeal(text, foods)
    if (!found.length) throw new Error("I didn't catch any food in that. Try naming what you ate.")
    setItems(found)
  })

  // An estimate becomes one of your foods, so next time it uses the same numbers.
  const add = () => run(async () => {
    const rows = []
    for (const i of items!) {
      const food = i.food ?? await saveFood.mutateAsync({
        name: i.name, brand: null, category: 'Custom', serving_size: i.quantity, serving_unit: i.unit,
        calories: i.calories, protein: i.protein, carbs: i.carbs, fat: i.fat, source: 'custom',
        external_id: `voice:${[i.name, i.quantity, i.unit, i.calories, i.protein, i.carbs, i.fat].join('|').toLowerCase()}`,
      })
      rows.push({ food, meal, servings: i.servings })
    }
    onLog(rows, rows.length === 1 ? rows[0].food.name : `${rows.length} foods`)
    onClose()
  })

  const change = (key: number, patch: Partial<VoiceItem>) => setItems((list) => list!.map((i) => (i.key === key ? { ...i, ...patch } : i)))
  const remove = (key: number) => setItems((list) => (list!.length > 1 ? list!.filter((i) => i.key !== key) : null))
  const total = (k: 'calories' | 'protein') => (items ?? []).reduce((s, i) => s + (i.food ? i.food[k] : i[k]) * i.servings, 0)

  return (
    <Sheet open onClose={onClose} title="Say what you ate">
      <div className="space-y-3 pb-3">
        {!items ? (
          <>
            <p className="flex items-center gap-2 text-sm text-slate-400"><Mic size={18} className="shrink-0 text-accent" />Tap the mic on your keyboard and talk. Include amounts.</p>
            <textarea autoFocus rows={4} maxLength={600} aria-label="What you ate" className={inputCls} value={text} onChange={(e) => setText(e.target.value)}
              placeholder="Two eggs, toast with butter and two almond butter cookies with frosting" />
            <Button className="w-full" disabled={busy || text.trim().length < 2} onClick={find}>
              {busy && <LoaderCircle size={18} className="animate-spin" />}{busy ? 'Working it out…' : 'Find macros'}
            </Button>
          </>
        ) : (
          <>
            {items.map((i) => (
              <div key={i.key} className="card space-y-2 p-3">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold">{i.food?.name ?? i.name}</div>
                    <div className="text-xs text-slate-400">{i.food ? `Your saved food: ${i.food.serving_size} ${i.food.serving_unit} per serving` : `Estimate for ${i.quantity} ${i.unit}`}</div>
                  </div>
                  <button aria-label={`Remove ${i.food?.name ?? i.name}`} onClick={() => remove(i.key)} className="press flex h-9 w-9 shrink-0 items-center justify-center text-slate-400"><X size={18} /></button>
                </div>
                {i.food ? (
                  <label className="flex items-center gap-2 text-sm">Servings
                    <input type="number" inputMode="decimal" min="0.1" step="0.1" className={`${inputCls} !w-24`} value={i.servings || ''} onChange={(e) => change(i.key, { servings: Math.max(0, Number(e.target.value)) })} />
                    <span className="text-slate-400">{fmt(i.food.calories * i.servings)} kcal, {fmt(i.food.protein * i.servings, 'protein')}g protein</span>
                  </label>
                ) : (
                  <div className="grid grid-cols-4 gap-2">
                    {FIELDS.map(([k, label]) => (
                      <label key={k} className="text-xs text-slate-400">{label}
                        <input type="number" inputMode="decimal" min="0" className={`${inputCls} px-2`} value={i[k]} onChange={(e) => change(i.key, { [k]: Math.max(0, Number(e.target.value)) })} />
                      </label>
                    ))}
                  </div>
                )}
              </div>
            ))}
            <p className="text-sm text-slate-300">Total: <b>{fmt(total('calories'))}</b> kcal, <b>{fmt(total('protein'), 'protein')}g</b> protein</p>
            <Segmented label="Meal for these foods" options={MEALS} value={meal} onChange={setMeal} />
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setItems(null)}>Back</Button>
              <Button className="flex-1" disabled={busy || items.some((i) => !i.servings)} onClick={add}>{busy ? 'Adding…' : 'Add to log'}</Button>
            </div>
          </>
        )}
        {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      </div>
    </Sheet>
  )
}
