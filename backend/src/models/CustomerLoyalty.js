import mongoose from 'mongoose'

const customerLoyaltySchema = new mongoose.Schema({
  phone: { type: String, unique: true, required: true, trim: true },
  name: { type: String, default: '', trim: true },
  savedAddress: { type: String, default: '', trim: true },
  stamps: { type: Number, default: 0, min: 0 },
  freeCupCredits: { type: Number, default: 0, min: 0 },
  totalOrders: { type: Number, default: 0, min: 0 },
  totalSpent: { type: Number, default: 0, min: 0 },
  lastSpinAt: { type: Date, default: null },
  lastSpinCode: { type: String, default: '' },
  lastSpinLabel: { type: String, default: '' },
  favoriteMenuIds: { type: [Number], default: [] },
  savedBrews: {
    type: [
      {
        title: String,
        steepTime: Number,
        milkLevel: Number,
        sugarLevel: Number,
        spices: { type: mongoose.Schema.Types.Mixed, default: {} },
        tasteName: String,
      },
    ],
    default: [],
  },
}, { timestamps: true })

export default mongoose.model('CustomerLoyalty', customerLoyaltySchema)
