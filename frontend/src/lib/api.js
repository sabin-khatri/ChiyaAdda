// API boundary for orders, bookings, promos, combos, loyalty, payments, and admin management.
const USE_MOCK = import.meta.env.VITE_USE_MOCK_API !== 'false'
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function requestJson(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body && !(options.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })

  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(payload?.message || `Request failed (${response.status})`)
  }
  return payload
}

const postJson = (path, data) => requestJson(path, {
  method: 'POST',
  body: JSON.stringify(data),
})

export const resolveAssetUrl = (url) => {
  if (!url) return ''
  if (/^https?:\/\//i.test(url) || url.startsWith('data:')) return url
  if (url.startsWith('/uploads/') && API_BASE_URL) return `${API_BASE_URL}${url}`
  return url
}

export const submitOrder = async (orderData) => {
  if (!USE_MOCK) return postJson('/api/orders', orderData)

  await delay(600)
  const orderRef = `ORD-${Math.floor(1000 + Math.random() * 9000)}`
  return {
    success: true,
    orderRef,
    message: 'Order placed successfully!',
    data: {
      ...orderData,
      id: orderRef,
      status: 'Pending',
      createdAt: new Date().toISOString(),
    },
  }
}

const normalizeMenuItem = (item) => ({
  ...item,
  id: item.legacyId ?? item.id,
  categoryId: item.categoryId,
  image: resolveAssetUrl(item.image),
})

export const getMenu = async () => {
  if (USE_MOCK) {
    const { menuItems } = await import('../data/mockMenu')
    return menuItems
  }
  return (await requestJson('/api/menu')).map(normalizeMenuItem)
}

export const getMenuReviews = async (legacyId) => {
  if (USE_MOCK) return []
  return requestJson(`/api/menu/${encodeURIComponent(legacyId)}/reviews`)
}

export const submitMenuReview = async (legacyId, data) => {
  if (USE_MOCK) {
    await delay(300)
    return {
      review: { _id: String(Date.now()), menuLegacyId: legacyId, ...data, createdAt: new Date().toISOString() },
      ratingAvg: Number(data.rating),
      ratingCount: 1,
    }
  }
  return postJson(`/api/menu/${encodeURIComponent(legacyId)}/reviews`, data)
}

export const getCombos = async () => {
  if (USE_MOCK) {
    return [
      {
        _id: 'demo-combo-1',
        title: 'Belbari Adda Combo',
        subtitle: '2x Classic Masala Chiya + 1x Chicken Momo',
        description: 'Our most loved evening hangout combo in Belbari.',
        itemsText: '2x Classic Masala Chiya, 1x Chicken Momo (Full)',
        originalPrice: 490,
        comboPrice: 410,
        image: '/images/masala-chiya.webp',
        badge: "Today's Special",
        isTodaysSpecial: true,
      },
      {
        _id: 'demo-combo-2',
        title: 'Morning Warmth Duo',
        subtitle: '1x Dudh Chiya + 1x Vegetable Samosa (2 pcs)',
        description: 'Start your morning with slow-brewed dudh chiya & crispy samosas.',
        itemsText: '1x Dudh Chiya, 1x Vegetable Samosa',
        originalPrice: 180,
        comboPrice: 150,
        image: '/images/dudh-chiya.jpg',
        badge: 'Morning Deal',
        isTodaysSpecial: false,
      },
    ]
  }
  const list = await requestJson('/api/combos')
  return list.map((c) => ({ ...c, image: resolveAssetUrl(c.image) }))
}

export const validatePromoCode = async (code, subtotal) => {
  if (USE_MOCK) {
    const formatted = String(code || '').toUpperCase().trim()
    const map = {
      '10_OFF': { type: 'percent', value: 10, minSubtotal: 0, description: '10% off on any order' },
      CHIYA_LOVE: { type: 'percent', value: 15, minSubtotal: 150, description: '15% off above Rs. 150' },
      FREE_MOMO: { type: 'percent', value: 20, minSubtotal: 250, description: '20% off above Rs. 250' },
      BELBARI50: { type: 'flat', value: 50, minSubtotal: 300, description: 'Flat Rs. 50 off above Rs. 300' },
    }
    const found = map[formatted]
    if (!found) throw new Error('Invalid promo code.')
    if (subtotal < found.minSubtotal) throw new Error(`Minimum order of Rs. ${found.minSubtotal} required.`)
    const discount = found.type === 'flat' ? Math.min(found.value, subtotal) : Math.round(subtotal * (found.value / 100))
    return { valid: true, code: formatted, ...found, discount }
  }
  return postJson('/api/promos/validate', { code, subtotal })
}

export const getCustomerLoyalty = async (phone) => {
  if (USE_MOCK) {
    return {
      phone,
      name: '',
      savedAddress: '',
      stamps: 3,
      stampsTarget: 9,
      freeCupCredits: 0,
      freeCupValue: 120,
      totalOrders: 0,
      recentOrders: [],
    }
  }
  return requestJson(`/api/customers/${encodeURIComponent(phone)}`)
}

export const spinCustomerWheel = async (phone) => {
  if (USE_MOCK) {
    await delay(300)
    const pool = [
      { label: '10% OFF', code: '10_OFF' },
      { label: '15% OFF', code: 'CHIYA_LOVE' },
      { label: '20% OFF', code: 'FREE_MOMO' },
    ]
    return {
      success: true,
      prize: pool[Math.floor(Math.random() * pool.length)],
      nextSpinAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    }
  }
  return postJson(`/api/customers/${encodeURIComponent(phone)}/spin`, {})
}

export const initiateEsewaPayment = (payload) => {
  if (USE_MOCK) {
    return Promise.resolve({
      sandbox: true,
      orderRef: payload.orderRef,
      total: payload.total || 0,
      fields: { transaction_uuid: `${payload.orderRef}-MOCK`, product_code: 'EPAYTEST' },
    })
  }
  return postJson('/api/payments/esewa/initiate', payload)
}

export const verifyEsewaPayment = (payload) => {
  if (USE_MOCK) {
    return Promise.resolve({ success: true, message: 'eSewa test payment verified!' })
  }
  return postJson('/api/payments/esewa/verify', payload)
}

export const initiateKhaltiPayment = (payload) => {
  if (USE_MOCK) {
    return Promise.resolve({ sandbox: true, pidx: `KHALTI-MOCK-${Date.now()}`, orderRef: payload.orderRef })
  }
  return postJson('/api/payments/khalti/initiate', payload)
}

export const verifyKhaltiPayment = (payload) => {
  if (USE_MOCK) {
    return Promise.resolve({ success: true, message: 'Khalti test payment verified!' })
  }
  return postJson('/api/payments/khalti/verify', payload)
}

export const getAvailableSlots = async (date) => {
  if (!USE_MOCK) {
    return requestJson(`/api/slots?date=${encodeURIComponent(date)}`)
  }

  await delay(500)
  return [
    { id: 'slot-1', time: '11:00 AM', available: true },
    { id: 'slot-2', time: '12:30 PM', available: true },
    { id: 'slot-3', time: '02:00 PM', available: false },
    { id: 'slot-4', time: '03:30 PM', available: true },
    { id: 'slot-5', time: '05:00 PM', available: true },
    { id: 'slot-6', time: '06:30 PM', available: true },
    { id: 'slot-7', time: '08:00 PM', available: false },
  ]
}

export const submitTableBooking = async (bookingData) => {
  if (!USE_MOCK) return postJson('/api/bookings', bookingData)

  await delay(600)
  const bookingRef = `RES-${Math.floor(1000 + Math.random() * 9000)}`
  return {
    success: true,
    bookingRef,
    message: 'Table booked successfully!',
    data: {
      ...bookingData,
      id: bookingRef,
      status: 'Confirmed',
      createdAt: new Date().toISOString(),
    },
  }
}

export const adminLogin = (credentials) => postJson('/api/admin/login', credentials)

const adminRequest = async (path, options = {}) => {
  const token = sessionStorage.getItem('chiya_admin_token') || ''
  const isFormData = options.body instanceof FormData
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body && !isFormData ? { 'Content-Type': 'application/json' } : {}),
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  })

  const payload = await response.json().catch(() => null)
  if (response.status === 401) {
    sessionStorage.removeItem('chiya_admin_token')
    sessionStorage.removeItem('chiya_admin_session')
    throw new Error(payload?.message || 'Admin session expired. Please log in again.')
  }
  if (!response.ok) {
    throw new Error(payload?.message || `Request failed (${response.status})`)
  }
  return payload
}

