import mongoose from 'mongoose'

const inventoryItemSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  unit: { type: String, default: 'pcs', trim: true },
  quantity: { type: Number, required: true, min: 0 },
  minThreshold: { type: Number, default: 5, min: 0 },
  linkedMenuLegacyIds: { type: [Number], default: [] },
}, { timestamps: true })

export default mongoose.model('InventoryItem', inventoryItemSchema)
