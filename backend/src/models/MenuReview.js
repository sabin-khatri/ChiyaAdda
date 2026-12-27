import mongoose from 'mongoose'

const menuReviewSchema = new mongoose.Schema({
  menuLegacyId: { type: Number, required: true, index: true },
  customerName: { type: String, required: true, trim: true },
  phone: { type: String, default: '', trim: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, default: '', trim: true, maxlength: 400 },
}, { timestamps: true })

export default mongoose.model('MenuReview', menuReviewSchema)
