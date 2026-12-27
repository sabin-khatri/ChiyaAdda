import 'dotenv/config'
import http from 'node:http'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import mongoose from 'mongoose'
import swaggerUi from 'swagger-ui-express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { randomInt } from 'node:crypto'
import { Server as SocketIOServer } from 'socket.io'

import MenuItem from './models/MenuItem.js'
import Order from './models/Order.js'
import Booking from './models/Booking.js'
import Admin from './models/Admin.js'
import ContactMessage from './models/ContactMessage.js'
import StoreSettings from './models/StoreSettings.js'
import PromoCode from './models/PromoCode.js'
import ComboDeal from './models/ComboDeal.js'
import CustomerLoyalty from './models/CustomerLoyalty.js'
import MenuReview from './models/MenuReview.js'
import InventoryItem from './models/InventoryItem.js'
import Expense from './models/Expense.js'
import BrewRecipe from './models/BrewRecipe.js'
import GiftVoucher from './models/GiftVoucher.js'
import TableSession from './models/TableSession.js'
import requireAdmin, { requireRole } from './middleware/requireAdmin.js'
import { calculateItemUnitPrice, calculatePromoDiscount, getZoneDeliveryFee } from './utils/pricing.js'
import { uploadsDir, imageUploadMiddleware, maybeUploadToCloudinary } from './utils/upload.js'
import { createEsewaPayload, verifyEsewaSignature, initiateKhaltiPayment, verifyKhaltiPayment } from './utils/payments.js'
import { ensureSeedDefaults } from './seed.js'

const app = express()
const httpServer = http.createServer(app)

const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean)

const isOriginAllowed = (origin) => {
  if (!origin || allowedOrigins.includes(origin)) return true
  if (process.env.NODE_ENV !== 'production' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
    return true
  }
  return false
}

const io = new SocketIOServer(httpServer, {
  cors: {
    origin(origin, callback) {
      if (isOriginAllowed(origin)) return callback(null, true)
      return callback(new Error('Not allowed by CORS'))
    },
    credentials: true,
  },
})

io.on('connection', (socket) => {
  socket.on('join:admin', (token) => {
    try {
      if (!token || !process.env.JWT_SECRET) return
      const payload = jwt.verify(String(token), process.env.JWT_SECRET)
      if (payload?.id) socket.join('admin')
    } catch {
      // invalid token ignored
    }
  })

  socket.on('join:order', (orderRef) => {
    if (orderRef) socket.join(`order:${String(orderRef).trim()}`)
  })

  socket.on('join:table', (sessionCode) => {
    if (sessionCode) socket.join(`table:${String(sessionCode).toUpperCase().trim()}`)
  })
})

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: false,
}))

app.use(cors({
  origin(origin, callback) {
    if (isOriginAllowed(origin)) return callback(null, true)
    return callback(new Error('Not allowed by CORS'))
  },
}))
app.use(express.json({ limit: '2mb' }))
app.use('/uploads', express.static(uploadsDir))

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many login attempts. Please wait 15 minutes and try again.' },
})

const publicWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 80,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests right now. Please wait a moment and try again.' },
})

const openApiSpec = {
  openapi: '3.0.3',
  info: { title: 'Chiya Ghar API', version: '2.0.0', description: 'API documentation for Chiya Ghar Belbari.' },
  servers: [{ url: 'http://localhost:3000', description: 'Local development server' }],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
  },
  paths: {
    '/api/health': { get: { summary: 'Check API and database status', responses: { 200: { description: 'Health status' } } } },
    '/api/menu': { get: { summary: 'List available menu items', responses: { 200: { description: 'Menu items' } } } },
    '/api/combos': { get: { summary: 'List active combo deals', responses: { 200: { description: 'Combo deals' } } } },
    '/api/promos/validate': { post: { summary: 'Validate a promo code', responses: { 200: { description: 'Valid promo discount' } } } },
    '/api/orders': { post: { summary: 'Place an order', responses: { 201: { description: 'Order created' } } } },
    '/api/orders/{orderRef}': { get: { summary: 'Get an order by reference', responses: { 200: { description: 'Order details' } } } },
    '/api/customers/{phone}': { get: { summary: 'Get customer loyalty stamps & order history', responses: { 200: { description: 'Customer loyalty profile' } } } },
    '/api/bookings': { post: { summary: 'Book a table', responses: { 201: { description: 'Booking created' } } } },
  },
}
app.get('/api-docs.json', (_req, res) => res.json(openApiSpec))
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiSpec))

const slots = ['11:00 AM', '12:30 PM', '02:00 PM', '03:30 PM', '05:00 PM', '06:30 PM', '08:00 PM']
const tableCapacities = { T1: 2, T2: 4, T3: 6, T4: 2, T5: 4, T6: 6 }

const getLocalTodayStr = () => {
  const now = new Date()
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 10)
}

const getStoreSettings = async () => {
  let settings = await StoreSettings.findOne({ key: 'main' }).lean()
  if (!settings) {
    settings = (await StoreSettings.create({ key: 'main' })).toObject()
  }
  return settings
}

const serializeOrder = (order) => ({
  ...order,
  id: order.orderRef,
  customer: order.customerName,
  date: new Date(order.createdAt).toLocaleString('en-US'),
})

const emitOrderEvent = (eventName, order) => {
  const payload = serializeOrder(order.toObject ? order.toObject() : order)
  io.to('admin').emit(eventName, payload)
  io.to(`order:${payload.orderRef}`).emit(eventName, payload)
}

app.get('/', (_req, res) => {
  res.json({
    app: 'Chiya Ghar Belbari API',
    status: 'running',
    docs: '/api-docs',
    health: '/api/health',
  })
})

app.get('/api/health', (_req, res) => res.json({ ok: true, database: mongoose.connection.name || 'disconnected' }))

app.get('/api/settings', async (_req, res, next) => {
  try { res.json(await getStoreSettings()) } catch (error) { next(error) }
})

app.get('/api/menu', async (_req, res, next) => {
  try { res.json(await MenuItem.find({ available: true }).sort({ legacyId: 1 }).lean()) } catch (error) { next(error) }
})

app.get('/api/menu/:legacyId/reviews', async (req, res, next) => {
  try {
    const legacyId = Number(req.params.legacyId)
    if (!Number.isInteger(legacyId)) return res.status(400).json({ message: 'Invalid menu item id.' })
    const reviews = await MenuReview.find({ menuLegacyId: legacyId }).sort({ createdAt: -1 }).limit(30).lean()
    res.json(reviews)
  } catch (error) { next(error) }
})

app.post('/api/menu/:legacyId/reviews', publicWriteLimiter, async (req, res, next) => {
  try {
    const legacyId = Number(req.params.legacyId)
    const { customerName, phone = '', rating, comment = '' } = req.body
    const numericRating = Number(rating)
    if (!Number.isInteger(legacyId) || !customerName?.trim() || !Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ message: 'Please provide your name and a rating between 1 and 5.' })
    }
    const menuItem = await MenuItem.findOne({ legacyId })
    if (!menuItem) return res.status(404).json({ message: 'Menu item not found.' })

    const review = await MenuReview.create({
      menuLegacyId: legacyId,
      customerName: customerName.trim(),
      phone: String(phone || '').trim(),
      rating: numericRating,
      comment: String(comment || '').trim().slice(0, 400),
    })

    const stats = await MenuReview.aggregate([
      { $match: { menuLegacyId: legacyId } },
      { $group: { _id: '$menuLegacyId', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ])
    const ratingAvg = stats[0] ? Number(stats[0].avg.toFixed(1)) : numericRating
    const ratingCount = stats[0]?.count || 1
    await MenuItem.updateOne({ legacyId }, { $set: { ratingAvg, ratingCount } })

    res.status(201).json({ review, ratingAvg, ratingCount })
  } catch (error) { next(error) }
})

