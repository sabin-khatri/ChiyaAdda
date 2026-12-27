import mongoose from 'mongoose'

const brewRecipeSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 60 },
  authorName: { type: String, required: true, trim: true, maxlength: 40 },
  steepTime: { type: Number, required: true, min: 1, max: 10 },
  milkLevel: { type: Number, required: true, min: 0, max: 80 },
  sugarLevel: { type: Number, required: true, min: 0, max: 100 },
  spices: {
    ginger: { type: Boolean, default: true },
    cardamom: { type: Boolean, default: true },
    cinnamon: { type: Boolean, default: false },
    cloves: { type: Boolean, default: false },
  },
  tasteName: { type: String, default: 'Custom Belbari Brew' },
  likes: { type: Number, default: 0, min: 0 },
  ordersCount: { type: Number, default: 0, min: 0 },
}, { timestamps: true })

export default mongoose.model('BrewRecipe', brewRecipeSchema)
