import { supabase } from './supabase'
import type { Food } from './types'

export interface VoiceItem {
  key: number
  name: string
  quantity: number
  unit: string
  calories: number
  protein: number
  carbs: number
  fat: number
  /** Set when it matched one of your foods: its exact numbers are used. */
  food?: Food
  servings: number
}

const clamp = (v: unknown, max: number) => {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? Math.min(max, Math.round(n * 10) / 10) : 0
}

/** Never trust what comes back: keep numbers sane, and only match foods that really exist. */
export function toVoiceItems(raw: unknown, sent: Food[]): VoiceItem[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((r, key) => {
    const name = String(r?.name ?? '').trim().slice(0, 120)
    if (!name) return []
    const i = Number(r.saved)
    const servings = clamp(r.servings, 100)
    const food = Number.isInteger(i) && i >= 0 && servings > 0 ? sent[i] : undefined
    return [{
      key, name, food, servings: food ? servings : 1,
      quantity: clamp(r.quantity, 9999) || 1, unit: String(r.unit ?? '').trim().slice(0, 40) || 'serving',
      calories: clamp(r.calories, 9999), protein: clamp(r.protein, 999), carbs: clamp(r.carbs, 999), fat: clamp(r.fat, 999),
    }]
  })
}

/** Your own foods go first, so they're the ones matched. */
export const foodsToSend = (foods: Food[]) => [...foods].sort((a, b) => Number(Boolean(b.user_id)) - Number(Boolean(a.user_id))).slice(0, 500)

const NEEDS_UPDATE = 'Photo scanning needs the voice-food function updated in Supabase first.'

/** `image` is a base64 JPEG. It's only sent off to be read, not stored. */
export async function readMeal(text: string, foods: Food[], image?: string): Promise<VoiceItem[]> {
  const sent = foodsToSend(foods)
  const saved = sent.map((f) => `${f.name}${f.brand ? ` (${f.brand})` : ''}, ${f.serving_size} ${f.serving_unit}`)
  const { data, error } = await supabase.functions.invoke<{ items: unknown; sawImage?: boolean }>('voice-food', { body: { text, saved, image } })
  if (error) {
    const res = (error as { context?: Response }).context
    if (res?.status === 404) throw new Error('Voice logging needs its one-time setup in Supabase first.')
    const body = await res?.json?.().catch(() => null)
    // The older function doesn't know about photos and asks for text instead.
    if (image && res?.status === 400) throw new Error(NEEDS_UPDATE)
    throw new Error(body?.error ?? 'Could not reach voice logging. Check your connection and try again.')
  }
  if (image && !data?.sawImage) throw new Error(NEEDS_UPDATE)
  return toVoiceItems(data?.items, sent)
}
