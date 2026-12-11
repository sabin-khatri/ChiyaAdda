import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import mongoose from 'mongoose'
import swaggerUi from 'swagger-ui-express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { randomInt } from 'node:crypto'
import MenuItem from './models/MenuItem.js'
import Order from './models/Order.js'
import Booking from './models/Booking.js'
import Admin from './models/Admin.js'
import requireAdmin from './middleware/requireAdmin.js'

const app = express()
app.use(cors({ origin: process.env.CLIENT_ORIGIN?.split(',') || 'http://localhost:5173' }))
app.use(express.json({ limit: '1mb' }))

const openApiSpec = {
  openapi: '3.0.3',
  info: { title: 'Chiya Ghar API', version: '1.0.0', description: 'API documentation for the Chiya Ghar application.' },
  servers: [{ url: 'http://localhost:3000', description: 'Local development server' }],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      Error: { type: 'object', properties: { message: { type: 'string' } } },
      OrderRequest: { type: 'object', required: ['customerName', 'phone', 'cartItems', 'mode'], properties: { customerName: { type: 'string' }, phone: { type: 'string', example: '9800000000' }, address: { type: 'string' }, cartItems: { type: 'array', items: { type: 'object', properties: { id: { type: 'integer' }, quantity: { type: 'integer' }, options: { type: 'object' } } } }, appliedPromo: { type: 'string' }, notes: { type: 'string' }, paymentMethod: { type: 'string', default: 'cod' }, mode: { type: 'string', enum: ['pickup', 'delivery'] } } },
      BookingRequest: { type: 'object', required: ['date', 'timeSlot', 'selectedTable', 'guests', 'name', 'phone'], properties: { date: { type: 'string', format: 'date', example: '2026-12-25' }, timeSlot: { type: 'string', example: '06:30 PM' }, selectedTable: { type: 'string', example: 'T1' }, guests: { type: 'integer' }, name: { type: 'string' }, phone: { type: 'string', example: '9800000000' }, requests: { type: 'string' } } },
      LoginRequest: { type: 'object', required: ['username', 'password'], properties: { username: { type: 'string' }, password: { type: 'string', format: 'password' } } },
    },
  },
  paths: {
    '/api/health': { get: { summary: 'Check API and database status', responses: { 200: { description: 'Health status' } } } },
    '/api/menu': { get: { summary: 'List available menu items', responses: { 200: { description: 'Menu items' } } } },
    '/api/orders': { post: { summary: 'Place an order', requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/OrderRequest' } } } }, responses: { 201: { description: 'Order created' }, 400: { description: 'Invalid request', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } } } } },
    '/api/orders/{orderRef}': { get: { summary: 'Get an order by reference', parameters: [{ name: 'orderRef', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Order details' }, 404: { description: 'Order not found' } } } },
    '/api/slots': { get: { summary: 'List table availability for a date', parameters: [{ name: 'date', in: 'query', required: true, schema: { type: 'string', format: 'date' } }], responses: { 200: { description: 'Available time slots' } } } },
    '/api/bookings': { post: { summary: 'Book a table', requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/BookingRequest' } } } }, responses: { 201: { description: 'Booking created' }, 400: { description: 'Invalid request' }, 409: { description: 'Table already booked' } } } },
    '/api/admin/login': { post: { summary: 'Log in as admin', requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginRequest' } } } }, responses: { 200: { description: 'JWT token and user' }, 401: { description: 'Invalid credentials' } } } },
    '/api/admin/orders': { get: { summary: 'List orders', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Orders' }, 401: { description: 'Unauthorized' } } } },
    '/api/admin/orders/{orderRef}': { patch: { summary: 'Update order status', security: [{ bearerAuth: [] }], parameters: [{ name: 'orderRef', in: 'path', required: true, schema: { type: 'string' } }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['status'], properties: { status: { type: 'string', enum: ['Pending', 'Preparing', 'Completed', 'Cancelled'] } } } } } }, responses: { 200: { description: 'Updated order' }, 401: { description: 'Unauthorized' }, 404: { description: 'Order not found' } } } },
    '/api/admin/menu': { get: { summary: 'List all menu items', security: [{ bearerAuth: [] }], responses: { 200: { description: 'Menu items' } } }, post: { summary: 'Create a menu item', security: [{ bearerAuth: [] }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', additionalProperties: true } } } }, responses: { 201: { description: 'Menu item created' } } } },
    '/api/admin/menu/{id}': { patch: { summary: 'Update a menu item', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', additionalProperties: true } } } }, responses: { 200: { description: 'Updated menu item' }, 404: { description: 'Menu item not found' } } }, delete: { summary: 'Delete a menu item', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Menu item deleted' }, 404: { description: 'Menu item not found' } } } },
  },
}
app.get('/api-docs.json', (_req, res) => res.json(openApiSpec))
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiSpec))

const slots = ['11:00 AM', '12:30 PM', '02:00 PM', '03:30 PM', '05:00 PM', '06:30 PM', '08:00 PM']
const tableCapacities = { T1: 2, T2: 4, T3: 6, T4: 2, T5: 4, T6: 6 }

app.get('/api/health', (_req, res) => res.json({ ok: true, database: mongoose.connection.name || 'disconnected' }))
app.get('/api/menu', async (_req, res, next) => {
  try { res.json(await MenuItem.find({ available: true }).sort({ legacyId: 1 }).lean()) } catch (error) { next(error) }
})
app.post('/api/orders', async (req, res, next) => {
  try {
    const { customerName, phone, address = '', cartItems, appliedPromo = '', notes = '', paymentMethod = 'cod', mode } = req.body
    if (!customerName?.trim() || !/^\d{10}$/.test(phone || '') || !Array.isArray(cartItems) || !cartItems.length || !['pickup', 'delivery'].includes(mode)) {
      return res.status(400).json({ message: 'Please provide valid customer, phone, items, and fulfillment details.' })
    }
    if (mode === 'delivery' && !address.trim()) return res.status(400).json({ message: 'Delivery address is required.' })
    const ids = cartItems.map((item) => Number(item.id))
    const menu = await MenuItem.find({ legacyId: { $in: ids }, available: true }).lean()
    if (menu.length !== new Set(ids).size || cartItems.some((item) => !Number.isInteger(Number(item.quantity)) || Number(item.quantity) < 1)) {
      return res.status(400).json({ message: 'One or more menu items are unavailable. Please refresh your cart.' })
    }
    const menuById = new Map(menu.map((item) => [item.legacyId, item]))
    const subtotal = cartItems.reduce((sum, item) => sum + menuById.get(Number(item.id)).price * Number(item.quantity), 0)
    const promoRates = { CHIYA_LOVE: 0.15, '10_OFF': 0.10, FREE_MOMO: 0.20 }
    const discount = Math.round(subtotal * (promoRates[appliedPromo] || 0))
    const deliveryFee = mode === 'delivery' ? 120 : 0
    const tax = Math.round(subtotal * 0.1)
    const total = subtotal - discount + deliveryFee + tax
    const items = cartItems.map((item) => {
      const product = menuById.get(Number(item.id))
      const optionText = item.options ? ` (${Object.values(item.options).join(', ')})` : ''
      return `${item.quantity}x ${product.name}${optionText}`
    }).join('; ')
    const orderRef = `ORD-${Date.now().toString().slice(-6)}${randomInt(10, 100)}`
    const order = await Order.create({ orderRef, customerName, phone, address, items, subtotal, deliveryFee, tax, total, notes, paymentMethod, mode })
    res.status(201).json({ success: true, orderRef, message: 'Order placed successfully!', data: order })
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
app.post('/api/bookings', async (req, res, next) => {
  try {
    const { date, timeSlot, selectedTable, guests, name, phone, requests = '' } = req.body
    if (!date || !slots.includes(timeSlot) || !tableCapacities[selectedTable] || !Number.isInteger(Number(guests)) || Number(guests) < 1 || Number(guests) > tableCapacities[selectedTable] || !name?.trim() || !/^\d{10}$/.test(phone || '')) {
      return res.status(400).json({ message: 'Please provide valid booking details.' })
    }
    const bookingRef = `RES-${Date.now().toString().slice(-8)}`
    const booking = await Booking.create({ bookingRef, date, timeSlot, selectedTable, guests: Number(guests), name, phone, requests })
    res.status(201).json({ success: true, bookingRef, message: 'Table booked successfully!', data: booking })
  } catch (error) { next(error) }
})
app.post('/api/admin/login', async (req, res, next) => {
  try {
    const { username, password } = req.body
    const admin = await Admin.findOne({ username })
    if (!admin || !(await bcrypt.compare(password || '', admin.passwordHash))) return res.status(401).json({ message: 'Invalid username or password' })
    const token = jwt.sign({ id: admin.id, username: admin.username }, process.env.JWT_SECRET, { expiresIn: '12h' })
    res.json({ token, user: { username: admin.username } })
  } catch (error) { next(error) }
})
app.get('/api/admin/orders', requireAdmin, async (_req, res, next) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 }).lean()
    res.json(orders.map((order) => ({ ...order, id: order.orderRef, customer: order.customerName, date: order.createdAt.toLocaleString('en-US') })))
  } catch (error) { next(error) }
})
app.patch('/api/admin/orders/:orderRef', requireAdmin, async (req, res, next) => {
  try {
    const allowed = ['Pending', 'Preparing', 'Completed', 'Cancelled']
    if (!allowed.includes(req.body.status)) return res.status(400).json({ message: 'Invalid order status.' })
    const order = await Order.findOneAndUpdate({ orderRef: req.params.orderRef }, { status: req.body.status }, { new: true }).lean()
    if (!order) return res.status(404).json({ message: 'Order not found' })
    res.json({ ...order, id: order.orderRef, customer: order.customerName, date: order.createdAt.toLocaleString('en-US') })
  } catch (error) { next(error) }
})
app.get('/api/admin/menu', requireAdmin, async (_req, res, next) => {
  try { res.json(await MenuItem.find().sort({ legacyId: 1 }).lean()) } catch (error) { next(error) }
})
app.post('/api/admin/menu', requireAdmin, async (req, res, next) => {
  try { res.status(201).json(await MenuItem.create(req.body)) } catch (error) { next(error) }
})
app.patch('/api/admin/menu/:id', requireAdmin, async (req, res, next) => {
  try {
    const item = await MenuItem.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true })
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

app.use((error, _req, res, _next) => {
  if (error.code === 11000) return res.status(409).json({ message: 'That table is already booked for this time. Please choose another.' })
  console.error(error)
  res.status(500).json({ message: 'Server error. Please try again.' })
})

const start = async () => {
  if (!process.env.MONGODB_URI || !process.env.JWT_SECRET) throw new Error('Set MONGODB_URI and JWT_SECRET in backend/.env')
  await mongoose.connect(process.env.MONGODB_URI, { dbName: 'chiyaghar' })
  const username = process.env.ADMIN_USERNAME
  const password = process.env.ADMIN_PASSWORD
  if (username && password && !(await Admin.exists({ username }))) {
    await Admin.create({ username, passwordHash: await bcrypt.hash(password, 12) })
    console.log(`Created admin account: ${username}`)
  }
  const port = process.env.PORT || 3000
  app.listen(port, () => console.log(`Chiya Ghar API listening on port ${port} (database: chiyaghar)`))
}

start().catch((error) => { console.error(error.message); process.exit(1) })
