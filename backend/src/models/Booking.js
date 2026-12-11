import mongoose from 'mongoose'

const bookingSchema = new mongoose.Schema({
  bookingRef: { type: String, unique: true, required: true },
  date: { type: String, required: true },
  timeSlot: { type: String, required: true },
  selectedTable: { type: String, required: true },
  guests: { type: Number, required: true, min: 1 },
  name: { type: String, required: true, trim: true },
  phone: { type: String, required: true, trim: true },
  requests: { type: String, default: '' },
  status: { type: String, enum: ['Confirmed', 'Cancelled'], default: 'Confirmed' },
}, { timestamps: true })

bookingSchema.index(
  { date: 1, timeSlot: 1, selectedTable: 1 },
  { unique: true, partialFilterExpression: { status: 'Confirmed' } },
)
export default mongoose.model('Booking', bookingSchema)
