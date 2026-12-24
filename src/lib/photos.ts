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
async function shrink(file: File): Promise<Blob> {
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
