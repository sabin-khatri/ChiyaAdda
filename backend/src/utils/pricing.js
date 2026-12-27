// Server-side customization and Brew Lab pricing rules to prevent client price tampering.
export const customizationModifiers = {
  'milk-tea': { milk: { Extra: 15 } },
  'black-tea': {},
  'ginger-tea': { lemon: { Extra: 10 } },
  'honey-ginger-tea': {},
  'mint-tea': {},
  'cappuccino': {
    size: { Large: 40 },
    milk: { Oat: 25, Almond: 25 },
  },
  'espresso': {
    shots: { Double: 50 },
    serve: { Biscuit: 20 },
  },
  'iced-latte': {
    size: { Large: 40 },
    milk: { Oat: 25, Almond: 25 },
  },
  'momo': {
    portion: { 'Full (10 pcs)': 50 },
    style: { Fried: 30, Jhol: 40 },
  },
  'samosa': {
    quantity: { '2 pcs': 80, '4 pcs': 240 },
  },
  'fries': {
    size: { Large: 60 },
    seasoning: { 'Peri Peri': 20, Cheese: 35 },
    dip: { 'Garlic Mayo': 15 },
  },
  'brownie': {
    addon: { 'Ice Cream': 80, 'Whipped Cream': 40 },
  },
}

const legacyIdTemplateMap = {
  1: 'milk-tea',
  2: 'milk-tea',
  3: 'black-tea',
  4: 'ginger-tea',
  5: 'honey-ginger-tea',
  6: 'mint-tea',
  7: 'cappuccino',
  8: 'momo',
  9: 'espresso',
  10: 'iced-latte',
  11: 'samosa',
  12: 'fries',
  13: 'brownie',
}

export function calculateItemUnitPrice(menuItem, options = {}) {
  const basePrice = Number(menuItem.price || 0)
  const templateKey = menuItem.customizationId || legacyIdTemplateMap[menuItem.legacyId]
  const rules = customizationModifiers[templateKey]
  let total = basePrice

  if (rules && options && typeof options === 'object') {
    for (const [groupId, value] of Object.entries(options)) {
      const mod = rules[groupId]?.[value]
      if (typeof mod === 'number' && mod > 0) total += mod
    }
  }

  // Brew Lab custom spice add-on verification (cardamom/cinnamon/cloves/extra steep)
  if (options && typeof options === 'object' && options.Brew && options.Spices) {
    const spiceList = String(options.Spices)
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s && s !== 'none')
    if (spiceList.length > 2) {
      total += (spiceList.length - 2) * 10
    }
  }

  return total
}

export function calculatePromoDiscount(subtotal, promo) {
  if (!promo || !promo.active) return 0
  if (promo.expiresAt && new Date(promo.expiresAt).getTime() < Date.now()) return 0
  if (subtotal < Number(promo.minSubtotal || 0)) return 0

  let discount = promo.type === 'flat'
    ? Number(promo.value || 0)
    : Math.round(subtotal * (Number(promo.value || 0) / 100))

  if (promo.maxDiscount > 0) {
    discount = Math.min(discount, promo.maxDiscount)
  }
  return Math.max(0, Math.min(discount, subtotal))
}

export const belbariDeliveryZones = {
  chowk: { id: 'chowk', label: 'Belbari Chowk Core (0–1.5 km)', fee: 30 },
  highway: { id: 'highway', label: 'Belbari Highway / Ward 1–5 (1.5–4 km)', fee: 50 },
  outer: { id: 'outer', label: 'Outer Belbari / Laxmimarga (4–7 km)', fee: 80 },
}

export function getZoneDeliveryFee(zoneId, fallbackFee = 50) {
  if (zoneId && belbariDeliveryZones[zoneId]) {
    return belbariDeliveryZones[zoneId].fee
  }
  return Number(fallbackFee ?? 50)
}

