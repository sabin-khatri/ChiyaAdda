import test from 'node:test'
import assert from 'node:assert/strict'
import {
  calculateItemUnitPrice,
  calculatePromoDiscount,
  getZoneDeliveryFee,
} from '../src/utils/pricing.js'

test('calculateItemUnitPrice adds server-side modifiers for customized items', () => {
  const cappuccino = { legacyId: 7, price: 220, customizationId: 'cappuccino' }
  assert.equal(calculateItemUnitPrice(cappuccino, { size: 'Large', milk: 'Oat' }), 285)
  assert.equal(calculateItemUnitPrice(cappuccino, { size: 'Regular', milk: 'Whole' }), 220)
})

test('calculateItemUnitPrice adds Brew Lab extra spice charge beyond 2 spices', () => {
  const masala = { legacyId: 1, price: 120 }
  assert.equal(
    calculateItemUnitPrice(masala, { Brew: '4m', Spices: 'ginger, cardamom, cinnamon, cloves' }),
    140,
  )
  assert.equal(
    calculateItemUnitPrice(masala, { Brew: '3m', Spices: 'ginger, cardamom' }),
    120,
  )
})

test('calculatePromoDiscount respects percentage cap, minSubtotal, and expiry', () => {
  const pctPromo = { active: true, type: 'percent', value: 20, minSubtotal: 200, maxDiscount: 100 }
  assert.equal(calculatePromoDiscount(150, pctPromo), 0)
  assert.equal(calculatePromoDiscount(300, pctPromo), 60)
  assert.equal(calculatePromoDiscount(1000, pctPromo), 100)

  const expired = { active: true, type: 'flat', value: 50, expiresAt: '2020-01-01T00:00:00Z' }
  assert.equal(calculatePromoDiscount(300, expired), 0)

  const flat = { active: true, type: 'flat', value: 500 }
  assert.equal(calculatePromoDiscount(300, flat), 300)
})

test('getZoneDeliveryFee returns Belbari zone fees or fallback', () => {
  assert.equal(getZoneDeliveryFee('chowk', 50), 30)
  assert.equal(getZoneDeliveryFee('highway', 50), 50)
  assert.equal(getZoneDeliveryFee('outer', 50), 80)
  assert.equal(getZoneDeliveryFee('unknown', 65), 65)
})