app.get('/api/combos', async (_req, res, next) => {
  try {
    res.json(await ComboDeal.find({ active: true }).sort({ isTodaysSpecial: -1, createdAt: -1 }).lean())
  } catch (error) { next(error) }
})

app.post('/api/promos/validate', async (req, res, next) => {
  try {
    const code = String(req.body.code || '').toUpperCase().trim()
    const subtotal = Number(req.body.subtotal || 0)
    if (!code) return res.status(400).json({ message: 'Enter a promo or gift code.' })

    const promo = await PromoCode.findOne({ code }).lean()
    if (promo) {
      if (!promo.active) return res.status(400).json({ message: 'This promo code is paused.' })
      if (promo.expiresAt && new Date(promo.expiresAt).getTime() < Date.now()) {
        return res.status(400).json({ message: 'This promo code has expired.' })
      }
      if (subtotal < Number(promo.minSubtotal || 0)) {
        return res.status(400).json({ message: `Minimum order of Rs. ${promo.minSubtotal} required for ${promo.code}.` })
      }
      const discount = calculatePromoDiscount(subtotal, promo)
      return res.json({
        valid: true,
        code: promo.code,
        type: promo.type,
        value: promo.value,
        minSubtotal: promo.minSubtotal,
        maxDiscount: promo.maxDiscount,
        description: promo.description,
        discount,
      })
    }

    const voucher = await GiftVoucher.findOne({ code, active: true }).lean()
    if (!voucher || voucher.balance <= 0) {
      return res.status(404).json({ message: 'Invalid or already redeemed promo/gift code.' })
    }
    const discount = Math.min(Number(voucher.balance), Math.max(0, subtotal))
    res.json({
      valid: true,
      isGiftVoucher: true,
      code: voucher.code,
      type: 'flat',
      value: voucher.balance,
      minSubtotal: 0,
      maxDiscount: 0,
      description: `Gift Voucher from ${voucher.senderName}`,
      discount,
    })
  } catch (error) { next(error) }
})

app.get('/api/brews', async (_req, res, next) => {
  try {
    res.json(await BrewRecipe.find().sort({ likes: -1, createdAt: -1 }).limit(30).lean())
  } catch (error) { next(error) }
})

app.post('/api/brews', publicWriteLimiter, async (req, res, next) => {
  try {
    const { title, authorName, steepTime, milkLevel, sugarLevel, spices = {}, tasteName = 'Custom Belbari Brew' } = req.body
    if (!title?.trim() || !authorName?.trim()) {
      return res.status(400).json({ message: 'Provide a recipe name and your name.' })
    }
    const recipe = await BrewRecipe.create({
      title: title.trim().slice(0, 60),
      authorName: authorName.trim().slice(0, 40),
      steepTime: Math.min(10, Math.max(1, Number(steepTime || 3))),
      milkLevel: Math.min(80, Math.max(0, Number(milkLevel ?? 40))),
      sugarLevel: Math.min(100, Math.max(0, Number(sugarLevel ?? 50))),
      spices: {
        ginger: Boolean(spices.ginger),
        cardamom: Boolean(spices.cardamom),
        cinnamon: Boolean(spices.cinnamon),
        cloves: Boolean(spices.cloves),
      },
      tasteName: String(tasteName || 'Custom Belbari Brew').trim(),
    })
    res.status(201).json(recipe)
  } catch (error) { next(error) }
})

app.post('/api/brews/:id/like', publicWriteLimiter, async (req, res, next) => {
  try {
    const recipe = await BrewRecipe.findByIdAndUpdate(
      req.params.id,
      { $inc: { likes: 1 } },
      { new: true },
    ).lean()
    if (!recipe) return res.status(404).json({ message: 'Recipe not found.' })
    res.json(recipe)
  } catch (error) { next(error) }
})

app.post('/api/vouchers/create', publicWriteLimiter, async (req, res, next) => {
  try {
    const { senderName, recipientName, amount, message = '' } = req.body
    const amt = Number(amount)
    if (!senderName?.trim() || !recipientName?.trim() || !Number.isFinite(amt) || amt < 50 || amt > 5000) {
      return res.status(400).json({ message: 'Provide sender, recipient, and amount between Rs. 50 and Rs. 5000.' })
    }
    const code = `GIFT-${randomInt(1000, 9999)}-${randomInt(10, 99)}`
    const voucher = await GiftVoucher.create({
      code,
      amount: amt,
      balance: amt,
      senderName: senderName.trim(),
      recipientName: recipientName.trim(),
      message: String(message || '').trim().slice(0, 200),
      active: true,
    })
    res.status(201).json(voucher)
  } catch (error) { next(error) }
})

app.get('/api/table-sessions/:tableId', async (req, res, next) => {
  try {
    const tableId = String(req.params.tableId || '').toUpperCase().trim()
    if (!tableId) return res.status(400).json({ message: 'Table ID is required.' })
    let session = await TableSession.findOne({ tableId, status: 'open' }).lean()
    if (!session) {
      session = (await TableSession.create({
        tableId,
        sessionCode: `${tableId}-${randomInt(100, 999)}`,
        items: [],
      })).toObject()
    }
    res.json(session)
  } catch (error) { next(error) }
})

app.post('/api/table-sessions/:sessionCode/items', publicWriteLimiter, async (req, res, next) => {
  try {
    const sessionCode = String(req.params.sessionCode || '').toUpperCase().trim()
    const { id, comboId = '', name, price, image = '', quantity = 1, options = null, addedBy = 'Guest' } = req.body
    if (!name || Number(price) < 0) return res.status(400).json({ message: 'Invalid item.' })
    const session = await TableSession.findOne({ sessionCode, status: 'open' })
    if (!session) return res.status(404).json({ message: 'Table session not found or closed.' })

    const itemKey = `${comboId ? `c-${comboId}` : id}-${Date.now().toString().slice(-4)}-${randomInt(10, 99)}`
    session.items.push({
      itemKey,
      id: id ? Number(id) : undefined,
      comboId: comboId || undefined,
      name,
      price: Number(price),
      image,
      quantity: Math.max(1, Number(quantity || 1)),
      options,
      addedBy: String(addedBy || 'Guest').trim().slice(0, 25),
    })
    await session.save()
    io.to(`table:${sessionCode}`).emit('table:updated', session.toObject())
    res.status(201).json(session)
  } catch (error) { next(error) }
})

app.delete('/api/table-sessions/:sessionCode/items/:itemKey', async (req, res, next) => {
  try {
    const sessionCode = String(req.params.sessionCode || '').toUpperCase().trim()
    const session = await TableSession.findOne({ sessionCode, status: 'open' })
    if (!session) return res.status(404).json({ message: 'Table session not found.' })
    session.items = session.items.filter((it) => it.itemKey !== req.params.itemKey)
    await session.save()
    io.to(`table:${sessionCode}`).emit('table:updated', session.toObject())
    res.json(session)
  } catch (error) { next(error) }
})

app.post('/api/table-sessions/:sessionCode/close', async (req, res, next) => {
  try {
    const sessionCode = String(req.params.sessionCode || '').toUpperCase().trim()
    const session = await TableSession.findOneAndUpdate(
      { sessionCode, status: 'open' },
      { $set: { status: 'checked_out' } },
      { new: true },
    ).lean()
    if (!session) return res.status(404).json({ message: 'Session not found.' })
    io.to(`table:${sessionCode}`).emit('table:updated', session)
    res.json(session)
  } catch (error) { next(error) }
})

