import mongoose from 'mongoose'

const adminSchema = new mongoose.Schema({
  username: { type: String, unique: true, required: true, trim: true },
  passwordHash: { type: String, required: true },
}, { timestamps: true })

export default mongoose.model('Admin', adminSchema)
