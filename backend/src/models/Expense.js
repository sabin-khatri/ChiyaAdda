import mongoose from 'mongoose'

const expenseSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  category: { type: String, enum: ['Ingredients', 'Gas & Utilities', 'Staff', 'Packaging', 'Other'], default: 'Ingredients' },
  amount: { type: Number, required: true, min: 0 },
  date: { type: String, required: true },
  notes: { type: String, default: '' },
}, { timestamps: true })

export default mongoose.model('Expense', expenseSchema)
