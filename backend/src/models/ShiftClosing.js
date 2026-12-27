import mongoose from 'mongoose'

const shiftClosingSchema = new mongoose.Schema({
  date: { type: String, required: true },
  cashierName: { type: String, default: 'Admin', trim: true },
  openingCash: { type: Number, required: true, min: 0 },
  expectedCashSales: { type: Number, default: 0, min: 0 },
  expectedQrSales: { type: Number, default: 0, min: 0 },
  actualCashCount: { type: Number, required: true, min: 0 },
  difference: { type: Number, default: 0 },
  notes: { type: String, default: '' },
}, { timestamps: true })

export default mongoose.model('ShiftClosing', shiftClosingSchema)
