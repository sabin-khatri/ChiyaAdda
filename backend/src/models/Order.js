import mongoose from 'mongoose'

const orderSchema = new mongoose.Schema({
  orderRef: { type: String, unique: true, required: true },
  customerName: { type: String, required: true, trim: true },
  phone: { type: String, required: true, trim: true },
  address: { type: String, default: '' },
  items: { type: String, required: true },
  lineItems: { type: Array, default: [] },
  subtotal: { type: Number, required: true, min: 0 },
  discount: { type: Number, default: 0, min: 0 },
  appliedPromo: { type: String, default: '' },
  loyaltyDiscount: { type: Number, default: 0, min: 0 },
  freeCupRedeemed: { type: Boolean, default: false },
  loyaltyStampsEarned: { type: Number, default: 0, min: 0 },
  deliveryFee: { type: Number, default: 0, min: 0 },
  tax: { type: Number, default: 0, min: 0 },
  total: { type: Number, required: true, min: 0 },
  notes: { type: String, default: '' },
  paymentMethod: { type: String, enum: ['cod', 'qr', 'esewa', 'khalti'], default: 'cod' },
  paymentStatus: { type: String, enum: ['Pending', 'Paid'], default: 'Pending' },
  paymentRef: { type: String, default: '' },
  paymentGatewayData: { type: mongoose.Schema.Types.Mixed, default: null },
  tableNumber: { type: String, default: '' },
  scheduledFor: { type: String, default: 'ASAP' },
  deliveryZone: { type: String, default: '' },
  mode: { type: String, enum: ['pickup', 'delivery', 'dine-in'], required: true },
  status: { type: String, enum: ['Pending', 'Preparing', 'Completed', 'Cancelled'], default: 'Pending' },
}, { timestamps: true })

export default mongoose.model('Order', orderSchema)
