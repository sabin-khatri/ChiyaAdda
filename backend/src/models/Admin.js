import mongoose from 'mongoose'

const adminSchema = new mongoose.Schema({
  username: { type: String, unique: true, required: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['owner', 'cashier', 'kitchen'], default: 'owner' },
  displayName: { type: String, default: '' },
}, { timestamps: true })

export default mongoose.model('Admin', adminSchema)
