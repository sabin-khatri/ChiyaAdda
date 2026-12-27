import mongoose from 'mongoose'

const songRequestSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  artist: { type: String, default: '', trim: true },
  requestedBy: { type: String, default: 'Guest', trim: true },
  tableNumber: { type: String, default: '', trim: true },
  votes: { type: Number, default: 1, min: 0 },
  status: { type: String, enum: ['Queued', 'Playing', 'Played'], default: 'Queued' },
}, { timestamps: true })

export default mongoose.model('SongRequest', songRequestSchema)
