import 'dotenv/config'
import mongoose from 'mongoose'
import MenuItem from './models/MenuItem.js'
import { menuItems } from '../../frontend/src/data/mockMenu.js'

const seed = async () => {
  if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI in backend/.env')
  await mongoose.connect(process.env.MONGODB_URI, { dbName: 'chiyaghar' })
  for (const item of menuItems) {
    await MenuItem.updateOne({ legacyId: item.id }, {
      $set: {
        legacyId: item.id, name: item.name, categoryId: item.categoryId,
        description: item.description, price: item.price, image: item.image,
        popular: Boolean(item.popular), tags: item.tags || [],
        customizationId: item.customizationId || '', available: true,
      },
    }, { upsert: true })
  }
  console.log(`Seeded ${menuItems.length} menu items into chiyaghar.`)
  await mongoose.disconnect()
}

seed().catch(async (error) => {
  console.error(error.message)
  await mongoose.disconnect()
  process.exit(1)
})
