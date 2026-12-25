import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from './supabase'
import { summarizeRecent } from './recent'
import type { HistoryRow } from './suggest'
import type { DailyTotal, DayLog, DayType, Food, FoodPref, Goal, LogEntry, Meal, Preset, Profile } from './types'

async function must<T>(p: PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await p
  if (error) throw new Error(error.message)
  return data as T
}

const num = <T extends object>(row: T): T => {
  const out = { ...row } as Record<string, unknown>
  for (const k of ['calories', 'protein', 'carbs', 'fat', 'servings', 'serving_size', 'tolerance_pct']) {
    if (k in out && out[k] != null) out[k] = Number(out[k])
  }
  return out as T
}

// ---------------- queries ----------------

export function useFoods() {
  return useQuery({
    queryKey: ['foods'],
    queryFn: async () => {
      const all: Food[] = []
      for (let from = 0; ; from += 1000) {
        const page = await must<Food[]>(
          supabase.from('foods').select('*').eq('archived', false).order('name').range(from, from + 999),
        )
        all.push(...page.map(num))
        if (page.length < 1000) break
      }
      return all
    },
    staleTime: 5 * 60_000,
  })
}

export function usePrefs() {
  return useQuery({
    queryKey: ['prefs'],
    queryFn: async () => (await must<FoodPref[]>(supabase.from('food_prefs').select('food_id,favorite,pinned,sort_order,hidden'))),
  })
}

/** Your recent history: counts, usual servings, most-recent order, and the raw rows for suggestions. */
export function useRecent() {
  return useQuery({
    queryKey: ['recent'],
    queryFn: async () => {
      const rows = await must<(HistoryRow & { servings: number })[]>(
        supabase.from('log_entries').select('food_id,servings,meal,log_date,created_at').not('food_id', 'is', null).order('created_at', { ascending: false }).limit(800),
      )
      return { ...summarizeRecent(rows), rows }
    },
  })
}

/** Every date with something logged, for the streak. Filed under 'totals' so it refreshes when the log changes. */
export function useLoggedDays() {
  return useQuery({
    queryKey: ['totals', 'logged-days'],
    queryFn: async () => {
      const days = new Set<string>()
      for (let from = 0; ; from += 1000) {
        const page = await must<{ log_date: string }[]>(supabase.from('log_entries').select('log_date').order('log_date', { ascending: false }).range(from, from + 999))
        page.forEach((r) => days.add(r.log_date))
        if (page.length < 1000) break
      }
      return [...days]
    },
    staleTime: 5 * 60_000,
  })
}

export function useEntries(date: string) {
  return useQuery({
    queryKey: ['entries', date],
    queryFn: async () =>
      (await must<LogEntry[]>(supabase.from('log_entries').select('*').eq('log_date', date).order('created_at'))).map(num),
  })
}

export function useDayLog(date: string) {
  return useQuery({
    queryKey: ['dayLog', date],
    queryFn: async () => await must<DayLog | null>(
      supabase.from('day_logs').select('log_date,day_type,creatine').eq('log_date', date).maybeSingle(),
    ),
  })
}

export function useDayLogs(from: string, to: string) {
  return useQuery({
    queryKey: ['dayLogs', from, to],
    queryFn: async () => await must<DayLog[]>(
      supabase.from('day_logs').select('log_date,day_type,creatine').gte('log_date', from).lte('log_date', to),
    ),
  })
}

export function useGoals() {
  return useQuery({
    queryKey: ['goals'],
    queryFn: async () => {
      const rows = (await must<Goal[]>(supabase.from('goal_profiles').select('day_type,calories,protein,carbs,fat'))).map(num)
      const byType = Object.fromEntries(rows.map((g) => [g.day_type, g])) as Partial<Record<DayType, Goal>>
      return byType
    },
  })
}

export function useProfile() {
  return useQuery({
    queryKey: ['profile'],
    queryFn: async () => num(await must<Profile>(supabase.from('profiles').select('id,tolerance_pct,default_day_type').single())),
  })
}

export function usePresets() {
  return useQuery({
    queryKey: ['presets'],
    queryFn: async () => (await must<Preset[]>(
      supabase.from('meal_presets').select('id,name,default_meal,meal_preset_items(id,preset_id,food_id,servings,position)').order('name'),
    )).map((p) => ({ ...p, meal_preset_items: p.meal_preset_items.map(num).sort((a, b) => a.position - b.position) })),
  })
}

