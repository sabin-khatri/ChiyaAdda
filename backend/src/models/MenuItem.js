import mongoose from 'mongoose'

const menuItemSchema = new mongoose.Schema({
  legacyId: { type: Number, unique: true, sparse: true },
  name: { type: String, required: true, trim: true },
  categoryId: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  price: { type: Number, required: true, min: 0 },
  image: { type: String, default: '' },
  popular: { type: Boolean, default: false },
  tags: { type: [String], default: [] },
  customizationId: { type: String, default: '' },
  available: { type: Boolean, default: true },
  ratingAvg: { type: Number, default: 0, min: 0, max: 5 },
  ratingCount: { type: Number, default: 0, min: 0 },
}, { timestamps: true })

export default mongoose.model('MenuItem', menuItemSchema)
