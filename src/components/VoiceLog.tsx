import { useEffect, useState } from 'react'
import { Camera, LoaderCircle, Mic, X } from 'lucide-react'
import { useSaveFood } from '../lib/api'
import { fmt } from '../lib/macros'
import { shrink, useAddPhoto } from '../lib/photos'
import { MEALS, type Food, type Meal } from '../lib/types'
import { readMeal, type VoiceItem } from '../lib/voice'
import { Button, inputCls, Segmented, Sheet } from './ui'

const FIELDS = [['calories', 'kcal'], ['protein', 'Protein'], ['carbs', 'Carbs'], ['fat', 'Fat']] as const

const toBase64 = (blob: Blob) => new Promise<string>((done, fail) => {
  const reader = new FileReader()
  reader.onload = () => done(String(reader.result).split(',')[1])
  reader.onerror = () => fail(new Error("Couldn't read that photo."))
  reader.readAsDataURL(blob)
})

/**
 * Say what you ate (with the keyboard's mic), or pass `snap` to read a photo of it instead,
 * with optional notes. Either way you check the list before adding it.
 * A photo is only used to read the food, unless you choose to keep it with the meal.
 */
export function VoiceLog({ snap, date, foods, meal, setMeal, onClose, onLog, onNotice }: {
  snap?: File; date: string; onNotice: (message: string) => void
  foods: Food[]; meal: Meal; setMeal: (m: Meal) => void; onClose: () => void
  onLog: (items: { food: Food; meal: Meal; servings: number }[], label: string) => void
}) {
  const [text, setText] = useState('')
  const [items, setItems] = useState<VoiceItem[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const saveFood = useSaveFood()
  const addPhoto = useAddPhoto()
  const [photo, setPhoto] = useState<File | null>(snap ?? null)
  const [keep, setKeep] = useState(false)
  const [preview, setPreview] = useState('')
  useEffect(() => {
    if (!photo) return setPreview('')
    const url = URL.createObjectURL(photo)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])

  async function run(work: () => Promise<void>) {
    setBusy(true)
    setError('')
    try { await work() } catch (e) { setError((e as Error).message) }
    setBusy(false)
  }

  const find = () => run(async () => {
    const found = await readMeal(text.trim(), foods, photo ? await toBase64(await shrink(photo)) : undefined)
    if (!found.length) throw new Error(photo ? "I couldn't spot any food in that photo. Try another, or type what it is." : "I didn't catch any food in that. Try naming what you ate.")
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
    if (photo && keep) addPhoto.mutateAsync({ date, meal, file: photo }).catch(() => onNotice("Food added, but the photo didn't save."))
    onClose()
  })

  const change = (key: number, patch: Partial<VoiceItem>) => setItems((list) => list!.map((i) => (i.key === key ? { ...i, ...patch } : i)))
  const remove = (key: number) => setItems((list) => (list!.length > 1 ? list!.filter((i) => i.key !== key) : null))
  const total = (k: 'calories' | 'protein') => (items ?? []).reduce((s, i) => s + (i.food ? i.food[k] : i[k]) * i.servings, 0)

  return (
    <Sheet open onClose={onClose} title={snap ? 'Snap your food' : 'Say what you ate'}>
      <div className="space-y-3 pb-3">
        {!items ? (
          <>
            {!snap ? null : preview ? (
              <div className="relative">
                <img src={preview} alt="Photo to scan" className="max-h-56 w-full rounded-card object-cover" />
                <button aria-label="Remove photo" onClick={() => setPhoto(null)} className="press absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white"><X size={18} /></button>
              </div>
            ) : (
              <label className="press flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-control bg-accent/15 font-semibold text-accent">
                <Camera size={20} />Take or choose a photo
                <input type="file" accept="image/*" aria-label="Take or choose a photo" className="sr-only"
                  onChange={(e) => { setPhoto(e.target.files?.[0] ?? null); setError(''); e.target.value = '' }} />
              </label>
            )}
            <p className="flex items-center gap-2 text-sm text-slate-400"><Mic size={18} className="shrink-0 text-accent" />{snap ? 'Notes are optional: amounts, or anything hidden like oil or butter.' : 'Tap the mic on your keyboard and talk. Include amounts.'}</p>
            <textarea autoFocus={!snap} rows={3} maxLength={600} aria-label={snap ? 'Notes about your food' : 'What you ate'} className={inputCls} value={text} onChange={(e) => setText(e.target.value)}
              placeholder={snap ? 'About 6 oz chicken, cooked in butter' : 'Two eggs, toast with butter and two almond butter cookies with frosting'} />
            <Button className="w-full" disabled={busy || (snap ? !photo : text.trim().length < 2)} onClick={find}>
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
            {photo && (
              <label className="flex min-h-11 items-center gap-3 text-sm">
                <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} className="h-5 w-5 accent-[var(--color-accent)]" />
                Keep this photo with the meal
              </label>
            )}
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