export function useTotals(from: string, to: string) {
  return useQuery({
    queryKey: ['totals', from, to],
    queryFn: async () => (await must<DailyTotal[]>(
      supabase.from('daily_totals').select('log_date,calories,protein,carbs,fat,entry_count').gte('log_date', from).lte('log_date', to).order('log_date'),
    )).map((d) => ({ ...num(d), entry_count: Number(d.entry_count) })),
  })
}

// ---------------- mutations ----------------

function snapshot(food: Food, date: string, meal: Meal, servings: number): LogEntry {
  return {
    id: crypto.randomUUID(),
    log_date: date, meal, food_id: food.id, name: food.name,
    serving_size: food.serving_size, serving_unit: food.serving_unit,
    calories: food.calories, protein: food.protein, carbs: food.carbs, fat: food.fat,
    servings, created_at: new Date().toISOString(),
  }
}

function invalidateDay(qc: ReturnType<typeof useQueryClient>, date: string) {
  qc.invalidateQueries({ queryKey: ['entries', date] })
  qc.invalidateQueries({ queryKey: ['totals'] })
  qc.invalidateQueries({ queryKey: ['recent'] })
}

export function useAddEntries() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { date: string; items: { food: Food; meal: Meal; servings: number }[] }) => {
      const rows = vars.items.map((i) => snapshot(i.food, vars.date, i.meal, i.servings))
      await must(supabase.from('log_entries').insert(rows.map(({ created_at: _c, ...r }) => r)))
      return rows
    },
    onMutate: async (vars) => {
      // Optimistic: show the entry instantly.
      await qc.cancelQueries({ queryKey: ['entries', vars.date] })
      const prev = qc.getQueryData<LogEntry[]>(['entries', vars.date])
      const temp = vars.items.map((i) => snapshot(i.food, vars.date, i.meal, i.servings))
      qc.setQueryData<LogEntry[]>(['entries', vars.date], (old = []) => [...old, ...temp])
      return { prev }
    },
    onError: (_e, vars, ctx) => qc.setQueryData(['entries', vars.date], ctx?.prev),
    onSettled: (_d, _e, vars) => invalidateDay(qc, vars.date),
  })
}

export function useUpdateEntry() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (e: Pick<LogEntry, 'id' | 'log_date' | 'servings' | 'meal'>) =>
      must(supabase.from('log_entries').update({ servings: e.servings, meal: e.meal }).eq('id', e.id)),
    onMutate: async (e) => {
      await qc.cancelQueries({ queryKey: ['entries', e.log_date] })
      const prev = qc.getQueryData<LogEntry[]>(['entries', e.log_date])
      qc.setQueryData<LogEntry[]>(['entries', e.log_date], (old = []) => old.map((x) => (x.id === e.id ? { ...x, ...e } : x)))
      return { prev }
    },
    onError: (_err, e, ctx) => qc.setQueryData(['entries', e.log_date], ctx?.prev),
    onSettled: (_d, _e, e) => invalidateDay(qc, e.log_date),
  })
}

export function useDeleteEntry() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (e: Pick<LogEntry, 'id' | 'log_date'>) => must(supabase.from('log_entries').delete().eq('id', e.id)),
    onMutate: async (e) => {
      await qc.cancelQueries({ queryKey: ['entries', e.log_date] })
      const prev = qc.getQueryData<LogEntry[]>(['entries', e.log_date])
      qc.setQueryData<LogEntry[]>(['entries', e.log_date], (old = []) => old.filter((x) => x.id !== e.id))
      return { prev }
    },
    onError: (_err, e, ctx) => qc.setQueryData(['entries', e.log_date], ctx?.prev),
    onSettled: (_d, _e, e) => invalidateDay(qc, e.log_date),
  })
}

