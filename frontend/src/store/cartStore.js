import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

const useCartStore = create(persist((set, get) => ({
  items: [],
  pickupMode: 'pickup', // 'pickup', 'delivery', or 'dine-in'
  tableNumber: '',
  configuredDeliveryFee: 50,
  deliveryFee: 0,
  eta: '15-20 Mins',
  appliedPromo: '',
  discountRate: 0,
  promoRule: null, // { code, type: 'percent' | 'flat', value, minSubtotal, maxDiscount, description }
  redeemFreeCup: false,
  freeCupValue: 120,

  applyPromoDetails: (rule) => set({
    appliedPromo: rule.code,
    discountRate: rule.type === 'percent' ? Number(rule.value || 0) / 100 : 0,
    promoRule: rule,
  }),

  clearPromo: () => set({ appliedPromo: '', discountRate: 0, promoRule: null }),

  applyPromoCode: (code) => {
    const formatted = String(code || '').toUpperCase().trim()
    const defaults = {
      CHIYA_LOVE: { code: 'CHIYA_LOVE', type: 'percent', value: 15, minSubtotal: 0, maxDiscount: 0 },
      '10_OFF': { code: '10_OFF', type: 'percent', value: 10, minSubtotal: 0, maxDiscount: 0 },
      FREE_MOMO: { code: 'FREE_MOMO', type: 'percent', value: 20, minSubtotal: 0, maxDiscount: 0 },
      BELBARI50: { code: 'BELBARI50', type: 'flat', value: 50, minSubtotal: 300, maxDiscount: 0 },
    }
    const found = defaults[formatted]
    if (!found) return false
    set({
      appliedPromo: found.code,
      discountRate: found.type === 'percent' ? found.value / 100 : 0,
      promoRule: found,
    })
    return true
  },

  setFreeCupRedemption: (enabled, value = 120) => set({
    redeemFreeCup: Boolean(enabled),
    freeCupValue: Number(value || 120),
  }),

  setConfiguredDeliveryFee: (fee) => set((state) => {
    const nextFee = Number(fee ?? 50)
    return {
      configuredDeliveryFee: nextFee,
      deliveryFee: state.pickupMode === 'delivery' ? nextFee : 0,
    }
  }),

  setTableNumber: (tableNumber) => set((state) => ({
    tableNumber,
    pickupMode: tableNumber ? 'dine-in' : (state.pickupMode === 'dine-in' ? 'pickup' : state.pickupMode),
    deliveryFee: tableNumber ? 0 : state.deliveryFee,
    eta: tableNumber ? '10-15 Mins' : state.eta,
  })),

  setPickupMode: (mode) => set((state) => ({
    pickupMode: mode,
    deliveryFee: mode === 'delivery' ? state.configuredDeliveryFee : 0,
    eta: mode === 'delivery' ? '30-40 Mins' : mode === 'dine-in' ? '10-15 Mins' : '15-20 Mins',
  })),

  addItem: (item, quantity = 1) => set((state) => {
    const qty = Math.max(1, quantity)
    const baseKey = item.comboId ? `combo-${item.comboId}` : `${item.id}`
    let cartItemId = baseKey
    if (item.options && Object.keys(item.options).length > 0) {
      const optionsString = Object.entries(item.options)
        .map(([k, v]) => `${k}:${v}`)
        .sort()
        .join('-')
      cartItemId = `${baseKey}-${optionsString}`
    }

    const existingItem = state.items.find((i) => i.cartItemId === cartItemId)
    if (existingItem) {
      return {
        items: state.items.map((i) =>
          i.cartItemId === cartItemId ? { ...i, quantity: i.quantity + qty } : i
        ),
      }
    }
    return { items: [...state.items, { ...item, cartItemId, quantity: qty }] }
  }),

  removeItem: (cartItemId) => set((state) => ({
    items: state.items.filter((i) => i.cartItemId !== cartItemId),
  })),

  updateQuantity: (cartItemId, quantity) => set((state) => ({
    items: state.items.map((i) =>
      i.cartItemId === cartItemId ? { ...i, quantity: Math.max(1, quantity) } : i
    ),
  })),

  clearCart: () => set({
    items: [],
    pickupMode: 'pickup',
    tableNumber: '',
    deliveryFee: 0,
    eta: '15-20 Mins',
    appliedPromo: '',
    discountRate: 0,
    promoRule: null,
    redeemFreeCup: false,
  }),

  getCartTotal: () => {
    return get().items.reduce((total, item) => total + (item.price * item.quantity), 0)
  },

  getOrderTotals: () => {
    const { items, deliveryFee, discountRate, promoRule, redeemFreeCup, freeCupValue } = get()
    const subtotal = items.reduce((total, item) => total + (item.price * item.quantity), 0)

    let promoDiscount = 0
    if (promoRule) {
      if (subtotal >= Number(promoRule.minSubtotal || 0)) {
        promoDiscount = promoRule.type === 'flat'
          ? Number(promoRule.value || 0)
          : Math.round(subtotal * (Number(promoRule.value || 0) / 100))
        if (promoRule.maxDiscount > 0) promoDiscount = Math.min(promoDiscount, promoRule.maxDiscount)
      }
    } else {
      promoDiscount = Math.round(subtotal * discountRate)
    }
    promoDiscount = Math.max(0, Math.min(promoDiscount, subtotal))

    const loyaltyDiscount = redeemFreeCup ? Math.min(Number(freeCupValue || 120), Math.max(0, subtotal - promoDiscount)) : 0
    const discount = promoDiscount + loyaltyDiscount
    const tax = Math.round(subtotal * 0.1)
    return {
      subtotal,
      promoDiscount,
      loyaltyDiscount,
      discount,
      tax,
      total: Math.max(0, subtotal - discount + deliveryFee + tax),
    }
  },

  getCartCount: () => {
    return get().items.reduce((count, item) => count + item.quantity, 0)
  },
}), {
  name: 'chiya_cart',
  storage: createJSONStorage(() => localStorage),
  partialize: ({
    items, pickupMode, tableNumber, configuredDeliveryFee, deliveryFee, eta, appliedPromo, discountRate, promoRule,
  }) => ({
    items, pickupMode, tableNumber, configuredDeliveryFee, deliveryFee, eta, appliedPromo, discountRate, promoRule,
  }),
}))

export default useCartStore