export const uploadAdminImage = async (file) => {
  if (USE_MOCK) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve({ url: String(reader.result || ''), storage: 'preview' })
      reader.onerror = () => reject(new Error('Could not read file.'))
      reader.readAsDataURL(file)
    })
  }
  const form = new FormData()
  form.append('image', file)
  const res = await adminRequest('/api/admin/upload', { method: 'POST', body: form })
  return { ...res, url: resolveAssetUrl(res.url) }
}

export const getAdminOrders = () => adminRequest('/api/admin/orders')
export const createAdminPosOrder = (payload) => adminRequest('/api/admin/pos-order', {
  method: 'POST',
  body: JSON.stringify(payload),
})
export const getAdminMenu = async () => (await adminRequest('/api/admin/menu')).map(normalizeMenuItem)
export const createAdminMenuItem = async (item) => normalizeMenuItem(await adminRequest('/api/admin/menu', {
  method: 'POST',
  body: JSON.stringify(item),
}))
export const updateAdminMenuItem = async (id, item) => normalizeMenuItem(await adminRequest(`/api/admin/menu/${encodeURIComponent(id)}`, {
  method: 'PATCH',
  body: JSON.stringify(item),
}))
export const deleteAdminMenuItem = (id) => adminRequest(`/api/admin/menu/${encodeURIComponent(id)}`, { method: 'DELETE' })
export const updateAdminOrder = (orderRef, statusOrUpdates) => {
  const body = typeof statusOrUpdates === 'string'
    ? { status: statusOrUpdates }
    : statusOrUpdates
  return adminRequest(`/api/admin/orders/${encodeURIComponent(orderRef)}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
}

export const getOrder = async (orderRef) => {
  const order = await requestJson(`/api/orders/${encodeURIComponent(orderRef)}`)
  return {
    ...order,
    id: order.orderRef,
    customer: order.customerName,
    date: new Date(order.createdAt).toLocaleString('en-US'),
  }
}

export const lookupOrders = async (query) => {
  if (USE_MOCK) return []
  return requestJson(`/api/orders/lookup?query=${encodeURIComponent(query)}`)
}

export const getStoreSettings = () => {
  if (USE_MOCK) return Promise.resolve(null)
  return requestJson('/api/settings')
}

export const updateAdminSettings = (settings) => adminRequest('/api/admin/settings', {
  method: 'PATCH',
  body: JSON.stringify(settings),
})

export const submitContactMessage = async (data) => {
  if (USE_MOCK) {
    await delay(500)
    return { success: true, message: 'Message saved (demo mode)!' }
  }
  return postJson('/api/contact', data)
}

export const getAdminBookings = () => adminRequest('/api/admin/bookings')
export const getAdminTables = () => adminRequest('/api/admin/tables')
export const settleAdminTable = (tableId, payload = {}) => adminRequest(`/api/admin/tables/${encodeURIComponent(tableId)}/settle`, {
  method: 'POST',
  body: JSON.stringify(payload),
})
export const updateAdminBooking = (bookingRef, status) => adminRequest(`/api/admin/bookings/${encodeURIComponent(bookingRef)}`, {
  method: 'PATCH',
  body: JSON.stringify({ status }),
})

export const getAdminMessages = () => adminRequest('/api/admin/messages')
export const updateAdminMessage = (id, status) => adminRequest(`/api/admin/messages/${encodeURIComponent(id)}`, {
  method: 'PATCH',
  body: JSON.stringify({ status }),
})

export const changeAdminPassword = (payload) => adminRequest('/api/admin/password', {
  method: 'POST',
  body: JSON.stringify(payload),
})

export const getAdminPromos = () => adminRequest('/api/admin/promos')
export const createAdminPromo = (promo) => adminRequest('/api/admin/promos', { method: 'POST', body: JSON.stringify(promo) })
export const updateAdminPromo = (id, promo) => adminRequest(`/api/admin/promos/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(promo) })
export const deleteAdminPromo = (id) => adminRequest(`/api/admin/promos/${encodeURIComponent(id)}`, { method: 'DELETE' })

