import mongoose from 'mongoose'

const promoCodeSchema = new mongoose.Schema({
  code: { type: String, unique: true, required: true, uppercase: true, trim: true },
  type: { type: String, enum: ['percent', 'flat'], default: 'percent' },
  value: { type: Number, required: true, min: 1 },
  minSubtotal: { type: Number, default: 0, min: 0 },
  maxDiscount: { type: Number, default: 0, min: 0 },
  expiresAt: { type: Date, default: null },
  active: { type: Boolean, default: true },
  description: { type: String, default: '' },
  usageCount: { type: Number, default: 0, min: 0 },
}, { timestamps: true })

export default mongoose.model('PromoCode', promoCodeSchema)