app.get('/api/customers/:phone', async (req, res, next) => {
  try {
    const phone = String(req.params.phone || '').trim()
    if (!/^\d{10}$/.test(phone)) return res.status(400).json({ message: 'Enter a valid 10-digit phone number.' })
    const settings = await getStoreSettings()
    const profile = await CustomerLoyalty.findOne({ phone }).lean()
    const recentOrders = await Order.find({ phone }).sort({ createdAt: -1 }).limit(10).lean()

    const cooldownMs = 24 * 60 * 60 * 1000
    const lastSpinMs = profile?.lastSpinAt ? new Date(profile.lastSpinAt).getTime() : 0
    const nextSpinAt = lastSpinMs && (Date.now() - lastSpinMs < cooldownMs)
      ? new Date(lastSpinMs + cooldownMs).toISOString()
      : null

    res.json({
      phone,
      name: profile?.name || recentOrders[0]?.customerName || '',
      savedAddress: profile?.savedAddress || '',
      stamps: profile?.stamps || 0,
      stampsTarget: Number(settings.stampsForFreeCup || 9),
      freeCupCredits: profile?.freeCupCredits || 0,
      freeCupValue: Number(settings.freeCupValue || 120),
      totalOrders: profile?.totalOrders || recentOrders.length,
      totalSpent: profile?.totalSpent || 0,
      lastSpinAt: profile?.lastSpinAt || null,
      lastSpinCode: profile?.lastSpinCode || '',
      lastSpinLabel: profile?.lastSpinLabel || '',
      nextSpinAt,
      recentOrders: recentOrders.map(serializeOrder),
    })
  } catch (error) { next(error) }
})

app.post('/api/customers/:phone/spin', publicWriteLimiter, async (req, res, next) => {
  try {
    const phone = String(req.params.phone || '').trim()
    if (!/^\d{10}$/.test(phone)) return res.status(400).json({ message: 'Enter a valid 10-digit phone number to spin.' })

    const cooldownMs = 24 * 60 * 60 * 1000
    let profile = await CustomerLoyalty.findOne({ phone })
    if (profile?.lastSpinAt && (Date.now() - new Date(profile.lastSpinAt).getTime() < cooldownMs)) {
      const nextSpinAt = new Date(new Date(profile.lastSpinAt).getTime() + cooldownMs).toISOString()
      return res.status(429).json({
        message: 'Daily spin already used for this phone number.',
        nextSpinAt,
        lastSpinCode: profile.lastSpinCode,
        lastSpinLabel: profile.lastSpinLabel,
      })
    }

    const activePromos = await PromoCode.find({
      active: true,
      $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
    }).lean()

    const fallbackSectors = [
      { label: '10% OFF', code: '10_OFF' },
      { label: '15% OFF', code: 'CHIYA_LOVE' },
      { label: '20% OFF', code: 'FREE_MOMO' },
    ]
    const pool = activePromos.length
      ? activePromos.map((p) => ({
          label: p.type === 'flat' ? `Rs. ${p.value} OFF` : `${p.value}% OFF`,
          code: p.code,
        }))
      : fallbackSectors

    const picked = pool[randomInt(0, pool.length)]
    const now = new Date()

    profile = await CustomerLoyalty.findOneAndUpdate(
      { phone },
      {
        $set: {
          lastSpinAt: now,
          lastSpinCode: picked.code,
          lastSpinLabel: picked.label,
        },
        $setOnInsert: { phone },
      },
      { new: true, upsert: true },
    )

    res.json({
      success: true,
      prize: picked,
      nextSpinAt: new Date(now.getTime() + cooldownMs).toISOString(),
    })
  } catch (error) { next(error) }
})

