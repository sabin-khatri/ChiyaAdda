import mongoose from 'mongoose'

const comboDealSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  subtitle: { type: String, default: '' },
  description: { type: String, default: '' },
  itemsText: { type: String, required: true },
  menuItemIds: { type: [Number], default: [] },
  originalPrice: { type: Number, required: true, min: 0 },
  comboPrice: { type: Number, required: true, min: 0 },
  image: { type: String, default: '/images/masala-chiya.webp' },
  badge: { type: String, default: 'Combo Deal' },
  isTodaysSpecial: { type: Boolean, default: false },
  active: { type: Boolean, default: true },
}, { timestamps: true })

export default mongoose.model('ComboDeal', comboDealSchema)
