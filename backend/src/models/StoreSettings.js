import mongoose from 'mongoose'

const storeSettingsSchema = new mongoose.Schema({
  key: { type: String, unique: true, default: 'main' },
  shopName: { type: String, default: 'Chiya-Ghar Belbari' },
  address: { type: String, default: 'Belbari Chowk, Morang, Koshi Province, Nepal' },
  phone: { type: String, default: '+977 980-0000000' },
  phoneAlt: { type: String, default: '+977 021-540000' },
  email: { type: String, default: 'chiyaghar.belbari@gmail.com' },
  hoursWeekday: { type: String, default: 'Sun - Thu: 7:00 AM - 9:00 PM' },
  hoursWeekend: { type: String, default: 'Fri - Sat: 7:00 AM - 10:00 PM' },
  panNumber: { type: String, default: '' },
  deliveryFee: { type: Number, default: 50, min: 0 },
  qrMerchantName: { type: String, default: 'Chiya Ghar Belbari' },
  qrNote: { type: String, default: 'Scan Fonepay / eSewa QR at checkout and enter your remarks or transaction code.' },
  qrImageUrl: { type: String, default: '' },
  esewaEnabled: { type: Boolean, default: true },
  khaltiEnabled: { type: Boolean, default: true },
  loyaltyEnabled: { type: Boolean, default: true },
  stampsForFreeCup: { type: Number, default: 9, min: 3, max: 20 },
  freeCupValue: { type: Number, default: 120, min: 50 },
}, { timestamps: true })

export default mongoose.model('StoreSettings', storeSettingsSchema)
