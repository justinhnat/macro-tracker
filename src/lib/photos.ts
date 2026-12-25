import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from './supabase'
import type { Meal } from './types'

const BUCKET = 'meal-photos'
export interface MealPhoto { path: string; meal: Meal; url: string; entryId?: string }

// File names are meal_time.jpg, or meal_time_entryId.jpg for a photo of one food.

async function folder(date: string) {
  const { data } = await supabase.auth.getSession()
  if (!data.session) throw new Error('Sign in again to use photos.')
  return `${data.session.user.id}/${date}`
}

/** Shrinks a camera photo to about 100-250 KB so free storage lasts. */
export async function shrink(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const scale = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.naturalWidth * scale)
    canvas.height = Math.round(img.naturalHeight * scale)
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.75))
    if (!blob) throw new Error("Couldn't read that photo.")
    return blob
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function useMealPhotos(date: string) {
  return useQuery({
    queryKey: ['photos', date],
    queryFn: async (): Promise<MealPhoto[]> => {
      const dir = await folder(date)
      const files = await supabase.storage.from(BUCKET).list(dir, { sortBy: { column: 'name', order: 'asc' } })
      if (files.error) throw new Error(files.error.message)
      if (!files.data.length) return []
      const signed = await supabase.storage.from(BUCKET).createSignedUrls(files.data.map((f) => `${dir}/${f.name}`), 24 * 60 * 60)
      if (signed.error) throw new Error(signed.error.message)
      return signed.data.filter((s) => s.signedUrl).map((s) => {
        const [meal, , entryId] = s.path!.split('/').pop()!.replace('.jpg', '').split('_')
        return { path: s.path!, meal: meal as Meal, url: s.signedUrl!, entryId }
      })
    },
    staleTime: 30 * 60_000,
  })
}

export function useAddPhoto() {
  const qc = useQueryClient()
  return useMutation({
    retry: 0,
    mutationFn: async ({ date, meal, entryId, file }: { date: string; meal: Meal; entryId?: string; file: File }) => {
      const path = `${await folder(date)}/${meal}_${Date.now()}${entryId ? `_${entryId}` : ''}.jpg`
      const { error } = await supabase.storage.from(BUCKET).upload(path, await shrink(file), { contentType: 'image/jpeg' })
      if (error) throw new Error(/bucket not found/i.test(error.message) ? 'Photos need a one-time setup in Supabase first.' : error.message)
    },
    onSuccess: (_d, v) => qc.invalidateQueries({ queryKey: ['photos', v.date] }),
  })
}

export function useDeletePhoto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ path }: { path: string; date: string }) => {
      const { error } = await supabase.storage.from(BUCKET).remove([path])
      if (error) throw new Error(error.message)
    },
    onSuccess: (_d, v) => qc.invalidateQueries({ queryKey: ['photos', v.date] }),
  })
}

// A food's or saved meal's own picture: uid/foods/<foodId>_time.jpg or uid/presets/<presetId>_time.jpg.
// It follows that food or meal to every day and screen.
export type Subject = 'foods' | 'presets'
export interface Photo { path: string; url: string }

async function userFolder(kind: Subject) {
  const { data } = await supabase.auth.getSession()
  if (!data.session) throw new Error('Sign in again to use photos.')
  return `${data.session.user.id}/${kind}`
}

export function useSubjectPhotos(kind: Subject) {
  return useQuery({
    queryKey: ['subject-photos', kind],
    queryFn: async (): Promise<Record<string, Photo>> => {
      const dir = await userFolder(kind)
      const files = await supabase.storage.from(BUCKET).list(dir, { limit: 1000, sortBy: { column: 'name', order: 'asc' } })
      if (files.error) throw new Error(files.error.message)
      if (!files.data.length) return {}
      const signed = await supabase.storage.from(BUCKET).createSignedUrls(files.data.map((f) => `${dir}/${f.name}`), 24 * 60 * 60)
      if (signed.error) throw new Error(signed.error.message)
      // Sorted by name, so for each id the newest picture wins.
      return Object.fromEntries(signed.data.filter((s) => s.signedUrl).map((s) => [s.path!.split('/').pop()!.split('_')[0], { path: s.path!, url: s.signedUrl! }]))
    },
    staleTime: 30 * 60_000,
  })
}

async function removeSubject(dir: string, id: string, keep?: string) {
  const files = await supabase.storage.from(BUCKET).list(dir, { limit: 1000 })
  if (files.error) throw new Error(files.error.message)
  const old = files.data.map((f) => `${dir}/${f.name}`).filter((p) => p !== keep && p.startsWith(`${dir}/${id}_`))
  if (!old.length) return
  const { error } = await supabase.storage.from(BUCKET).remove(old)
  if (error) throw new Error(error.message)
}

export function useSetSubjectPhoto(kind: Subject) {
  const qc = useQueryClient()
  return useMutation({
    retry: 0,
    mutationFn: async ({ id, file }: { id: string; file: File }) => {
      const dir = await userFolder(kind)
      const path = `${dir}/${id}_${Date.now()}.jpg`
      const { error } = await supabase.storage.from(BUCKET).upload(path, await shrink(file), { contentType: 'image/jpeg' })
      if (error) throw new Error(/bucket not found/i.test(error.message) ? 'Photos need a one-time setup in Supabase first.' : error.message)
      // The new picture is saved, so failing to tidy up the old one is harmless.
      await removeSubject(dir, id, path).catch(() => {})
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['subject-photos', kind] }),
  })
}

export function useRemoveSubjectPhoto(kind: Subject) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => removeSubject(await userFolder(kind), id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['subject-photos', kind] }),
  })
}

/** A saved meal keeps its picture: copy it in when saving the meal, and back out when logging it. */
export function useCopyPhoto() {
  const qc = useQueryClient()
  return useMutation({
    retry: 0,
    mutationFn: async (to: { from: string } & ({ presetId: string } | { date: string; meal: Meal })) => {
      const dir = 'presetId' in to ? await userFolder('presets') : await folder(to.date)
      const name = 'presetId' in to ? to.presetId : to.meal
      const { error } = await supabase.storage.from(BUCKET).copy(to.from, `${dir}/${name}_${Date.now()}.jpg`)
      if (error) throw new Error(error.message)
    },
    onSuccess: (_d, to) => qc.invalidateQueries({ queryKey: 'presetId' in to ? ['subject-photos', 'presets'] : ['photos', to.date] }),
  })
}