app.post('/api/orders', publicWriteLimiter, async (req, res, next) => {
  try {
    const {
      customerName,
      phone,
      address = '',
      cartItems,
      appliedPromo = '',
      redeemFreeCup = false,
      notes = '',
      paymentMethod = 'cod',
      paymentRef = '',
      tableNumber = '',
      scheduledFor = 'ASAP',
      deliveryZone = '',
      mode,
    } = req.body

    if (
      !customerName?.trim() ||
      !/^\d{10}$/.test(phone || '') ||
      !Array.isArray(cartItems) ||
      !cartItems.length ||
      !['pickup', 'delivery', 'dine-in'].includes(mode) ||
      !['cod', 'qr', 'esewa', 'khalti'].includes(paymentMethod)
    ) {
      return res.status(400).json({ message: 'Please provide valid customer, phone, items, and fulfillment details.' })
    }
    if (mode === 'delivery' && !address.trim()) return res.status(400).json({ message: 'Delivery address is required.' })

    const menuCartItems = cartItems.filter((item) => !item.comboId)
    const comboCartItems = cartItems.filter((item) => Boolean(item.comboId))

    const ids = menuCartItems.map((item) => Number(item.id))
    const menu = ids.length ? await MenuItem.find({ legacyId: { $in: ids }, available: true }).lean() : []
    if (menu.length !== new Set(ids).size) {
      return res.status(400).json({ message: 'One or more menu items are unavailable. Please refresh your cart.' })
    }

    const comboIds = comboCartItems.map((item) => item.comboId)
    const combos = comboIds.length ? await ComboDeal.find({ _id: { $in: comboIds }, active: true }).lean() : []
    if (combos.length !== new Set(comboIds.map(String)).size) {
      return res.status(400).json({ message: 'One or more combo deals are no longer active.' })
    }

    if (cartItems.some((item) => !Number.isInteger(Number(item.quantity)) || Number(item.quantity) < 1)) {
      return res.status(400).json({ message: 'Invalid item quantity.' })
    }

    const settings = await getStoreSettings()
    const menuById = new Map(menu.map((item) => [item.legacyId, item]))
    const comboById = new Map(combos.map((c) => [String(c._id), c]))

    const lineItems = []
    let subtotal = 0
    let beverageCount = 0

    for (const item of cartItems) {
      const qty = Number(item.quantity)
      if (item.comboId) {
        const combo = comboById.get(String(item.comboId))
        const unitPrice = Number(combo.comboPrice)
        subtotal += unitPrice * qty
        beverageCount += qty
        lineItems.push({
          name: combo.title,
          quantity: qty,
          price: unitPrice,
          options: { Bundle: combo.itemsText },
        })
      } else {
        const product = menuById.get(Number(item.id))
        const unitPrice = calculateItemUnitPrice(product, item.options)
        subtotal += unitPrice * qty
        if (product.categoryId === 'tea' || product.categoryId === 'coffee') {
          beverageCount += qty
        }
        lineItems.push({
          id: product.legacyId,
          name: product.name,
          quantity: qty,
          price: unitPrice,
          options: item.options || null,
        })
      }
    }

    let discount = 0
    let normalizedPromo = ''
    const promoCodeInput = String(appliedPromo || '').toUpperCase().trim()
    if (promoCodeInput) {
      const promo = await PromoCode.findOne({ code: promoCodeInput, active: true })
      if (promo) {
        discount = calculatePromoDiscount(subtotal, promo)
        if (discount > 0) {
          normalizedPromo = promo.code
          promo.usageCount += 1
          await promo.save()
        }
      } else {
        const voucher = await GiftVoucher.findOne({ code: promoCodeInput, active: true })
        if (voucher && voucher.balance > 0) {
          discount = Math.min(Number(voucher.balance), subtotal)
          if (discount > 0) {
            normalizedPromo = voucher.code
            voucher.balance = Math.max(0, Number(voucher.balance) - discount)
            if (voucher.balance === 0) voucher.active = false
            await voucher.save()
          }
        }
      }
    }

    let loyaltyDiscount = 0
    let freeCupApplied = false
    const loyaltyProfile = await CustomerLoyalty.findOne({ phone })
    if (redeemFreeCup && settings.loyaltyEnabled !== false && loyaltyProfile && loyaltyProfile.freeCupCredits > 0) {
      const maxCredit = Number(settings.freeCupValue || 120)
      loyaltyDiscount = Math.min(maxCredit, Math.max(0, subtotal - discount))
      if (loyaltyDiscount > 0) {
        freeCupApplied = true
      }
    }

    const deliveryFee = mode === 'delivery' ? getZoneDeliveryFee(deliveryZone, settings.deliveryFee ?? 50) : 0
    const tax = Math.round(subtotal * 0.1)
    const total = Math.max(0, subtotal - discount - loyaltyDiscount + deliveryFee + tax)

    const items = lineItems.map((item) => {
      const optionText = item.options && Object.keys(item.options).length
        ? ` (${Object.values(item.options).join(', ')})`
        : ''
      return `${item.quantity}x ${item.name}${optionText}`
    }).join('; ')

    const orderRef = `ORD-${Date.now().toString().slice(-6)}${randomInt(10, 100)}`
    const paymentStatus = paymentMethod === 'qr' && paymentRef.trim() ? 'Paid' : 'Pending'

    const stampsEarned = settings.loyaltyEnabled !== false ? Math.max(1, beverageCount) : 0
    const targetStamps = Number(settings.stampsForFreeCup || 9)

    const order = await Order.create({
      orderRef,
      customerName: customerName.trim(),
      phone,
      address: mode === 'dine-in' && tableNumber ? `Table ${tableNumber}` : address.trim(),
      items,
      lineItems,
      subtotal,
      discount: discount + loyaltyDiscount,
      appliedPromo: normalizedPromo,
      loyaltyDiscount,
      freeCupRedeemed: freeCupApplied,
      loyaltyStampsEarned: stampsEarned,
      deliveryFee,
      tax,
      total,
      notes: notes.trim(),
      paymentMethod,
      paymentStatus,
      paymentRef: paymentRef.trim(),
      tableNumber: tableNumber.trim(),
      scheduledFor: String(scheduledFor || 'ASAP').trim(),
      deliveryZone: String(deliveryZone || '').trim(),
      mode,
    })

    // Deduct linked inventory quantities & auto-mark Sold Out if stock hits 0
    const orderedLegacyIds = menuCartItems.map((it) => ({ id: Number(it.id), qty: Number(it.quantity) }))
    if (orderedLegacyIds.length) {
      const invItems = await InventoryItem.find({ linkedMenuLegacyIds: { $in: orderedLegacyIds.map((x) => x.id) } })
      for (const inv of invItems) {
        const totalQtyUsed = orderedLegacyIds
          .filter((x) => inv.linkedMenuLegacyIds.includes(x.id))
          .reduce((sum, x) => sum + x.qty, 0)
        if (totalQtyUsed > 0) {
          inv.quantity = Math.max(0, inv.quantity - totalQtyUsed)
          await inv.save()
          if (inv.quantity === 0 && inv.linkedMenuLegacyIds.length) {
            await MenuItem.updateMany(
              { legacyId: { $in: inv.linkedMenuLegacyIds } },
              { $set: { available: false } },
            )
          }
        }
      }
    }

    // Update customer loyalty stamps & saved address
    if (settings.loyaltyEnabled !== false) {
      const existingStamps = loyaltyProfile?.stamps || 0
      const existingCredits = Math.max(0, (loyaltyProfile?.freeCupCredits || 0) - (freeCupApplied ? 1 : 0))
      const rawTotalStamps = existingStamps + stampsEarned
      const newCredits = existingCredits + Math.floor(rawTotalStamps / targetStamps)
      const remainingStamps = rawTotalStamps % targetStamps

      await CustomerLoyalty.findOneAndUpdate(
        { phone },
        {
          $set: {
            name: customerName.trim(),
            ...(mode === 'delivery' && address.trim() ? { savedAddress: address.trim() } : {}),
            stamps: remainingStamps,
            freeCupCredits: newCredits,
          },
          $inc: { totalOrders: 1, totalSpent: total },
          $setOnInsert: { phone },
        },
        { upsert: true, new: true },
      )
    }

    emitOrderEvent('order:new', order)
    res.status(201).json({ success: true, orderRef, message: 'Order placed successfully!', data: serializeOrder(order.toObject()) })
  } catch (error) { next(error) }
})

app.post('/api/payments/esewa/initiate', publicWriteLimiter, async (req, res, next) => {
  try {
    const { orderRef, successUrl, failureUrl } = req.body
    const order = await Order.findOne({ orderRef }).lean()
    if (!order) return res.status(404).json({ message: 'Order not found.' })
    const origin = req.headers.origin || allowedOrigins[0] || 'http://localhost:5173'
    const payload = createEsewaPayload({
      totalAmount: order.total,
      transactionUuid: `${order.orderRef}-${Date.now()}`,
      successUrl: successUrl || `${origin}/track/${encodeURIComponent(order.orderRef)}?gateway=esewa&status=success`,
      failureUrl: failureUrl || `${origin}/track/${encodeURIComponent(order.orderRef)}?gateway=esewa&status=failed`,
    })
    res.json({ orderRef: order.orderRef, total: order.total, ...payload })
  } catch (error) { next(error) }
})

app.post('/api/payments/esewa/verify', publicWriteLimiter, async (req, res, next) => {
  try {
    const { orderRef, data, sandboxApprove } = req.body
    let decoded = null
    let verified = false
    let refId = ''

    if (data) {
      decoded = JSON.parse(Buffer.from(String(data), 'base64').toString('utf8'))
      verified = verifyEsewaSignature(decoded)
      refId = decoded.transaction_code || decoded.transaction_uuid || ''
    } else if (sandboxApprove && !process.env.ESEWA_SECRET_KEY) {
      verified = true
      refId = `ESEWA-TEST-${Date.now().toString().slice(-6)}`
      decoded = { sandbox: true, status: 'COMPLETE', transaction_code: refId }
    }

    if (!verified) return res.status(400).json({ message: 'eSewa payment verification failed.' })

    const targetRef = orderRef || String(decoded?.transaction_uuid || '').split('-').slice(0, 2).join('-')
    const order = await Order.findOneAndUpdate(
      { orderRef: targetRef },
      {
        $set: {
          paymentMethod: 'esewa',
          paymentStatus: 'Paid',
          paymentRef: refId,
          paymentGatewayData: decoded,
        },
      },
      { new: true },
    ).lean()
    if (!order) return res.status(404).json({ message: 'Order not found.' })

    emitOrderEvent('order:updated', order)
    res.json({ success: true, message: 'eSewa payment verified!', order: serializeOrder(order) })
  } catch (error) { next(error) }
})

app.post('/api/payments/khalti/initiate', publicWriteLimiter, async (req, res, next) => {
  try {
    const { orderRef, returnUrl, websiteUrl } = req.body
    const order = await Order.findOne({ orderRef }).lean()
    if (!order) return res.status(404).json({ message: 'Order not found.' })
    const origin = req.headers.origin || allowedOrigins[0] || 'http://localhost:5173'
    const result = await initiateKhaltiPayment({
      amountPaisa: Math.round(Number(order.total) * 100),
      orderRef: order.orderRef,
      customerName: order.customerName,
      phone: order.phone,
      returnUrl: returnUrl || `${origin}/track/${encodeURIComponent(order.orderRef)}?gateway=khalti`,
      websiteUrl: websiteUrl || origin,
    })
    res.json({ orderRef: order.orderRef, total: order.total, ...result })
  } catch (error) { next(error) }
})

