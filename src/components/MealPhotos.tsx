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
export function PhotoStrip({ date, meal, entry, entryIds = [] }: { date: string; meal: Meal; entry?: { id: string; name: string }; entryIds?: string[] }) {
  const photos = useMealPhotos(date)
  const del = useDeletePhoto()
  const [open, setOpen] = useState<string | null>(null)
  const list = (photos.data ?? []).filter((p) => entry ? p.entryId === entry.id : p.meal === meal && !(p.entryId && entryIds.includes(p.entryId)))
  const shown = list.find((p) => p.path === open)
  const label = entry?.name ?? MEALS.find((m) => m.id === meal)!.label
  if (!list.length) return null
  return (
    <>
      <div className="no-scrollbar flex gap-2 overflow-x-auto px-3 pb-3">
        {list.map((p, i) => (
          <button key={p.path} onClick={() => setOpen(p.path)} className="press shrink-0">
            <img src={p.url} alt={`${label} photo ${i + 1}`} className="h-20 w-20 rounded-control border border-line object-cover" />
          </button>
        ))}
      </div>
      {shown && (
        <Sheet open onClose={() => setOpen(null)} title={`${label} photo`}>
          <img src={shown.url} alt={`${label} photo`} className="mb-3 max-h-[60dvh] w-full rounded-card object-contain" />
          {del.error && <p className="mb-2 text-sm text-rose-300">{del.error.message}</p>}
          <Button variant="danger" className="w-full" disabled={del.isPending}
            onClick={() => { if (confirm('Delete this photo?')) del.mutate({ path: shown.path, date }, { onSuccess: () => setOpen(null) }) }}>
            <Trash2 size={16} />Delete photo
          </Button>
        </Sheet>
      )}
    </>
  )
}
