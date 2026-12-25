import { useEffect, useRef, useState } from 'react'
import { Check, Pin, Plus, Star } from 'lucide-react'
import { fmt } from '../lib/macros'
import type { Food } from '../lib/types'
import { Macros } from './MacroBar'
import { Thumb } from './SubjectPhoto'
import { Collapse, SERVING_PRESETS } from './ui'

export function FoodCard({ food, favorite, pinned, usual = 1, photo, onLog, onOpen }: {
  food: Food; favorite?: boolean; pinned?: boolean; usual?: number; photo?: string
  onLog: (servings: number) => void
  onOpen: () => void
}) {
  const [picked, setPicked] = useState<number | null>(null)
  const [open, setOpen] = useState(false)
  const [done, setDone] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const servings = picked ?? usual

  function add() {
    onLog(servings)
    setOpen(false)
    setDone(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setDone(false), 900)
  }

  return (
    <div className="card overflow-hidden">
      <div className="flex items-stretch gap-1 p-1.5">
        <button onClick={onOpen} className="press flex min-w-0 flex-1 items-center gap-2.5 rounded-control p-2 text-left">
          <div className="min-w-0 flex-1">
          <div className="flex items-start gap-1.5">
            {pinned && <Pin size={13} className="mt-1 shrink-0 fill-accent text-accent" aria-label="Pinned" />}
            {favorite && <Star size={13} className="mt-1 shrink-0 fill-carbs text-carbs" aria-label="Favorite" />}
            <span className="line-clamp-2 font-semibold leading-snug">{food.name}</span>
            <Thumb url={photo} name={food.name} />
          </div>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3 text-xs text-slate-400">
            <Macros big protein={food.protein * servings} carbs={food.carbs * servings} fat={food.fat * servings} />
            <span className="tabular-nums text-slate-500">{fmt(food.calories * servings)} kcal</span>
          </div>
          </div>
        </button>
        <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={`Change amount of ${food.name}`}
          className={`press my-1 min-w-12 shrink-0 rounded-control px-2 text-sm font-semibold tabular-nums ${open ? 'bg-accent/20 text-accent' : 'bg-raised text-slate-300'}`}>
          {servings}×
        </button>
        <button onClick={add} aria-label={`Add ${food.name}`}
          className={`press my-1 flex w-14 shrink-0 items-center justify-center rounded-control ${done ? 'bg-accent text-slate-950' : 'bg-accent/15 text-accent'}`}>
          {done ? <Check size={24} strokeWidth={3} className="animate-pop" /> : <Plus size={24} strokeWidth={2.5} />}
        </button>
      </div>
      <Collapse open={open}>
        <div className="border-t border-line p-2.5">
          <div className="mb-1.5 text-xs text-slate-400">1 serving is {food.serving_size} {food.serving_unit}</div>
          <div className="grid grid-cols-4 gap-1.5">
            {SERVING_PRESETS.map((q) => (
              <button key={q} onClick={() => { setPicked(q); setOpen(false) }}
                className={`press min-h-11 rounded-control text-sm font-semibold ${servings === q ? 'bg-accent text-slate-950' : 'bg-raised text-slate-300'}`}>{q}×</button>
            ))}
          </div>
        </div>
      </Collapse>
    </div>
  )
}
