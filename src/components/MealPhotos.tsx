import { Camera, LoaderCircle, Trash2 } from 'lucide-react'
import { useAddPhoto, useDeletePhoto, type MealPhoto } from '../lib/photos'
import { MEALS, type Meal } from '../lib/types'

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
 * The meal's own pictures, plus any whose food is no longer logged (`entryIds` lists the
 * foods that are), so none get lost.
 */
export function mealPicturesOf(photos: MealPhoto[] | undefined, meal: Meal, entryIds: string[]) {
  return (photos ?? []).filter((p) => p.meal === meal && !(p.entryId && entryIds.includes(p.entryId)))
}

/** Shown inside an opened meal, so the picture is part of the meal. */
export function MealPictures({ date, meal, list }: { date: string; meal: Meal; list: MealPhoto[] }) {
  const del = useDeletePhoto()
  const label = MEALS.find((m) => m.id === meal)!.label
  if (!list.length) return null
  return (
    <div className="space-y-2 border-t border-line p-2.5">
      {del.error && <p className="text-sm text-rose-300">{del.error.message}</p>}
      {list.map((p, i) => (
        <div key={p.path} className="relative">
          <img src={p.url} alt={`${label} photo ${i + 1}`} className="max-h-48 w-full rounded-control object-cover" />
          <button aria-label={`Delete ${label} photo ${i + 1}`} disabled={del.isPending}
            onClick={() => { if (confirm('Delete this photo?')) del.mutate({ path: p.path, date }) }}
            className="press absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white">
            <Trash2 size={16} />
          </button>
        </div>
      ))}
    </div>
  )
}
