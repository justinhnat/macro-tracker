// @vitest-environment jsdom
// Smoke test: every screen renders with realistic cached data and no network.
import { describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Today } from './Today'
import { AddFood } from './AddFood'
import { History } from './History'
import { Settings } from './Settings'
import type { Food, LogEntry } from '../lib/types'

const D = '2026-12-23'
const food = (id: string, name: string, p = 30): Food => ({ id, user_id: null, name, brand: null, category: 'Meat & Fish', serving_size: 4, serving_unit: 'oz', calories: 200, protein: p, carbs: 0, fat: 5, source: 'seed', external_id: null, archived: false })
const foods = [food('f1', 'Chicken breast (cooked)'), food('f2', 'Salmon (cooked)', 25), { ...food('f3', 'East stir fry'), user_id: 'u', source: 'dining' as const, category: 'Dining Hall' }]
const entry: LogEntry = { id: 'e1', log_date: D, meal: 'lunch', food_id: 'f1', name: 'Chicken breast (cooked)', serving_size: 4, serving_unit: 'oz', calories: 200, protein: 30, carbs: 0, fat: 5, servings: 2, created_at: '' }

function wrap(ui: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false, networkMode: 'always' } } })
  qc.setQueryData(['foods'], foods)
  qc.setQueryData(['prefs'], [{ food_id: 'f2', favorite: true, pinned: true, sort_order: 0, hidden: false }])
  qc.setQueryData(['recent'], { counts: { f1: 3 }, order: ['f1'], usual: { f1: 1.5 }, rows: [{ food_id: 'f1', meal: 'lunch', log_date: D, created_at: '' }] })
  qc.setQueryData(['entries', D], [entry])
  qc.setQueryData(['dayLog', D], { log_date: D, day_type: 'lifting', creatine: true })
  qc.setQueryData(['goals'], { lifting: { day_type: 'lifting', calories: 2800, protein: 190, carbs: 330, fat: 80 }, rest: { day_type: 'rest', calories: 2400, protein: 180, carbs: 240, fat: 75 } })
  qc.setQueryData(['profile'], { id: 'u', tolerance_pct: 5, default_day_type: 'rest' })
  qc.setQueryData(['presets'], [{ id: 'p1', name: 'Usual lunch', default_meal: 'lunch', meal_preset_items: [{ id: 'i1', preset_id: 'p1', food_id: 'f1', servings: 1, position: 0 }] }])
  // History loads Nov 23 (30 days back) through the end of December.
  qc.setQueryData(['totals', '2026-11-23', '2026-12-31'], [{ log_date: D, calories: 400, protein: 60, carbs: 0, fat: 10, entry_count: 1 }])
  qc.setQueryData(['dayLogs', '2026-11-23', '2026-12-31'], [{ log_date: D, day_type: 'lifting', creatine: true }])
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>)
}

describe('screens render', () => {
  it('Today shows bars, creatine, entries', () => {
    wrap(<Today date={D} today={D} setDate={() => {}} onAdd={() => {}} />)
    expect(screen.getByRole('checkbox', { name: /creatine/i }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getAllByRole('meter')).toHaveLength(4)
    expect(screen.getByText('Chicken breast (cooked)')).toBeTruthy()
    fireEvent.click(screen.getByText('Chicken breast (cooked)'))
    expect(screen.getByRole('button', { name: 'Remove' })).toBeTruthy()
    cleanup()
  })
  it('Add food shows pinned first, dining tab, presets', () => {
    wrap(<AddFood date={D} today={D} meal="lunch" setMeal={() => {}} onDone={() => {}} />)
    const names = screen.getAllByText(/\(cooked\)/).map((n) => n.textContent)
    expect(names[0]).toBe('Salmon (cooked)') // pinned beats frequent
    fireEvent.click(screen.getByText('Dining hall'))
    expect(screen.getByText('East stir fry')).toBeTruthy()
    fireEvent.click(screen.getByText('Meals'))
    expect(screen.getByText('Usual lunch')).toBeTruthy()
    fireEvent.change(screen.getByPlaceholderText('Search foods…'), { target: { value: 'salm' } })
    expect(screen.getByText('Salmon (cooked)')).toBeTruthy()
    cleanup()
  })
  it('food cards offer your usual amount and can change it', () => {
    wrap(<AddFood date={D} today={D} meal="lunch" setMeal={() => {}} onDone={() => {}} />)
    const amount = screen.getByRole('button', { name: 'Change amount of Chicken breast (cooked)' })
    expect(amount.textContent).toBe('1.5×')
    fireEvent.click(amount)
    fireEvent.click(amount.closest('.card')!.querySelectorAll('.grid-cols-4 button')[3])
    expect(amount.textContent).toBe('2×')
    fireEvent.click(screen.getByText('Favorites'))
    expect(screen.getByText('Salmon (cooked)')).toBeTruthy()
    expect(screen.queryByText('Chicken breast (cooked)')).toBeNull()
    cleanup()
  })
  it('History and Settings render', async () => {
    wrap(<History today={D} openDay={() => {}} />)
    expect(await screen.findByText(/1 logged day$/)).toBeTruthy()
    fireEvent.click(screen.getByText('Month'))
    expect(screen.getByLabelText(/Dec 23, logged, creatine taken/)).toBeTruthy()
    cleanup()
    wrap(<Settings email="me@example.com" />)
    expect(await screen.findByText('Save goals')).toBeTruthy()
    expect(screen.getByText('Pinned foods order')).toBeTruthy()
    cleanup()
  })
})