export const getAdminCombos = async () => {
  const list = await adminRequest('/api/admin/combos')
  return list.map((c) => ({ ...c, image: resolveAssetUrl(c.image) }))
}
export const createAdminCombo = (combo) => adminRequest('/api/admin/combos', { method: 'POST', body: JSON.stringify(combo) })
export const updateAdminCombo = (id, combo) => adminRequest(`/api/admin/combos/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(combo) })
export const deleteAdminCombo = (id) => adminRequest(`/api/admin/combos/${encodeURIComponent(id)}`, { method: 'DELETE' })

export const downloadAdminCsvReport = async () => {
  const token = sessionStorage.getItem('chiya_admin_token') || ''
  const response = await fetch(`${API_BASE_URL}/api/admin/analytics/export`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!response.ok) throw new Error('Could not export CSV report.')
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `chiyaghar-orders-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

// Community Brew Lab Recipes
export const getBrewRecipes = async () => {
  if (USE_MOCK) {
    return [
      {
        _id: 'demo-brew-1',
        title: 'Belbari Evening Kadak',
        authorName: 'Aarav T.',
        steepTime: 5,
        milkLevel: 45,
        sugarLevel: 60,
        spices: { ginger: true, cardamom: true, cinnamon: true, cloves: false },
        tasteName: 'Perfect Masala Chiya',
        likes: 14,
      },
    ]
  }
  return requestJson('/api/brews')
}
export const createBrewRecipe = (data) => {
  if (USE_MOCK) return Promise.resolve({ _id: String(Date.now()), ...data, likes: 1 })
  return postJson('/api/brews', data)
}
export const likeBrewRecipe = (id) => {
  if (USE_MOCK) return Promise.resolve({ _id: id, likes: 15 })
  return postJson(`/api/brews/${encodeURIComponent(id)}/like`, {})
}

// Gift Vouchers
export const createGiftVoucher = (data) => {
  if (USE_MOCK) {
    return Promise.resolve({
      code: `GIFT-${Math.floor(1000 + Math.random() * 9000)}-99`,
      ...data,
      balance: Number(data.amount),
    })
  }
  return postJson('/api/vouchers/create', data)
}
export const getAdminVouchers = () => adminRequest('/api/admin/vouchers')

// Shared Group Table Ordering
export const getTableSession = async (tableId) => {
  if (USE_MOCK) return { tableId, sessionCode: `${tableId}-DEMO`, items: [], status: 'open' }
  return requestJson(`/api/table-sessions/${encodeURIComponent(tableId)}`)
}
export const addTableSessionItem = (sessionCode, item) => {
  if (USE_MOCK) return Promise.resolve(null)
  return postJson(`/api/table-sessions/${encodeURIComponent(sessionCode)}/items`, item)
}
export const removeTableSessionItem = (sessionCode, itemKey) => {
  if (USE_MOCK) return Promise.resolve(null)
  return requestJson(`/api/table-sessions/${encodeURIComponent(sessionCode)}/items/${encodeURIComponent(itemKey)}`, {
    method: 'DELETE',
  })
}
export const closeTableSession = (sessionCode) => {
  if (USE_MOCK) return Promise.resolve(null)
  return postJson(`/api/table-sessions/${encodeURIComponent(sessionCode)}/close`, {})
}

// Admin Staff, Inventory & Expenses
export const getAdminStaff = () => adminRequest('/api/admin/staff')
export const createAdminStaff = (staff) => adminRequest('/api/admin/staff', { method: 'POST', body: JSON.stringify(staff) })
export const deleteAdminStaff = (id) => adminRequest(`/api/admin/staff/${encodeURIComponent(id)}`, { method: 'DELETE' })

export const getAdminInventory = () => adminRequest('/api/admin/inventory')
export const createAdminInventory = (item) => adminRequest('/api/admin/inventory', { method: 'POST', body: JSON.stringify(item) })
export const updateAdminInventory = (id, updates) => adminRequest(`/api/admin/inventory/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(updates) })
export const deleteAdminInventory = (id) => adminRequest(`/api/admin/inventory/${encodeURIComponent(id)}`, { method: 'DELETE' })

export const getAdminExpenses = () => adminRequest('/api/admin/expenses')
export const createAdminExpense = (expense) => adminRequest('/api/admin/expenses', { method: 'POST', body: JSON.stringify(expense) })
export const deleteAdminExpense = (id) => adminRequest(`/api/admin/expenses/${encodeURIComponent(id)}`, { method: 'DELETE' })

