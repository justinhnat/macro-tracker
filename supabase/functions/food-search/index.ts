// Supabase Edge Function: search USDA FoodData Central for foods.
// Keeps the USDA API key on the server (set it with: supabase secrets set FDC_API_KEY=...).
// Requires a signed-in user's JWT (Supabase verifies it by default).

const FDC_KEY = Deno.env.get('FDC_API_KEY') ?? 'DEMO_KEY'
const ALLOWED_ORIGINS = (Deno.env.get('ALLOWED_ORIGINS') ?? '*').split(',').map((s) => s.trim())

function cors(origin: string | null) {
  const allow = ALLOWED_ORIGINS.includes('*') ? '*' : origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0]
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
}

type Nutrient = { nutrientId?: number; nutrientNumber?: string; value?: number; unitName?: string }
type FdcFood = {
  fdcId: number
  description: string
  brandName?: string
  brandOwner?: string
  dataType?: string
  servingSize?: number
  servingSizeUnit?: string
  householdServingFullText?: string
  foodNutrients?: Nutrient[]
}

const ID = { kcal: [1008, 2047, 2048], protein: [1003], fat: [1004], carbs: [1005] }

function pick(n: Nutrient[], ids: number[]): number {
  for (const id of ids) {
    const hit = n.find((x) => x.nutrientId === id && (id !== 1008 || (x.unitName ?? 'KCAL').toUpperCase() === 'KCAL'))
    if (hit?.value != null) return hit.value
  }
  return 0
}

const r1 = (n: number) => Math.round(n * 10) / 10
const titleCase = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())

function normalize(f: FdcFood) {
  const n = f.foodNutrients ?? []
  // FDC search reports nutrients per 100 g (or 100 ml). Branded foods also list a label serving.
  const per100 = { calories: pick(n, ID.kcal), protein: pick(n, ID.protein), carbs: pick(n, ID.carbs), fat: pick(n, ID.fat) }
  const hasServing = f.servingSize && f.servingSize > 0 && f.servingSizeUnit
  const factor = hasServing ? f.servingSize! / 100 : 1
  const unit = hasServing ? f.servingSizeUnit!.toLowerCase().replace('grm', 'g').replace('mlt', 'ml') : 'g'
  return {
    external_id: String(f.fdcId),
    name: titleCase(f.description).slice(0, 120),
    brand: f.brandName ?? f.brandOwner ?? null,
    serving_size: hasServing ? r1(f.servingSize!) : 100,
    serving_unit: (hasServing && f.householdServingFullText ? `${unit} (${f.householdServingFullText})` : unit).slice(0, 40),
    calories: Math.round(per100.calories * factor),
    protein: r1(per100.protein * factor),
    carbs: r1(per100.carbs * factor),
    fat: r1(per100.fat * factor),
  }
}

Deno.serve(async (req) => {
  const headers = { ...cors(req.headers.get('origin')), 'Content-Type': 'application/json' }
  if (req.method === 'OPTIONS') return new Response('ok', { headers })
  if (req.method !== 'POST') return new Response(JSON.stringify({ error: 'POST only' }), { status: 405, headers })

  let query = ''
  try {
    query = String((await req.json())?.query ?? '').trim().slice(0, 80)
  } catch { /* fall through */ }
  if (query.length < 2) return new Response(JSON.stringify({ foods: [] }), { headers })

  const url = new URL('https://api.nal.usda.gov/fdc/v1/foods/search')
  url.searchParams.set('api_key', FDC_KEY)
  const body = {
    query,
    pageSize: 25,
    // Generic foods first (Foundation, SR Legacy, Survey), then branded products.
    dataType: ['Foundation', 'SR Legacy', 'Survey (FNDDS)', 'Branded'],
  }
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  if (!res.ok) {
    return new Response(JSON.stringify({ error: `USDA search failed (${res.status})` }), { status: 502, headers })
  }
  const data = await res.json() as { foods?: FdcFood[] }
  const foods = (data.foods ?? []).map(normalize).filter((f) => f.calories > 0 || f.protein > 0)
  return new Response(JSON.stringify({ foods }), { headers: { ...headers, 'Cache-Control': 'private, max-age=3600' } })
})
