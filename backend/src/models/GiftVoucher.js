import mongoose from 'mongoose'

const giftVoucherSchema = new mongoose.Schema({
  code: { type: String, unique: true, required: true, uppercase: true, trim: true },
  amount: { type: Number, required: true, min: 50 },
  balance: { type: Number, required: true, min: 0 },
  senderName: { type: String, required: true, trim: true },
  recipientName: { type: String, required: true, trim: true },
  message: { type: String, default: '', maxlength: 200 },
  active: { type: Boolean, default: true },
  usedByOrderRef: { type: String, default: '' },
}, { timestamps: true })

export default mongoose.model('GiftVoucher', giftVoucherSchema)
