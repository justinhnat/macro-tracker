// Exercises the same supabase-js calls the app makes, against PostgREST + the real schema.
import http from 'node:http'
import crypto from 'node:crypto'
import assert from 'node:assert/strict'
import { createClient } from '@supabase/supabase-js'

const SECRET = 'super-secret-jwt-token-with-at-least-32-characters'
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
const jwt = (sub) => {
  const h = b64({ alg: 'HS256', typ: 'JWT' }), p = b64({ sub, role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 })
  return `${h}.${p}.${crypto.createHmac('sha256', SECRET).update(`${h}.${p}`).digest('base64url')}`
}
// proxy /rest/v1/* -> PostgREST
const server = http.createServer((req, res) => {
  const path = req.url.replace(/^\/rest\/v1/, '')
  const up = http.request({ host: 'localhost', port: 3010, path, method: req.method, headers: { ...req.headers, host: 'localhost:3010' } }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res) })
  req.pipe(up)
}).listen(3011)

const A = '11111111-1111-1111-1111-111111111111'
const client = (sub) => createClient('http://localhost:3011', 'anon', { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${jwt(sub)}` } } })
const sb = client(A)
const must = async (p) => { const { data, error } = await p; if (error) throw new Error(error.message); return data }

const foods = await must(sb.from('foods').select('*').eq('archived', false).order('name').range(0, 999))
assert.ok(foods.length > 250, 'foods load')
const chicken = foods.find((f) => f.name === 'Chicken breast (cooked)')

// add entries (client-generated ids, as the app does)
const id = crypto.randomUUID()
await must(sb.from('log_entries').insert([{ id, log_date: '2026-12-24', meal: 'lunch', food_id: chicken.id, name: chicken.name, serving_size: chicken.serving_size, serving_unit: chicken.serving_unit, calories: chicken.calories, protein: chicken.protein, carbs: chicken.carbs, fat: chicken.fat, servings: 1.5 }]))
await must(sb.from('log_entries').update({ servings: 2, meal: 'dinner' }).eq('id', id))
const entries = await must(sb.from('log_entries').select('*').eq('log_date', '2026-12-24').order('created_at'))
assert.equal(Number(entries[0].servings), 2)

// day log upsert twice (creatine toggle)
await must(sb.from('day_logs').upsert({ log_date: '2026-12-24', day_type: 'lifting', creatine: false }, { onConflict: 'user_id,log_date' }))
await must(sb.from('day_logs').upsert({ log_date: '2026-12-24', day_type: 'lifting', creatine: true }, { onConflict: 'user_id,log_date' }))
const dl = await must(sb.from('day_logs').select('log_date,day_type,creatine').eq('log_date', '2026-12-24').maybeSingle())
assert.equal(dl.creatine, true)

// prefs upsert
await must(sb.from('food_prefs').upsert({ food_id: chicken.id, favorite: true, pinned: true, sort_order: 0, hidden: false }, { onConflict: 'user_id,food_id' }))
await must(sb.from('food_prefs').upsert({ food_id: chicken.id, favorite: true, pinned: true, sort_order: 3, hidden: false }, { onConflict: 'user_id,food_id' }))
assert.equal((await must(sb.from('food_prefs').select('food_id,favorite,pinned,sort_order,hidden')))[0].sort_order, 3)

// custom food + duplicate-import guard lookup
const mine = await must(sb.from('foods').insert({ name: 'Dining hall stir fry', category: 'Dining Hall', source: 'dining', calories: 450, protein: 30, carbs: 50, fat: 12 }).select().single())
await must(sb.from('foods').insert({ name: 'USDA thing', source: 'usda', external_id: '123', calories: 100 }).select().single())
const dup = await must(sb.from('foods').select('*').eq('source', 'usda').eq('external_id', '123').not('user_id', 'is', null).maybeSingle())
assert.ok(dup)

// presets with nested items
const preset = await must(sb.from('meal_presets').insert({ name: 'Usual lunch', default_meal: 'lunch' }).select('id').single())
await must(sb.from('meal_preset_items').insert([{ preset_id: preset.id, food_id: chicken.id, servings: 1, position: 0 }, { preset_id: preset.id, food_id: mine.id, servings: 0.5, position: 1 }]))
const presets = await must(sb.from('meal_presets').select('id,name,default_meal,meal_preset_items(id,preset_id,food_id,servings,position)').order('name'))
assert.equal(presets.find((p) => p.name === 'Usual lunch').meal_preset_items.length, 2)

// totals view, goals, profile, recent
const totals = await must(sb.from('daily_totals').select('log_date,calories,protein,carbs,fat,entry_count').gte('log_date', '2026-12-01').lte('log_date', '2026-12-31').order('log_date'))
assert.equal(Number(totals.find((t) => t.log_date === '2026-12-24').protein), 70)
assert.equal((await must(sb.from('goal_profiles').select('day_type,calories,protein,carbs,fat'))).length, 2)
await must(sb.from('goal_profiles').upsert([{ day_type: 'lifting', calories: 3000, protein: 200, carbs: 350, fat: 85 }, { day_type: 'rest', calories: 2500, protein: 190, carbs: 250, fat: 80 }], { onConflict: 'user_id,day_type' }))
const prof = await must(sb.from('profiles').select('id,tolerance_pct,default_day_type').single())
await must(sb.from('profiles').update({ tolerance_pct: 7, default_day_type: 'lifting' }).eq('id', prof.id))
await must(sb.from('log_entries').select('food_id').not('food_id', 'is', null).order('created_at', { ascending: false }).limit(400))
await must(sb.from('foods').update({ archived: true }).eq('id', mine.id))

// other user sees none of it
const B = client('22222222-2222-2222-2222-222222222222')
assert.equal((await must(B.from('log_entries').select('id'))).length, 0)
assert.equal((await must(B.from('meal_presets').select('id'))).length, 0)
assert.equal((await must(B.from('foods').select('id').not('user_id', 'is', null))).length, 0)
const { error: spoof } = await B.from('foods').update({ calories: 1 }).eq('id', chicken.id).select()
assert.equal((await must(sb.from('foods').select('calories').eq('id', chicken.id).single())).calories, chicken.calories)

// delete entry
await must(sb.from('log_entries').delete().eq('id', id))
console.log('ALL API TESTS PASSED', spoof ? '' : '')
server.close()
