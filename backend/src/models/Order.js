import mongoose from 'mongoose'

const orderSchema = new mongoose.Schema({
  orderRef: { type: String, unique: true, required: true },
  customerName: { type: String, required: true, trim: true },
  phone: { type: String, required: true, trim: true },
  address: { type: String, default: '' },
  items: { type: String, required: true },
  subtotal: { type: Number, required: true, min: 0 },
  deliveryFee: { type: Number, default: 0, min: 0 },
  tax: { type: Number, default: 0, min: 0 },
  total: { type: Number, required: true, min: 0 },
  notes: { type: String, default: '' },
  paymentMethod: { type: String, enum: ['cod', 'qr'], default: 'cod' },
  mode: { type: String, enum: ['pickup', 'delivery'], required: true },
  status: { type: String, enum: ['Pending', 'Preparing', 'Completed', 'Cancelled'], default: 'Pending' },
}, { timestamps: true })

export default mongoose.model('Order', orderSchema)
