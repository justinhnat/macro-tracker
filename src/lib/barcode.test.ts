import { describe, expect, it } from 'vitest'
import { barcodeId, fromProduct } from './barcode'

describe('barcode products', () => {
  it('uses the label serving when it has full nutrition', () => {
    const r = fromProduct('012345678905', { product_name: 'Yogurt', brands: 'Acme, Other', serving_quantity: '170', nutriments: { 'energy-kcal_serving': 100, proteins_serving: 18, carbohydrates_serving: 6, fat_serving: 0 } })
    expect(r.complete).toBe(true)
    expect(r.food).toMatchObject({ brand: 'Acme', serving_size: 170, serving_unit: 'g', calories: 100, protein: 18, fat: 0 })
  })
  it('falls back to 100 g and converts kJ', () => {
    const r = fromProduct('1', { product_name: 'Oats', nutriments: { energy_100g: 1590, proteins_100g: 13, carbohydrates_100g: 68, fat_100g: 7 } })
    expect(r.food).toMatchObject({ serving_size: 100, calories: 380 })
  })
  it('marks missing nutrition incomplete instead of zero', () => {
    const r = fromProduct('1', { product_name: 'Mystery', nutriments: { 'energy-kcal_100g': 50 } })
    expect(r.complete).toBe(false)
    expect(r.food.protein).toBeNaN()
  })
  it('gives UPC and EAN forms one id', () => {
    expect(barcodeId('012345678905')).toBe(barcodeId('0012345678905'))
  })
})
