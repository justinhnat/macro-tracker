import { describe, expect, it } from 'vitest'
import { toVoiceItems } from './voice'
import type { Food } from './types'

const eggs = { id: 'e', name: 'Egg' } as Food
const raw = { name: 'Egg', quantity: 2, unit: 'eggs', calories: 140, protein: 12, carbs: 1, fat: 10, saved: 0, servings: 2 }

describe('voice items', () => {
  it('uses your saved food when it matches', () => {
    expect(toVoiceItems([raw], [eggs])[0]).toMatchObject({ food: eggs, servings: 2 })
  })
  it('treats unknown matches as estimates and cleans bad numbers', () => {
    const [item] = toVoiceItems([{ ...raw, saved: 7, calories: -5, protein: 'x', fat: 1e9, quantity: 0 }], [eggs])
    expect(item).toMatchObject({ food: undefined, servings: 1, calories: 0, protein: 0, fat: 999, quantity: 1 })
  })
  it('drops junk', () => {
    expect(toVoiceItems('no', [])).toEqual([])
    expect(toVoiceItems([null, { name: ' ' }], [])).toEqual([])
  })
})