app.post('/api/payments/khalti/verify', publicWriteLimiter, async (req, res, next) => {
  try {
    const { orderRef, pidx } = req.body
    if (!orderRef || !pidx) return res.status(400).json({ message: 'orderRef and pidx are required.' })
    const verification = await verifyKhaltiPayment(pidx)
    if (verification.status !== 'Completed') {
      return res.status(400).json({ message: `Khalti payment status is ${verification.status}.` })
    }
    const order = await Order.findOneAndUpdate(
      { orderRef },
      {
        $set: {
          paymentMethod: 'khalti',
          paymentStatus: 'Paid',
          paymentRef: verification.transaction_id || pidx,
          paymentGatewayData: verification,
        },
      },
      { new: true },
    ).lean()
    if (!order) return res.status(404).json({ message: 'Order not found.' })

    emitOrderEvent('order:updated', order)
    res.json({ success: true, message: 'Khalti payment verified!', order: serializeOrder(order) })
  } catch (error) { next(error) }
})

app.get('/api/orders/lookup', async (req, res, next) => {
  try {
    const query = String(req.query.query || '').trim()
    if (!query) return res.status(400).json({ message: 'Enter an Order Ref or 10-digit phone number.' })
    const filter = /^\d{10}$/.test(query)
      ? { phone: query }
      : { orderRef: new RegExp(`^${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
    const orders = await Order.find(filter).sort({ createdAt: -1 }).limit(15).lean()
    res.json(orders.map(serializeOrder))
  } catch (error) { next(error) }
})

app.get('/api/orders/:orderRef', async (req, res, next) => {
  try {
    const order = await Order.findOne({ orderRef: req.params.orderRef }).lean()
    if (!order) return res.status(404).json({ message: 'Order not found' })
    res.json(order)
  } catch (error) { next(error) }
})

app.get('/api/slots', async (req, res, next) => {
  try {
    const date = req.query.date
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return res.status(400).json({ message: 'A valid date is required.' })
    const bookings = await Booking.find({ date, status: 'Confirmed' }).select('timeSlot selectedTable').lean()
    res.json(slots.map((time) => ({ id: time, time, available: true, bookedTables: bookings.filter((booking) => booking.timeSlot === time).map((booking) => booking.selectedTable) })))
  } catch (error) { next(error) }
})

app.post('/api/bookings', publicWriteLimiter, async (req, res, next) => {
  try {
    const { date, timeSlot, selectedTable, guests, name, phone, requests = '' } = req.body
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || date < getLocalTodayStr()) {
      return res.status(400).json({ message: 'Please choose today or a future date for your reservation.' })
    }
    if (!slots.includes(timeSlot) || !tableCapacities[selectedTable] || !Number.isInteger(Number(guests)) || Number(guests) < 1 || Number(guests) > tableCapacities[selectedTable] || !name?.trim() || !/^\d{10}$/.test(phone || '')) {
      return res.status(400).json({ message: 'Please provide valid booking details.' })
    }
    const bookingRef = `RES-${Date.now().toString().slice(-8)}`
    const booking = await Booking.create({ bookingRef, date, timeSlot, selectedTable, guests: Number(guests), name: name.trim(), phone, requests: String(requests || '').trim() })
    io.to('admin').emit('booking:new', booking.toObject())
    res.status(201).json({ success: true, bookingRef, message: 'Table booked successfully!', data: booking })
  } catch (error) { next(error) }
})

app.post('/api/contact', publicWriteLimiter, async (req, res, next) => {
  try {
    const { name, email, phone = '', subject, message } = req.body
    if (!name?.trim() || !email?.trim() || !subject?.trim() || !message?.trim()) {
      return res.status(400).json({ message: 'Please fill in name, email, subject, and message.' })
    }
    const saved = await ContactMessage.create({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      subject: subject.trim(),
      message: message.trim(),
    })
    res.status(201).json({ success: true, message: 'Message received! Chiya Ghar Belbari will contact you soon.', data: saved })
  } catch (error) { next(error) }
})

app.post('/api/admin/login', authLimiter, async (req, res, next) => {
  try {
    const { username, password } = req.body
    const admin = await Admin.findOne({ username })
    if (!admin || !(await bcrypt.compare(password || '', admin.passwordHash))) return res.status(401).json({ message: 'Invalid username or password' })
    const role = admin.role || 'owner'
    const token = jwt.sign({ id: admin.id, username: admin.username, role }, process.env.JWT_SECRET, { expiresIn: '12h' })
    res.json({ token, user: { username: admin.username, role, displayName: admin.displayName || admin.username } })
  } catch (error) { next(error) }
})

app.get('/api/admin/staff', requireAdmin, requireRole('owner'), async (_req, res, next) => {
  try {
    const staff = await Admin.find().select('username role displayName createdAt').sort({ createdAt: 1 }).lean()
    res.json(staff)
  } catch (error) { next(error) }
})

app.post('/api/admin/staff', requireAdmin, requireRole('owner'), async (req, res, next) => {
  try {
    const { username, password, role = 'kitchen', displayName = '' } = req.body
    if (!username?.trim() || !password || password.length < 6 || !['owner', 'cashier', 'kitchen'].includes(role)) {
      return res.status(400).json({ message: 'Provide username, role, and password (min 6 chars).' })
    }
    const created = await Admin.create({
      username: username.trim(),
      passwordHash: await bcrypt.hash(password, 12),
      role,
      displayName: displayName.trim() || username.trim(),
    })
    res.status(201).json({ _id: created._id, username: created.username, role: created.role, displayName: created.displayName })
  } catch (error) { next(error) }
})

app.delete('/api/admin/staff/:id', requireAdmin, requireRole('owner'), async (req, res, next) => {
  try {
    if (req.params.id === req.admin.id) return res.status(400).json({ message: 'Cannot delete your own active account.' })
    await Admin.findByIdAndDelete(req.params.id)
    res.json({ success: true })
  } catch (error) { next(error) }
})

app.get('/api/admin/inventory', requireAdmin, async (_req, res, next) => {
  try { res.json(await InventoryItem.find().sort({ name: 1 }).lean()) } catch (error) { next(error) }
})

app.post('/api/admin/inventory', requireAdmin, async (req, res, next) => {
  try {
    const { name, unit = 'pcs', quantity = 0, minThreshold = 5, linkedMenuLegacyIds = [] } = req.body
    if (!name?.trim()) return res.status(400).json({ message: 'Ingredient name is required.' })
    const item = await InventoryItem.create({
      name: name.trim(),
      unit: unit.trim(),
      quantity: Math.max(0, Number(quantity)),
      minThreshold: Math.max(0, Number(minThreshold)),
      linkedMenuLegacyIds: Array.isArray(linkedMenuLegacyIds) ? linkedMenuLegacyIds.map(Number).filter(Boolean) : [],
    })
    res.status(201).json(item)
  } catch (error) { next(error) }
})

app.patch('/api/admin/inventory/:id', requireAdmin, async (req, res, next) => {
  try {
    const allowed = ['name', 'unit', 'quantity', 'minThreshold', 'linkedMenuLegacyIds']
    const updates = Object.fromEntries(Object.entries(req.body).filter(([k]) => allowed.includes(k)))
    const item = await InventoryItem.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true }).lean()
    if (!item) return res.status(404).json({ message: 'Inventory item not found.' })
    if (updates.quantity !== undefined && item.linkedMenuLegacyIds?.length) {
      await MenuItem.updateMany(
        { legacyId: { $in: item.linkedMenuLegacyIds } },
        { $set: { available: Number(item.quantity) > 0 } },
      )
    }
    res.json(item)
  } catch (error) { next(error) }
})

app.delete('/api/admin/inventory/:id', requireAdmin, async (req, res, next) => {
  try {
    await InventoryItem.findByIdAndDelete(req.params.id)
    res.json({ success: true })
  } catch (error) { next(error) }
})

app.get('/api/admin/expenses', requireAdmin, requireRole('owner', 'cashier'), async (_req, res, next) => {
  try { res.json(await Expense.find().sort({ date: -1, createdAt: -1 }).lean()) } catch (error) { next(error) }
})

app.post('/api/admin/expenses', requireAdmin, requireRole('owner', 'cashier'), async (req, res, next) => {
  try {
    const { title, category = 'Ingredients', amount, date, notes = '' } = req.body
    if (!title?.trim() || Number(amount) < 0) return res.status(400).json({ message: 'Provide expense title and amount.' })
    const expense = await Expense.create({
      title: title.trim(),
      category,
      amount: Number(amount),
      date: date || getLocalTodayStr(),
      notes: notes.trim(),
    })
    res.status(201).json(expense)
  } catch (error) { next(error) }
})

app.delete('/api/admin/expenses/:id', requireAdmin, requireRole('owner', 'cashier'), async (req, res, next) => {
  try {
    await Expense.findByIdAndDelete(req.params.id)
    res.json({ success: true })
  } catch (error) { next(error) }
})

app.get('/api/admin/vouchers', requireAdmin, async (_req, res, next) => {
  try { res.json(await GiftVoucher.find().sort({ createdAt: -1 }).lean()) } catch (error) { next(error) }
})

app.post('/api/admin/upload', requireAdmin, imageUploadMiddleware.single('image'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'Please attach an image file.' })
    const cloudUrl = await maybeUploadToCloudinary(req.file.path, req.file.mimetype)
    const url = cloudUrl || `/uploads/${req.file.filename}`
    res.status(201).json({ url, storage: cloudUrl ? 'cloudinary' : 'local' })
  } catch (error) { next(error) }
})

app.get('/api/admin/orders', requireAdmin, async (_req, res, next) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 }).lean()
    res.json(orders.map(serializeOrder))
  } catch (error) { next(error) }
})

app.post('/api/admin/pos-order', requireAdmin, requireRole('owner', 'cashier'), async (req, res, next) => {
  try {
    const {
      customerName = 'Walk-in Guest',
      phone = 'Walk-in',
      cartItems,
      mode = 'pickup',
      tableNumber = '',
      paymentMethod = 'cod',
      paymentStatus = 'Paid',
      discountAmount = 0,
      notes = '',
      status = 'Preparing',
    } = req.body

    if (!Array.isArray(cartItems) || !cartItems.length || !['pickup', 'dine-in'].includes(mode)) {
      return res.status(400).json({ message: 'Add at least one item and choose Counter Pickup or Dine-In.' })
    }

    const ids = cartItems.map((item) => Number(item.id))
    const menu = await MenuItem.find({ legacyId: { $in: ids }, available: true }).lean()
    if (menu.length !== new Set(ids).size || cartItems.some((item) => !Number.isInteger(Number(item.quantity)) || Number(item.quantity) < 1)) {
      return res.status(400).json({ message: 'One or more selected menu items are unavailable.' })
    }

    const menuById = new Map(menu.map((item) => [item.legacyId, item]))
    let subtotal = 0
    const lineItems = cartItems.map((item) => {
      const product = menuById.get(Number(item.id))
      const qty = Number(item.quantity)
      subtotal += Number(product.price) * qty
      return {
        id: product.legacyId,
        name: product.name,
        quantity: qty,
        price: Number(product.price),
        options: item.options || null,
      }
    })

    const discount = Math.min(subtotal, Math.max(0, Math.round(Number(discountAmount) || 0)))
    const tax = Math.round(subtotal * 0.1)
    const total = Math.max(0, subtotal - discount + tax)
    const items = lineItems.map((item) => `${item.quantity}x ${item.name}`).join('; ')
    const orderRef = `POS-${Date.now().toString().slice(-6)}${randomInt(10, 100)}`

    const order = await Order.create({
      orderRef,
      customerName: String(customerName || 'Walk-in Guest').trim() || 'Walk-in Guest',
      phone: String(phone || 'Walk-in').trim() || 'Walk-in',
      address: mode === 'dine-in' && tableNumber ? `Table ${tableNumber}` : 'Counter Walk-in (Belbari)',
      items,
      lineItems,
      subtotal,
      discount,
      deliveryFee: 0,
      tax,
      total,
      notes: String(notes || '').trim(),
      paymentMethod: ['cod', 'qr', 'esewa', 'khalti'].includes(paymentMethod) ? paymentMethod : 'cod',
      paymentStatus: ['Paid', 'Pending'].includes(paymentStatus) ? paymentStatus : 'Paid',
      tableNumber: mode === 'dine-in' ? String(tableNumber || '').trim() : '',
      mode,
      status: ['Pending', 'Preparing', 'Completed'].includes(status) ? status : 'Preparing',
    })

    const invItems = await InventoryItem.find({ linkedMenuLegacyIds: { $in: ids } })
    for (const inv of invItems) {
      const used = cartItems
        .filter((x) => inv.linkedMenuLegacyIds.includes(Number(x.id)))
        .reduce((sum, x) => sum + Number(x.quantity), 0)
      if (used > 0) {
        inv.quantity = Math.max(0, inv.quantity - used)
        await inv.save()
        if (inv.quantity === 0 && inv.linkedMenuLegacyIds.length) {
          await MenuItem.updateMany({ legacyId: { $in: inv.linkedMenuLegacyIds } }, { $set: { available: false } })
        }
      }
    }

    emitOrderEvent('order:new', order)
    res.status(201).json({ success: true, orderRef, data: serializeOrder(order.toObject()) })
  } catch (error) { next(error) }
})

app.patch('/api/admin/orders/:orderRef', requireAdmin, async (req, res, next) => {
  try {
    const updates = {}
    if (req.body.status !== undefined) {
      const allowed = ['Pending', 'Preparing', 'Completed', 'Cancelled']
      if (!allowed.includes(req.body.status)) return res.status(400).json({ message: 'Invalid order status.' })
      updates.status = req.body.status
      if (req.body.status === 'Completed' && req.body.paymentStatus === undefined) {
        updates.paymentStatus = 'Paid'
      }
    }
    if (req.body.paymentStatus !== undefined) {
      if (!['Pending', 'Paid'].includes(req.body.paymentStatus)) return res.status(400).json({ message: 'Invalid payment status.' })
      updates.paymentStatus = req.body.paymentStatus
    }
    if (!Object.keys(updates).length) return res.status(400).json({ message: 'Provide status or paymentStatus to update.' })
    const order = await Order.findOneAndUpdate({ orderRef: req.params.orderRef }, updates, { new: true }).lean()
    if (!order) return res.status(404).json({ message: 'Order not found' })
    emitOrderEvent('order:updated', order)
    res.json(serializeOrder(order))
  } catch (error) { next(error) }
})

app.get('/api/admin/analytics/export', requireAdmin, async (_req, res, next) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 }).lean()
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`
    const headers = ['OrderRef', 'Date', 'Customer', 'Phone', 'Mode', 'Table', 'PaymentMethod', 'PaymentStatus', 'Status', 'Subtotal', 'Discount', 'DeliveryFee', 'Tax', 'Total', 'Items']
    const rows = orders.map((o) => [
      o.orderRef,
      new Date(o.createdAt).toISOString(),
      o.customerName,
      o.phone,
      o.mode,
      o.tableNumber || '',
      o.paymentMethod,
      o.paymentStatus,
      o.status,
      o.subtotal,
      o.discount,
      o.deliveryFee,
      o.tax,
      o.total,
      o.items,
    ].map(escapeCsv).join(','))
    const csv = [headers.join(','), ...rows].join('\n')
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="chiyaghar-orders-${getLocalTodayStr()}.csv"`)
    res.send(csv)
  } catch (error) { next(error) }
})

app.get('/api/admin/bookings', requireAdmin, async (_req, res, next) => {
  try {
    res.json(await Booking.find().sort({ date: -1, createdAt: -1 }).lean())
  } catch (error) { next(error) }
})

app.get('/api/admin/tables', requireAdmin, requireRole('owner', 'cashier'), async (_req, res, next) => {
  try {
    const today = getLocalTodayStr()
    const tableCatalog = [
      { id: 'T1', name: 'Couple Corner', capacity: 2, zone: 'Window' },
      { id: 'T2', name: 'Lounge Sofa', capacity: 4, zone: 'Bookshelf' },
      { id: 'T3', name: 'Family Dining', capacity: 6, zone: 'Central Hall' },
      { id: 'T4', name: 'Bar Counter', capacity: 2, zone: 'Brew Bar' },
      { id: 'T5', name: 'Garden Patio', capacity: 4, zone: 'Outdoor' },
      { id: 'T6', name: 'Private Cabin', capacity: 6, zone: 'Alcove' },
    ]
    const [openSessions, todaysBookings, activeDineInOrders] = await Promise.all([
      TableSession.find({ status: 'open' }).lean(),
      Booking.find({ date: today, status: 'Confirmed' }).lean(),
      Order.find({ mode: 'dine-in', status: { $in: ['Pending', 'Preparing'] } }).sort({ createdAt: -1 }).lean(),
    ])

    const sessionByTable = new Map(openSessions.map((s) => [s.tableId, s]))
    const result = tableCatalog.map((table) => {
      const session = sessionByTable.get(table.id) || null
      const sessionSubtotal = (session?.items || []).reduce(
        (sum, it) => sum + Number(it.price || 0) * Number(it.quantity || 1),
        0,
      )
      const bookings = todaysBookings.filter((b) => b.selectedTable === table.id)
      const activeOrders = activeDineInOrders.filter((o) => o.tableNumber === table.id).map(serializeOrder)
      return {
        ...table,
        session: session ? { ...session, subtotal: sessionSubtotal } : null,
        bookings,
        activeOrders,
        occupied: Boolean((session && session.items?.length > 0) || activeOrders.length > 0),
      }
    })
    res.json(result)
  } catch (error) { next(error) }
})

app.post('/api/admin/tables/:tableId/settle', requireAdmin, requireRole('owner', 'cashier'), async (req, res, next) => {
  try {
    const tableId = String(req.params.tableId || '').toUpperCase().trim()
    const { paymentMethod = 'cod', createOrder = false } = req.body || {}
    const session = await TableSession.findOne({ tableId, status: 'open' })

    let createdOrder = null
    if (session && createOrder && session.items.length > 0) {
      const subtotal = session.items.reduce((sum, it) => sum + Number(it.price || 0) * Number(it.quantity || 1), 0)
      const tax = Math.round(subtotal * 0.1)
      const total = subtotal + tax
      const itemsSummary = session.items.map((it) => `${it.quantity}x ${it.name}`).join('; ')
      const orderRef = `TBL-${Date.now().toString().slice(-6)}${randomInt(10, 100)}`
      createdOrder = await Order.create({
        orderRef,
        customerName: `Table ${tableId} Group`,
        phone: 'Dine-in',
        address: `Table ${tableId}`,
        items: itemsSummary,
        lineItems: session.items.map((it) => ({
          id: it.id,
          name: it.name,
          quantity: it.quantity,
          price: it.price,
          options: it.options || null,
        })),
        subtotal,
        discount: 0,
        deliveryFee: 0,
        tax,
        total,
        paymentMethod: ['cod', 'qr', 'esewa', 'khalti'].includes(paymentMethod) ? paymentMethod : 'cod',
        paymentStatus: 'Paid',
        tableNumber: tableId,
        mode: 'dine-in',
        status: 'Completed',
      })
      emitOrderEvent('order:new', createdOrder)
    }

    if (session) {
      session.status = 'checked_out'
      await session.save()
      io.to(`table:${session.sessionCode}`).emit('table:updated', session.toObject())
    }

    await Order.updateMany(
      { tableNumber: tableId, mode: 'dine-in', status: { $in: ['Pending', 'Preparing'] } },
      { $set: { status: 'Completed', paymentStatus: 'Paid' } },
    )

    res.json({
      success: true,
      tableId,
      settledOrder: createdOrder ? serializeOrder(createdOrder.toObject()) : null,
    })
  } catch (error) { next(error) }
})

app.patch('/api/admin/bookings/:bookingRef', requireAdmin, async (req, res, next) => {
  try {
    if (!['Confirmed', 'Cancelled'].includes(req.body.status)) return res.status(400).json({ message: 'Invalid booking status.' })
    const booking = await Booking.findOneAndUpdate({ bookingRef: req.params.bookingRef }, { status: req.body.status }, { new: true }).lean()
    if (!booking) return res.status(404).json({ message: 'Booking not found' })
    res.json(booking)
  } catch (error) { next(error) }
})

app.get('/api/admin/messages', requireAdmin, async (_req, res, next) => {
  try {
    res.json(await ContactMessage.find().sort({ createdAt: -1 }).lean())
  } catch (error) { next(error) }
})

app.patch('/api/admin/messages/:id', requireAdmin, async (req, res, next) => {
  try {
    if (!['Unread', 'Resolved'].includes(req.body.status)) return res.status(400).json({ message: 'Invalid message status.' })
    const msg = await ContactMessage.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true }).lean()
    if (!msg) return res.status(404).json({ message: 'Message not found' })
    res.json(msg)
  } catch (error) { next(error) }
})

app.patch('/api/admin/settings', requireAdmin, async (req, res, next) => {
  try {
    const allowed = [
      'shopName', 'address', 'phone', 'phoneAlt', 'email', 'hoursWeekday', 'hoursWeekend',
      'panNumber', 'deliveryFee', 'qrMerchantName', 'qrNote', 'qrImageUrl',
      'esewaEnabled', 'khaltiEnabled', 'loyaltyEnabled', 'stampsForFreeCup', 'freeCupValue',
    ]
    const updates = Object.fromEntries(Object.entries(req.body).filter(([key]) => allowed.includes(key)))
    const settings = await StoreSettings.findOneAndUpdate({ key: 'main' }, { $set: updates }, { new: true, upsert: true, runValidators: true }).lean()
    res.json(settings)
  } catch (error) { next(error) }
})

app.post('/api/admin/password', requireAdmin, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body
    if (!newPassword || newPassword.length < 6) return res.status(400).json({ message: 'New password must be at least 6 characters.' })
    const admin = await Admin.findById(req.admin.id)
    if (!admin || !(await bcrypt.compare(currentPassword || '', admin.passwordHash))) {
      return res.status(401).json({ message: 'Current password is incorrect.' })
    }
    admin.passwordHash = await bcrypt.hash(newPassword, 12)
    await admin.save()
    res.json({ success: true, message: 'Admin password updated successfully!' })
  } catch (error) { next(error) }
})

app.get('/api/admin/menu', requireAdmin, async (_req, res, next) => {
  try { res.json(await MenuItem.find().sort({ legacyId: 1 }).lean()) } catch (error) { next(error) }
})

app.post('/api/admin/menu', requireAdmin, async (req, res, next) => {
  try {
    const latestItem = await MenuItem.findOne({ legacyId: { $type: 'number' } }).sort({ legacyId: -1 }).select('legacyId').lean()
    const item = await MenuItem.create({ ...req.body, legacyId: latestItem ? latestItem.legacyId + 1 : 1 })
    res.status(201).json(item)
  } catch (error) { next(error) }
})

app.patch('/api/admin/menu/:id', requireAdmin, async (req, res, next) => {
  try {
    const allowedFields = ['name', 'categoryId', 'description', 'price', 'image', 'popular', 'tags', 'customizationId', 'available']
    const updates = Object.fromEntries(Object.entries(req.body).filter(([key]) => allowedFields.includes(key)))
    if (!Object.keys(updates).length) return res.status(400).json({ message: 'Provide at least one valid menu field to update.' })
    const item = await MenuItem.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true })
    if (!item) return res.status(404).json({ message: 'Menu item not found' })
    res.json(item)
  } catch (error) { next(error) }
})

app.delete('/api/admin/menu/:id', requireAdmin, async (req, res, next) => {
  try {
    const item = await MenuItem.findByIdAndDelete(req.params.id)
    if (!item) return res.status(404).json({ message: 'Menu item not found' })
    res.json({ success: true })
  } catch (error) { next(error) }
})

app.get('/api/admin/promos', requireAdmin, async (_req, res, next) => {
  try {
    res.json(await PromoCode.find().sort({ createdAt: -1 }).lean())
  } catch (error) { next(error) }
})

app.post('/api/admin/promos', requireAdmin, async (req, res, next) => {
  try {
    const { code, type = 'percent', value, minSubtotal = 0, maxDiscount = 0, expiresAt = null, active = true, description = '' } = req.body
    if (!code?.trim() || !Number(value) || Number(value) < 1) {
      return res.status(400).json({ message: 'Provide a valid promo code and discount value.' })
    }
    const promo = await PromoCode.create({
      code: code.toUpperCase().trim(),
      type,
      value: Number(value),
      minSubtotal: Number(minSubtotal || 0),
      maxDiscount: Number(maxDiscount || 0),
      expiresAt: expiresAt || null,
      active: Boolean(active),
      description: String(description || '').trim(),
    })
    res.status(201).json(promo)
  } catch (error) { next(error) }
})

app.patch('/api/admin/promos/:id', requireAdmin, async (req, res, next) => {
  try {
    const allowed = ['code', 'type', 'value', 'minSubtotal', 'maxDiscount', 'expiresAt', 'active', 'description']
    const updates = Object.fromEntries(Object.entries(req.body).filter(([k]) => allowed.includes(k)))
    if (updates.code) updates.code = String(updates.code).toUpperCase().trim()
    const promo = await PromoCode.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true }).lean()
    if (!promo) return res.status(404).json({ message: 'Promo code not found.' })
    res.json(promo)
  } catch (error) { next(error) }
})

app.delete('/api/admin/promos/:id', requireAdmin, async (req, res, next) => {
  try {
    const promo = await PromoCode.findByIdAndDelete(req.params.id)
    if (!promo) return res.status(404).json({ message: 'Promo code not found.' })
    res.json({ success: true })
  } catch (error) { next(error) }
})

app.get('/api/admin/combos', requireAdmin, async (_req, res, next) => {
  try {
    res.json(await ComboDeal.find().sort({ isTodaysSpecial: -1, createdAt: -1 }).lean())
  } catch (error) { next(error) }
})

app.post('/api/admin/combos', requireAdmin, async (req, res, next) => {
  try {
    const { title, subtitle = '', description = '', itemsText, originalPrice, comboPrice, image = '/images/masala-chiya.webp', badge = 'Combo Deal', isTodaysSpecial = false, active = true } = req.body
    if (!title?.trim() || !itemsText?.trim() || Number(comboPrice) < 0) {
      return res.status(400).json({ message: 'Provide combo title, items summary, and price.' })
    }
    if (isTodaysSpecial) {
      await ComboDeal.updateMany({}, { $set: { isTodaysSpecial: false } })
    }
    const combo = await ComboDeal.create({
      title: title.trim(),
      subtitle: subtitle.trim(),
      description: description.trim(),
      itemsText: itemsText.trim(),
      originalPrice: Number(originalPrice || comboPrice),
      comboPrice: Number(comboPrice),
      image: image.trim() || '/images/masala-chiya.webp',
      badge: badge.trim() || 'Combo Deal',
      isTodaysSpecial: Boolean(isTodaysSpecial),
      active: Boolean(active),
    })
    res.status(201).json(combo)
  } catch (error) { next(error) }
})

app.patch('/api/admin/combos/:id', requireAdmin, async (req, res, next) => {
  try {
    const allowed = ['title', 'subtitle', 'description', 'itemsText', 'originalPrice', 'comboPrice', 'image', 'badge', 'isTodaysSpecial', 'active']
    const updates = Object.fromEntries(Object.entries(req.body).filter(([k]) => allowed.includes(k)))
    if (updates.isTodaysSpecial === true) {
      await ComboDeal.updateMany({ _id: { $ne: req.params.id } }, { $set: { isTodaysSpecial: false } })
    }
    const combo = await ComboDeal.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true }).lean()
    if (!combo) return res.status(404).json({ message: 'Combo deal not found.' })
    res.json(combo)
  } catch (error) { next(error) }
})

app.delete('/api/admin/combos/:id', requireAdmin, async (req, res, next) => {
  try {
    const combo = await ComboDeal.findByIdAndDelete(req.params.id)
    if (!combo) return res.status(404).json({ message: 'Combo deal not found.' })
    res.json({ success: true })
  } catch (error) { next(error) }
})

app.use((error, _req, res, _next) => {
  if (error.code === 11000) return res.status(409).json({ message: 'Duplicate entry detected (table already booked or code exists).' })
  if (error.name === 'MulterError' || error.message?.includes('Only JPG')) {
    return res.status(400).json({ message: error.message || 'Invalid upload.' })
  }
  console.error(error)
  res.status(500).json({ message: 'Server error. Please try again.' })
})

const start = async () => {
  if (!process.env.MONGODB_URI || !process.env.JWT_SECRET) throw new Error('Set MONGODB_URI and JWT_SECRET in backend/.env')
  await mongoose.connect(process.env.MONGODB_URI, { dbName: 'chiyaghar' })
  await ensureSeedDefaults()
  const username = process.env.ADMIN_USERNAME
  const password = process.env.ADMIN_PASSWORD
  if (username && password && !(await Admin.exists({ username }))) {
    await Admin.create({ username, passwordHash: await bcrypt.hash(password, 12) })
    console.log(`Created admin account: ${username}`)
  }
  const port = process.env.PORT || 3000
  httpServer.listen(port, () => console.log(`Chiya Ghar API + Socket.IO listening on port ${port} (database: chiyaghar)`))
}

if (process.env.NODE_ENV !== 'test') {
  start().catch((error) => { console.error(error.message); process.exit(1) })
}

export { app, httpServer, io }
