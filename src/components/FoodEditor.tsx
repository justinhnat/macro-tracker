import { useState } from 'react'
import { useSaveFood, type FoodInput } from '../lib/api'
import type { Food } from '../lib/types'
import { Button, Field, inputCls, Sheet } from './ui'

const CATEGORIES = ['Custom', 'Dining Hall', 'Meat & Fish', 'Dairy & Eggs', 'Protein Products', 'Plant Protein', 'Grains & Starches', 'Fruit', 'Vegetables', 'Nuts & Seeds', 'Oils & Condiments', 'Meals', 'Snacks', 'Drinks']

export function FoodEditor({ open, onClose, food, dining = false, draft, onSaved }: {
  open: boolean; onClose: () => void; food?: Food | null; dining?: boolean; draft?: FoodInput; onSaved?: (f: Food) => void
}) {
  const isOwn = food?.user_id != null
  const [form, setForm] = useState<FoodInput>(() => ({
    name: food?.name ?? '', brand: food?.brand ?? null,
    category: food?.category ?? (dining ? 'Dining Hall' : 'Custom'),
    serving_size: food?.serving_size ?? 1, serving_unit: food?.serving_unit ?? 'serving',
    calories: food?.calories ?? 0, protein: food?.protein ?? 0, carbs: food?.carbs ?? 0, fat: food?.fat ?? 0,
    ...draft,
  }))
  const save = useSaveFood()
  const set = <K extends keyof FoodInput>(k: K, v: FoodInput[K]) => setForm((f) => ({ ...f, [k]: v }))
  const numInput = (k: 'serving_size' | 'calories' | 'protein' | 'carbs' | 'fat') => (
    <input type="number" inputMode="decimal" step="any" min={0} className={inputCls}
      value={Number.isNaN(form[k]) ? '' : form[k]} onChange={(e) => set(k, parseFloat(e.target.value))} />
  )
  const estCals = Math.round((form.protein || 0) * 4 + (form.carbs || 0) * 4 + (form.fat || 0) * 9)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const clean = { ...form, serving_size: form.serving_size || 1, calories: form.calories || 0, protein: form.protein || 0, carbs: form.carbs || 0, fat: form.fat || 0 }
    // Editing a shared starter food saves your own copy instead.
    const payload: FoodInput = isOwn
      ? { ...clean, id: food!.id }
      : { ...clean, source: dining || clean.category === 'Dining Hall' ? 'dining' : 'custom' }
    const saved = await save.mutateAsync(payload)
    onSaved?.(saved)
    onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title={food ? (isOwn ? 'Edit food' : 'Save a copy to edit') : dining ? 'Add dining hall item' : 'New food'}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Name"><input required autoFocus className={inputCls} value={form.name} onChange={(e) => set('name', e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Serving size">{numInput('serving_size')}</Field>
          <Field label="Unit"><input className={inputCls} value={form.serving_unit} onChange={(e) => set('serving_unit', e.target.value)} placeholder="g, cup, slice…" /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Calories">{numInput('calories')}</Field>
          <Field label="Protein (g)">{numInput('protein')}</Field>
          <Field label="Carbs (g)">{numInput('carbs')}</Field>
          <Field label="Fat (g)">{numInput('fat')}</Field>
        </div>
        {estCals > 0 && Math.abs(estCals - (form.calories || 0)) > 25 && (
          <button type="button" className="text-xs min-h-11 text-accent underline" onClick={() => set('calories', estCals)}>
            Macros add up to about {estCals} kcal. Use that?
          </button>
        )}
        <Field label="Category">
          <select className={inputCls} value={form.category} onChange={(e) => set('category', e.target.value)}>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        {save.error && <p className="text-sm text-rose-300">{save.error.message}</p>}
        <div className="flex gap-2 pt-2">
          <Button type="button" variant="ghost" className="flex-1" onClick={onClose}>Cancel</Button>
          <Button type="submit" className="flex-1" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</Button>
        </div>
      </form>
    </Sheet>
  )
}
