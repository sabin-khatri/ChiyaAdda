import mongoose from 'mongoose'

const cateringInquirySchema = new mongoose.Schema({
  cateringRef: { type: String, unique: true, required: true },
  customerName: { type: String, required: true, trim: true },
  phone: { type: String, required: true, trim: true },
  eventDate: { type: String, required: true },
  eventType: { type: String, default: 'Birthday / Party', trim: true },
  guests: { type: Number, required: true, min: 10 },
  teaItem: { type: String, default: 'Classic Masala Chiya Flasks' },
  snackItem: { type: String, default: 'Chicken Momo & Samosa Platters' },
  estimatedSubtotal: { type: Number, default: 0 },
  bulkDiscount: { type: Number, default: 0 },
  estimatedTotal: { type: Number, default: 0 },
  notes: { type: String, default: '' },
  status: { type: String, enum: ['Pending', 'Confirmed', 'Completed', 'Cancelled'], default: 'Pending' },
}, { timestamps: true })

export default mongoose.model('CateringInquiry', cateringInquirySchema)
