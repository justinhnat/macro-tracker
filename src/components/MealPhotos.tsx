import { useState } from 'react'
import { Camera, LoaderCircle, Trash2 } from 'lucide-react'
import { useAddPhoto, useDeletePhoto, useMealPhotos } from '../lib/photos'
import { MEALS, type Meal } from '../lib/types'
import { Button, Sheet } from './ui'

/** Opens the camera or photo library and attaches the picture to a meal, or to one food in it. */
export function PhotoButton({ date, meal, entry, className, onResult }: { date: string; meal: Meal; entry?: { id: string; name: string }; className: string; onResult: (message: string) => void }) {
  const add = useAddPhoto()
  const label = entry?.name ?? MEALS.find((m) => m.id === meal)!.label
  return (
    <label className={`press flex cursor-pointer items-center justify-center ${className}`}>
      {add.isPending ? <LoaderCircle size={20} className="animate-spin" /> : <Camera size={20} />}
      <input type="file" accept="image/*" aria-label={`Add photo to ${label}`} className="sr-only" disabled={add.isPending}
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = '' // lets you pick the same photo again
          if (file) add.mutateAsync({ date, meal, entryId: entry?.id, file }).then(() => onResult(`Photo added to ${label}`), (err: Error) => onResult(err.message))
        }} />
    </label>
  )
}

/**
 * With `entry`, shows that food's photos. Otherwise shows the meal's own photos, plus any
 * whose food is no longer logged (`entryIds` lists the foods that are), so none get lost.
 */
export function PhotoStrip({ date, meal, entryIds = [] }: { date: string; meal: Meal; entryIds?: string[] }) {
  const photos = useMealPhotos(date)
  const del = useDeletePhoto()
  const [open, setOpen] = useState(false)
  // A photo taken on a food that was since removed stays with its meal.
  const list = (photos.data ?? []).filter((p) => p.meal === meal && !(p.entryId && entryIds.includes(p.entryId)))
  const label = MEALS.find((m) => m.id === meal)!.label
  if (!list.length) return null
  return (
    <>
      <button onClick={() => setOpen(true)} aria-label={`${label} photos`} className="press relative shrink-0">
        <img src={list[list.length - 1].url} alt={`${label} photo`} className="h-11 w-11 rounded-control border border-line object-cover" />
        {list.length > 1 && <span className="absolute -right-1 -top-1 rounded-full bg-accent px-1.5 text-xs font-bold text-slate-950">{list.length}</span>}
      </button>
      {open && (
        <Sheet open onClose={() => setOpen(false)} title={`${label} photos`}>
          {del.error && <p className="mb-2 text-sm text-rose-300">{del.error.message}</p>}
          <div className="space-y-4">
            {list.map((p, i) => (
              <div key={p.path} className="space-y-2">
                <img src={p.url} alt={`${label} photo ${i + 1}`} className="max-h-[60dvh] w-full rounded-card object-contain" />
                <Button variant="danger" className="w-full" disabled={del.isPending}
                  onClick={() => { if (confirm('Delete this photo?')) del.mutate({ path: p.path, date }, { onSuccess: () => { if (list.length === 1) setOpen(false) } }) }}>
                  <Trash2 size={16} />Delete photo
                </Button>
              </div>
            ))}
          </div>
        </Sheet>
      )}
    </>
  )
}
