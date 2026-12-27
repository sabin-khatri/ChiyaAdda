import mongoose from 'mongoose'

const tableSessionSchema = new mongoose.Schema({
  tableId: { type: String, required: true, uppercase: true, trim: true },
  sessionCode: { type: String, unique: true, required: true, uppercase: true, trim: true },
  items: {
    type: [
      {
        itemKey: String,
        id: Number,
        comboId: String,
        name: String,
        price: Number,
        image: String,
        quantity: { type: Number, default: 1, min: 1 },
        options: { type: mongoose.Schema.Types.Mixed, default: null },
        addedBy: { type: String, default: 'Guest' },
      },
    ],
    default: [],
  },
  status: { type: String, enum: ['open', 'checked_out'], default: 'open' },
}, { timestamps: true })

export default mongoose.model('TableSession', tableSessionSchema)