export function useSetDayLog() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (d: DayLog) =>
      must(supabase.from('day_logs').upsert(d, { onConflict: 'user_id,log_date' })),
    onMutate: async (d) => {
      await qc.cancelQueries({ queryKey: ['dayLog', d.log_date] })
      const prev = qc.getQueryData<DayLog | null>(['dayLog', d.log_date])
      qc.setQueryData(['dayLog', d.log_date], d)
      return { prev }
    },
    onError: (_e, d, ctx) => qc.setQueryData(['dayLog', d.log_date], ctx?.prev),
    onSettled: (_r, _e, d) => {
      qc.invalidateQueries({ queryKey: ['dayLog', d.log_date] })
      qc.invalidateQueries({ queryKey: ['dayLogs'] })
    },
  })
}

export type FoodInput = Pick<Food, 'name' | 'brand' | 'category' | 'serving_size' | 'serving_unit' | 'calories' | 'protein' | 'carbs' | 'fat'> & {
  id?: string
  source?: Food['source']
  external_id?: string | null
}

export function useSaveFood() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (f: FoodInput): Promise<Food> => {
      if (f.id) {
        const { id, ...rest } = f
        return num(await must<Food>(supabase.from('foods').update(rest).eq('id', id).select().single()))
      }
      if (f.external_id) {
        // Reuse an imported food instead of creating duplicates.
        const existing = await must<Food | null>(
          supabase.from('foods').select('*').eq('source', f.source ?? 'custom').eq('external_id', f.external_id).not('user_id', 'is', null).maybeSingle(),
        )
        if (existing) return num(existing)
      }
      return num(await must<Food>(supabase.from('foods').insert({ source: 'custom', ...f }).select().single()))
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['foods'] }),
  })
}

export function useArchiveFood() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => must(supabase.from('foods').update({ archived: true }).eq('id', id)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['foods'] }),
  })
}

export function useSetPref() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (p: FoodPref) => must(supabase.from('food_prefs').upsert(p, { onConflict: 'user_id,food_id' })),
    onMutate: async (p) => {
      await qc.cancelQueries({ queryKey: ['prefs'] })
      const prev = qc.getQueryData<FoodPref[]>(['prefs'])
      qc.setQueryData<FoodPref[]>(['prefs'], (old = []) => [...old.filter((x) => x.food_id !== p.food_id), p])
      return { prev }
    },
    onError: (_e, _p, ctx) => qc.setQueryData(['prefs'], ctx?.prev),
    onSettled: () => qc.invalidateQueries({ queryKey: ['prefs'] }),
  })
}

export function useSavePreset() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (p: { id?: string; name: string; default_meal: Meal | null; items: { food_id: string; servings: number }[] }) => {
      let id = p.id
      if (id) {
        await must(supabase.from('meal_presets').update({ name: p.name, default_meal: p.default_meal }).eq('id', id))
        await must(supabase.from('meal_preset_items').delete().eq('preset_id', id))
      } else {
        id = (await must<{ id: string }>(supabase.from('meal_presets').insert({ name: p.name, default_meal: p.default_meal }).select('id').single())).id
      }
      if (p.items.length) {
        await must(supabase.from('meal_preset_items').insert(p.items.map((it, i) => ({ preset_id: id, food_id: it.food_id, servings: it.servings, position: i }))))
      }
      return id
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['presets'] }),
  })
}

export function useDeletePreset() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => must(supabase.from('meal_presets').delete().eq('id', id)),
    onSettled: () => qc.invalidateQueries({ queryKey: ['presets'] }),
  })
}

export function useSaveGoals() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (goals: Goal[]) => must(supabase.from('goal_profiles').upsert(goals, { onConflict: 'user_id,day_type' })),
    onSettled: () => qc.invalidateQueries({ queryKey: ['goals'] }),
  })
}

export function useSaveProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (p: Profile) => must(supabase.from('profiles').update({ tolerance_pct: p.tolerance_pct, default_day_type: p.default_day_type }).eq('id', p.id)),
    onSettled: () => qc.invalidateQueries({ queryKey: ['profile'] }),
  })
}

export interface OnlineFood {
  external_id: string
  name: string
  brand: string | null
  serving_size: number
  serving_unit: string
  calories: number
  protein: number
  carbs: number
  fat: number
}

export async function searchOnline(query: string): Promise<OnlineFood[]> {
  const { data, error } = await supabase.functions.invoke<{ foods: OnlineFood[] }>('food-search', { body: { query } })
  if (error) throw new Error(error.message)
  return data?.foods ?? []
}
