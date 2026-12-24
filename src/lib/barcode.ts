import type { FoodInput } from './api'

/** UPC-A and EAN-13 versions of a product get the same id. */
export const barcodeId = (code: string) => `barcode:${code.replace(/^0+/, '').padStart(13, '0')}`

export interface OffProduct {
  product_name?: string
  brands?: string
  serving_quantity?: number | string
  serving_quantity_unit?: string
  nutriments?: Record<string, number | string>
}

/** Turns an Open Food Facts product into a food. Missing nutrition stays NaN so it is never logged as zero. */
export function fromProduct(code: string, p: OffProduct): { food: FoodInput; complete: boolean } {
  const n = p.nutriments ?? {}
  const get = (key: string) => (n[key] === undefined || n[key] === '' ? NaN : Number(n[key]))
  const kcal = (per: string) => (Number.isNaN(get(`energy-kcal_${per}`)) ? get(`energy_${per}`) / 4.184 : get(`energy-kcal_${per}`))
  const read = (per: string) => ({ calories: kcal(per), protein: get(`proteins_${per}`), carbs: get(`carbohydrates_${per}`), fat: get(`fat_${per}`) })
  const full = (m: ReturnType<typeof read>) => Object.values(m).every((v) => !Number.isNaN(v))

  const size = Number(p.serving_quantity)
  const perServing = read('serving')
  const useServing = size > 0 && full(perServing)
  const m = useServing ? perServing : read('100g')
  const round = (v: number) => Math.round(v * 10) / 10
  return {
    complete: full(m) && Boolean(p.product_name),
    food: {
      name: p.product_name?.trim() ?? '',
      brand: p.brands?.split(',')[0].trim() || null,
      category: 'Custom',
      serving_size: useServing ? size : 100,
      serving_unit: p.serving_quantity_unit?.toLowerCase() === 'ml' ? 'ml' : 'g',
      calories: round(m.calories), protein: round(m.protein), carbs: round(m.carbs), fat: round(m.fat),
      source: 'custom',
      external_id: barcodeId(code),
    },
  }
}

export async function lookupBarcode(code: string): Promise<{ food: FoodInput; complete: boolean }> {
  const fields = 'product_name,brands,serving_quantity,serving_quantity_unit,nutriments'
  const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${fields}`)
  if (res.status !== 404 && !res.ok) throw new Error(`Lookup failed (${res.status}). Try again in a minute.`)
  const data = (await res.json()) as { status?: number; product?: OffProduct }
  return fromProduct(code, data.status === 1 && data.product ? data.product : {})
}
