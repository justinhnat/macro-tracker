import { Camera, LoaderCircle, Trash2 } from 'lucide-react'
import { useRemoveSubjectPhoto, useSetSubjectPhoto, useSubjectPhotos, type Subject } from '../lib/photos'
import { Button } from './ui'

/** Camera button that sets the picture for a food or saved meal. */
export function SubjectPhotoButton({ kind, id, name, className, label, onResult }: {
  kind: Subject; id: string; name: string; className: string; label?: string; onResult?: (message: string) => void
}) {
  const set = useSetSubjectPhoto(kind)
  return (
    <label className={`press flex cursor-pointer items-center justify-center gap-2 ${className}`}>
      {set.isPending ? <LoaderCircle size={20} className="animate-spin" /> : <Camera size={20} />}
      {label}
      <input type="file" accept="image/*" aria-label={`Add photo to ${name}`} className="sr-only" disabled={set.isPending}
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) set.mutateAsync({ id, file }).then(() => onResult?.(`Photo added to ${name}`), (err: Error) => (onResult ?? alert)(err.message))
        }} />
    </label>
  )
}

/** Small picture shown beside a food or saved meal's name. Nothing if it has none. */
export function Thumb({ url, name }: { url?: string; name: string }) {
  if (!url) return null
  return <img src={url} alt={`${name} picture`} className="h-12 w-12 shrink-0 rounded-control border border-line object-cover" />
}

/** The large picture inside a food's panel, with change and remove. */
export function SubjectPhotoPanel({ kind, id, name, note, fallback }: { kind: Subject; id: string; name: string; note?: string; fallback?: string }) {
  const photo = useSubjectPhotos(kind).data?.[id]
  const remove = useRemoveSubjectPhoto(kind)
  const url = photo?.url ?? fallback
  return (
    <div className="mb-4 space-y-2">
      {url && <img src={url} alt={`${name} picture`} className="max-h-56 w-full rounded-card object-cover" />}
      {note && <p className="text-sm font-medium text-accent">{note}</p>}
      <div className="flex gap-2 text-sm">
        <SubjectPhotoButton kind={kind} id={id} name={name} label={url ? 'Change photo' : 'Add photo'} className="min-h-11 flex-1 rounded-control border border-line bg-raised" />
        {photo && (
          <Button variant="danger" disabled={remove.isPending} onClick={() => { if (confirm('Delete this photo?')) remove.mutate(id) }}><Trash2 size={16} />Delete photo</Button>
        )}
      </div>
    </div>
  )
}
