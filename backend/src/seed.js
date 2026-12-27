import 'dotenv/config'
import mongoose from 'mongoose'
import MenuItem from './models/MenuItem.js'
import PromoCode from './models/PromoCode.js'
import ComboDeal from './models/ComboDeal.js'
import InventoryItem from './models/InventoryItem.js'
import BrewRecipe from './models/BrewRecipe.js'
import { menuItems } from '../../frontend/src/data/mockMenu.js'

export const defaultPromos = [
  {
    code: '10_OFF',
    type: 'percent',
    value: 10,
    minSubtotal: 0,
    active: true,
    description: '10% off on any Chiya Ghar order',
  },
  {
    code: 'CHIYA_LOVE',
    type: 'percent',
    value: 15,
    minSubtotal: 150,
    active: true,
    description: '15% off on orders above Rs. 150',
  },
  {
    code: 'FREE_MOMO',
    type: 'percent',
    value: 20,
    minSubtotal: 250,
    active: true,
    description: '20% off on orders above Rs. 250',
  },
  {
    code: 'BELBARI50',
    type: 'flat',
    value: 50,
    minSubtotal: 300,
    active: true,
    description: 'Flat Rs. 50 off on orders above Rs. 300',
  },
]

export const defaultCombos = [
  {
    title: 'Belbari Adda Combo',
    subtitle: '2x Classic Masala Chiya + 1x Chicken Momo',
    description: 'Our most loved evening hangout combo in Belbari — two steaming spiced masala teas paired with juicy hand-folded momo.',
    itemsText: '2x Classic Masala Chiya, 1x Chicken Momo (Full)',
    menuItemIds: [1, 1, 8],
    originalPrice: 490,
    comboPrice: 410,
    image: '/images/masala-chiya.webp',
    badge: "Today's Special",
    isTodaysSpecial: true,
    active: true,
  },
  {
    title: 'Morning Warmth Duo',
    subtitle: '1x Dudh Chiya + 1x Vegetable Samosa (2 pcs)',
    description: 'Start your Belbari morning right with slow-brewed dudh chiya and crispy golden samosas.',
    itemsText: '1x Dudh Chiya, 1x Vegetable Samosa',
    menuItemIds: [2, 11],
    originalPrice: 180,
    comboPrice: 150,
    image: '/images/dudh-chiya.jpg',
    badge: 'Morning Deal',
    isTodaysSpecial: false,
    active: true,
  },
  {
    title: 'Coffee & Chocolate Break',
    subtitle: '1x Iced Latte + 1x Warm Chocolate Brownie',
    description: 'Chilled espresso latte paired with rich dark chocolate brownie for sweet afternoons.',
    itemsText: '1x Iced Latte, 1x Chocolate Brownie',
    menuItemIds: [10, 13],
    originalPrice: 400,
    comboPrice: 340,
    image: '/images/coffeecup.png',
    badge: 'Sweet Save',
    isTodaysSpecial: false,
    active: true,
  },
]

export const defaultInventory = [
  { name: 'Fresh Buffalo Milk', unit: 'liters', quantity: 25, minThreshold: 5, linkedMenuLegacyIds: [1, 2] },
  { name: 'Ilam Orthodox Tea Leaves', unit: 'kg', quantity: 8, minThreshold: 2, linkedMenuLegacyIds: [3, 4, 5, 6] },
  { name: 'Chicken Momo Batch', unit: 'plates', quantity: 30, minThreshold: 6, linkedMenuLegacyIds: [8] },
  { name: 'Samosa & Chutney Prep', unit: 'pcs', quantity: 40, minThreshold: 10, linkedMenuLegacyIds: [11] },
]

export const defaultBrewRecipes = [
  {
    title: 'Belbari Evening Kadak',
    authorName: 'Aarav T.',
    steepTime: 5,
    milkLevel: 45,
    sugarLevel: 60,
    spices: { ginger: true, cardamom: true, cinnamon: true, cloves: false },
    tasteName: 'Perfect Masala Chiya',
    likes: 14,
    ordersCount: 9,
  },
  {
    title: 'Yeti Morning Wakeup',
    authorName: 'Sita R.',
    steepTime: 7,
    milkLevel: 0,
    sugarLevel: 25,
    spices: { ginger: true, cardamom: false, cinnamon: false, cloves: true },
    tasteName: 'Yeti Black Brew',
    likes: 11,
    ordersCount: 6,
  },
]

export async function ensureSeedDefaults() {
  if ((await PromoCode.countDocuments()) === 0) {
    await PromoCode.insertMany(defaultPromos)
    console.log(`Seeded ${defaultPromos.length} default promo codes.`)
  }
  if ((await ComboDeal.countDocuments()) === 0) {
    await ComboDeal.insertMany(defaultCombos)
    console.log(`Seeded ${defaultCombos.length} default combo deals.`)
  }
  if ((await InventoryItem.countDocuments()) === 0) {
    await InventoryItem.insertMany(defaultInventory)
  }
  if ((await BrewRecipe.countDocuments()) === 0) {
    await BrewRecipe.insertMany(defaultBrewRecipes)
  }
}

const isMain = process.argv[1] && process.argv[1].endsWith('seed.js')
if (isMain) {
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
    await ensureSeedDefaults()
    console.log(`Seeded ${menuItems.length} menu items into chiyaghar.`)
    await mongoose.disconnect()
  }

  seed().catch(async (error) => {
    console.error(error.message)
    await mongoose.disconnect()
    process.exit(1)
  })
}
