import { useState } from 'react'
import { CloudRain, Zap, Heart, Flame, Plus } from 'lucide-react'
import useCartStore from '../../store/cartStore'
import { menuItems as mockMenu } from '../../data/mockMenu'
import toast from 'react-hot-toast'

const moods = [
  {
    id: 'rainy',
    label: 'Rainy / Chiso',
    icon: CloudRain,
    color: 'bg-sky-50 border-sky-300 text-sky-900',
    pitch: 'Warm ginger & crispy samosa to beat the Belbari chill.',
    itemIds: [4, 11],
  },
  {
    id: 'focus',
    label: 'Study / Focus',
    icon: Zap,
    color: 'bg-amber-50 border-amber-300 text-amber-900',
    pitch: 'Strong Ilam orthodox tea or bold espresso for deep focus.',
    itemIds: [3, 9],
  },
  {
    id: 'hangout',
    label: 'Friends Adda',
    icon: Flame,
    color: 'bg-orange-50 border-orange-300 text-orange-900',
    pitch: 'Classic Masala Chiya paired with juicy Chicken Momo.',
    itemIds: [1, 8],
  },
  {
    id: 'sweet',
    label: 'Sweet Craving',
    icon: Heart,
    color: 'bg-pink-50 border-pink-300 text-pink-900',
    pitch: 'Creamy iced latte and a warm dark chocolate brownie.',
    itemIds: [10, 13],
  },
]

const MoodRecommender = ({ catalog = mockMenu }) => {
  const [selectedId, setSelectedId] = useState('rainy')
  const addItem = useCartStore((s) => s.addItem)
  const activeMood = moods.find((m) => m.id === selectedId) || moods[0]
  const suggested = activeMood.itemIds
    .map((id) => catalog.find((item) => item.id === id) || mockMenu.find((item) => item.id === id))
    .filter(Boolean)

  const handleQuickOrderPair = () => {
    suggested.forEach((item) => addItem(item, 1))
    toast.success(`Added ${activeMood.label} pairing to cart!`, { icon: '☕' })
  }

  return (
    <div className="bg-white/85 border-2 border-chiya-ink rounded-3xl p-5 sm:p-6 shadow-pop space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[10px] font-display font-black uppercase tracking-widest text-chiya-orange">
            Belbari Mood Recommender
          </span>
          <h3 className="text-lg font-display font-black text-chiya-ink">
            What&apos;s your vibe right now?
          </h3>
        </div>
        <div className="flex flex-wrap gap-2">
          {moods.map((mood) => {
            const Icon = mood.icon
            const active = mood.id === selectedId
            return (
              <button
                key={mood.id}
                type="button"
                onClick={() => setSelectedId(mood.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-display font-bold border-2 inline-flex items-center gap-1.5 cursor-pointer transition ${
                  active ? 'bg-chiya-ink text-white border-chiya-ink' : 'bg-chiya-cream/70 text-chiya-ink border-chiya-ink/15 hover:border-chiya-ink'
                }`}
              >
                <Icon size={13} /> {mood.label}
              </button>
            )
          })}
        </div>
      </div>

      <div className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${activeMood.color}`}>
        <div className="space-y-1">
          <p className="text-xs font-bold">{activeMood.pitch}</p>
          <div className="flex flex-wrap gap-2 pt-1">
            {suggested.map((item) => (
              <span key={item.id} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/90 border border-black/10 text-xs font-display font-black text-chiya-ink">
                <img src={item.image} alt="" className="w-4 h-4 rounded-full object-cover" />
                {item.name} · Rs. {item.price}
              </span>
            ))}
          </div>
        </div>
        <button
          type="button"
          onClick={handleQuickOrderPair}
          className="btn-primary py-2.5 px-4 text-xs shrink-0"
        >
          <Plus size={14} /> Add Pair to Cart
        </button>
      </div>
    </div>
  )
}

export default MoodRecommender
