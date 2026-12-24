export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snack'
export type DayType = 'lifting' | 'rest'
export type FoodSource = 'seed' | 'custom' | 'usda' | 'dining'

export const MEALS: { id: Meal; label: string }[] = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'dinner', label: 'Dinner' },
  { id: 'snack', label: 'Snacks' },
]

export interface Macros { calories: number; protein: number; carbs: number; fat: number }

export interface Food extends Macros {
  id: string
  user_id: string | null
  name: string
  brand: string | null
  category: string
  serving_size: number
  serving_unit: string
  source: FoodSource
  external_id: string | null
  archived: boolean
}

export interface FoodPref {
  food_id: string
  favorite: boolean
  pinned: boolean
  sort_order: number
  hidden: boolean
}

export interface LogEntry extends Macros {
  id: string
  log_date: string
  meal: Meal
  food_id: string | null
  name: string
  serving_size: number
  serving_unit: string
  servings: number
  created_at: string
}

export interface DayLog { log_date: string; day_type: DayType; creatine: boolean }

export interface Goal extends Macros { day_type: DayType }

export interface Profile { id: string; tolerance_pct: number; default_day_type: DayType }

export interface PresetItem { id: string; preset_id: string; food_id: string; servings: number; position: number }
export interface Preset { id: string; name: string; default_meal: Meal | null; meal_preset_items: PresetItem[] }

export interface DailyTotal extends Macros { log_date: string; entry_count: number }
