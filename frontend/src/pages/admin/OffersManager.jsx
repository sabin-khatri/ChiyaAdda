import { useEffect, useState } from 'react'
import { Sparkles, Tag, Plus, Trash2, Upload, Star, Power } from 'lucide-react'
import AnimatedPage from '../../components/layout/AnimatedPage'
import {
  getAdminPromos,
  createAdminPromo,
  updateAdminPromo,
  deleteAdminPromo,
  getAdminCombos,
  createAdminCombo,
  updateAdminCombo,
  deleteAdminCombo,
  uploadAdminImage,
} from '../../lib/api'
import toast from 'react-hot-toast'

const USE_MOCK = import.meta.env.VITE_USE_MOCK_API !== 'false'

const OffersManager = () => {
  const [promos, setPromos] = useState([])
  const [combos, setCombos] = useState([])
  const [loading, setLoading] = useState(!USE_MOCK)
  const [uploadingComboImg, setUploadingComboImg] = useState(false)

  const [promoForm, setPromoForm] = useState({
    code: '',
    type: 'percent',
    value: '15',
    minSubtotal: '0',
    maxDiscount: '0',
    expiresAt: '',
    description: '',
  })

  const [comboForm, setComboForm] = useState({
    title: '',
    subtitle: '',
    itemsText: '',
    originalPrice: '',
    comboPrice: '',
    badge: 'Combo Deal',
    image: '/images/masala-chiya.webp',
    isTodaysSpecial: false,
  })

  useEffect(() => {
    if (USE_MOCK) return
    let active = true
    Promise.all([getAdminPromos(), getAdminCombos()])
      .then(([p, c]) => {
        if (!active) return
        setPromos(p)
        setCombos(c)
      })
      .catch((err) => toast.error(err.message || 'Could not load offers.'))
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const handleCreatePromo = async (e) => {
    e.preventDefault()
    if (USE_MOCK) {
      toast('Connect live backend to save dynamic promos.')
      return
    }
    try {
      const created = await createAdminPromo({
        ...promoForm,
        value: Number(promoForm.value),
        minSubtotal: Number(promoForm.minSubtotal || 0),
        maxDiscount: Number(promoForm.maxDiscount || 0),
        expiresAt: promoForm.expiresAt || null,
      })
      setPromos((curr) => [created, ...curr])
      setPromoForm({ code: '', type: 'percent', value: '15', minSubtotal: '0', maxDiscount: '0', expiresAt: '', description: '' })
      toast.success(`Promo ${created.code} created!`)
    } catch (err) {
      toast.error(err.message || 'Could not create promo.')
    }
  }

  const handleTogglePromo = async (promo) => {
    try {
      const updated = await updateAdminPromo(promo._id, { active: !promo.active })
      setPromos((curr) => curr.map((p) => (p._id === promo._id ? updated : p)))
      toast.success(`${promo.code} ${updated.active ? 'activated' : 'paused'}.`)
    } catch (err) {
      toast.error(err.message || 'Could not update promo.')
    }
  }

  const handleDeletePromo = async (id) => {
    if (!window.confirm('Delete this promo code?')) return
    try {
      await deleteAdminPromo(id)
      setPromos((curr) => curr.filter((p) => p._id !== id))
      toast.success('Promo deleted.')
    } catch (err) {
      toast.error(err.message || 'Delete failed.')
    }
  }

  const handleComboImageUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingComboImg(true)
    try {
      const res = await uploadAdminImage(file)
      setComboForm((curr) => ({ ...curr, image: res.url }))
      toast.success('Combo image uploaded!')
    } catch (err) {
      toast.error(err.message || 'Upload failed.')
    } finally {
      setUploadingComboImg(false)
    }
  }

  const handleCreateCombo = async (e) => {
    e.preventDefault()
    if (USE_MOCK) {
      toast('Connect live backend to save combo deals.')
      return
    }
    try {
      const created = await createAdminCombo({
        ...comboForm,
        originalPrice: Number(comboForm.originalPrice || comboForm.comboPrice),
        comboPrice: Number(comboForm.comboPrice),
      })
      const refreshed = await getAdminCombos()
      setCombos(refreshed)
      setComboForm({ title: '', subtitle: '', itemsText: '', originalPrice: '', comboPrice: '', badge: 'Combo Deal', image: '/images/masala-chiya.webp', isTodaysSpecial: false })
      toast.success(`Combo "${created.title}" added!`)
    } catch (err) {
      toast.error(err.message || 'Could not create combo.')
    }
  }

  const handleSetSpecial = async (combo) => {
    try {
      await updateAdminCombo(combo._id, { isTodaysSpecial: !combo.isTodaysSpecial })
      setCombos(await getAdminCombos())
      toast.success(combo.isTodaysSpecial ? 'Removed Today\'s Special badge.' : `${combo.title} set as Today's Special!`)
    } catch (err) {
      toast.error(err.message || 'Could not update combo.')
    }
  }

  const handleDeleteCombo = async (id) => {
    if (!window.confirm('Delete this combo deal?')) return
    try {
      await deleteAdminCombo(id)
      setCombos((curr) => curr.filter((c) => c._id !== id))
      toast.success('Combo deleted.')
    } catch (err) {
      toast.error(err.message || 'Delete failed.')
    }
  }

  return (
    <AnimatedPage className="space-y-8 p-1">
      <div className="border-b-2 border-chiya-ink/10 pb-6">
        <h1 className="text-3xl font-display font-black text-chiya-ink">🎁 Promos, Combos & Today&apos;s Special</h1>
        <p className="text-sm font-sans font-medium text-chiya-ink/65 mt-1">
          Create discount codes with expiry & minimum spend, and feature Belbari combo bundles on the Home & Menu pages.
        </p>
      </div>

      {USE_MOCK && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 text-sm font-semibold text-amber-800">
          Connect the live backend (`VITE_USE_MOCK_API=false`) to manage dynamic promo codes and combos in MongoDB.
        </div>
      )}

      {/* Promo Codes Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        <form onSubmit={handleCreatePromo} className="bg-white border-2 border-chiya-ink rounded-[2rem] p-6 shadow-[6px_6px_0px_0px_var(--color-ink)] space-y-4">
          <h2 className="text-lg font-display font-black flex items-center gap-2">
            <Tag size={18} className="text-chiya-orange" /> Create Promo Code
          </h2>
          <div>
            <label className="block text-xs font-bold uppercase text-chiya-ink/70 mb-1">Code</label>
            <input
              type="text"
              required
              placeholder="e.g. BELBARI25"
              value={promoForm.code}
              onChange={(e) => setPromoForm({ ...promoForm, code: e.target.value.toUpperCase() })}
              className="w-full px-3.5 py-2.5 rounded-xl border-2 border-chiya-ink/20 text-sm font-mono font-bold uppercase"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase text-chiya-ink/70 mb-1">Type</label>
              <select
                value={promoForm.type}
                onChange={(e) => setPromoForm({ ...promoForm, type: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border-2 border-chiya-ink/20 text-sm font-semibold bg-white"
              >
                <option value="percent">% Percent Off</option>
                <option value="flat">Flat Rs. Off</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-chiya-ink/70 mb-1">
                {promoForm.type === 'percent' ? 'Percent (%)' : 'Amount (Rs.)'}
              </label>
              <input
                type="number"
                min="1"
                required
                value={promoForm.value}
                onChange={(e) => setPromoForm({ ...promoForm, value: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border-2 border-chiya-ink/20 text-sm font-semibold"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase text-chiya-ink/70 mb-1">Min Order (Rs.)</label>
              <input
                type="number"
                min="0"
                value={promoForm.minSubtotal}
                onChange={(e) => setPromoForm({ ...promoForm, minSubtotal: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border-2 border-chiya-ink/20 text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-chiya-ink/70 mb-1">Expiry Date</label>
              <input
                type="date"
                value={promoForm.expiresAt}
                onChange={(e) => setPromoForm({ ...promoForm, expiresAt: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border-2 border-chiya-ink/20 text-xs font-semibold"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-chiya-ink/70 mb-1">Description</label>
            <input
              type="text"
              placeholder="e.g. Weekend Tea Lover Offer"
              value={promoForm.description}
              onChange={(e) => setPromoForm({ ...promoForm, description: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border-2 border-chiya-ink/20 text-sm"
            />
          </div>
          <button type="submit" className="w-full btn-primary py-2.5 text-xs justify-center">
            <Plus size={15} /> Add Promo Code
          </button>
        </form>

        <div className="lg:col-span-2 bg-white border-2 border-chiya-ink rounded-[2rem] p-6 shadow-[6px_6px_0px_0px_var(--color-ink)]">
          <h2 className="text-lg font-display font-black mb-4">Active & Saved Promo Codes</h2>
          {loading ? (
            <p className="text-sm text-chiya-ink/60">Loading promos...</p>
          ) : promos.length === 0 ? (
            <p className="text-sm text-chiya-ink/60">No promo codes found.</p>
          ) : (
            <div className="space-y-3">
              {promos.map((p) => (
                <div key={p._id} className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl border-2 border-chiya-ink/15 bg-chiya-cream/45">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-black text-sm text-chiya-orange">{p.code}</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-chiya-ink text-white">
                        {p.type === 'flat' ? `Rs. ${p.value} OFF` : `${p.value}% OFF`}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${p.active ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-600'}`}>
                        {p.active ? 'Active' : 'Paused'}
                      </span>
                    </div>
                    <p className="text-xs text-chiya-ink/70 mt-1">
                      {p.description || 'Promo offer'} • Min Rs. {p.minSubtotal || 0} • Used {p.usageCount || 0}x
                      {p.expiresAt ? ` • Expires ${new Date(p.expiresAt).toLocaleDateString()}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleTogglePromo(p)}
                      className="px-3 py-1.5 rounded-xl border border-chiya-ink/30 bg-white hover:bg-chiya-yellow text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Power size={12} /> {p.active ? 'Pause' : 'Enable'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePromo(p._id)}
                      className="p-2 rounded-xl text-red-500 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Combo Deals Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        <form onSubmit={handleCreateCombo} className="bg-white border-2 border-chiya-ink rounded-[2rem] p-6 shadow-[6px_6px_0px_0px_var(--color-ink)] space-y-4">
          <h2 className="text-lg font-display font-black flex items-center gap-2">
            <Sparkles size={18} className="text-chiya-pink" /> Create Combo Deal
          </h2>
          <div>
            <label className="block text-xs font-bold uppercase text-chiya-ink/70 mb-1">Combo Title</label>
            <input
              type="text"
              required
              placeholder="e.g. Chiya & Sel Roti Set"
              value={comboForm.title}
              onChange={(e) => setComboForm({ ...comboForm, title: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border-2 border-chiya-ink/20 text-sm font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-chiya-ink/70 mb-1">Included Items Summary</label>
            <input
              type="text"
              required
              placeholder="2x Masala Chiya, 1x Chicken Momo"
              value={comboForm.itemsText}
              onChange={(e) => setComboForm({ ...comboForm, itemsText: e.target.value, subtitle: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border-2 border-chiya-ink/20 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase text-chiya-ink/70 mb-1">Regular Price</label>
              <input
                type="number"
                min="0"
                value={comboForm.originalPrice}
                onChange={(e) => setComboForm({ ...comboForm, originalPrice: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border-2 border-chiya-ink/20 text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-chiya-ink/70 mb-1">Combo Price</label>
              <input
                type="number"
                min="0"
                required
                value={comboForm.comboPrice}
                onChange={(e) => setComboForm({ ...comboForm, comboPrice: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border-2 border-chiya-ink/20 text-sm font-semibold"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-chiya-ink/70 mb-1">Combo Image</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={comboForm.image}
                onChange={(e) => setComboForm({ ...comboForm, image: e.target.value })}
                className="flex-1 min-w-0 px-3 py-2 rounded-xl border-2 border-chiya-ink/20 text-xs"
              />
              <label className="px-3 py-2 rounded-xl border-2 border-chiya-ink bg-chiya-cream hover:bg-chiya-yellow text-xs font-black cursor-pointer inline-flex items-center gap-1 shrink-0">
                <Upload size={13} /> {uploadingComboImg ? '...' : 'Upload'}
                <input type="file" accept="image/*" onChange={handleComboImageUpload} className="hidden" />
              </label>
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={comboForm.isTodaysSpecial}
              onChange={(e) => setComboForm({ ...comboForm, isTodaysSpecial: e.target.checked })}
            />
            Feature as Today&apos;s Special on Home Page
          </label>
          <button type="submit" className="w-full btn-primary py-2.5 text-xs justify-center">
            <Plus size={15} /> Create Combo Deal
          </button>
        </form>

        <div className="lg:col-span-2 bg-white border-2 border-chiya-ink rounded-[2rem] p-6 shadow-[6px_6px_0px_0px_var(--color-ink)]">
          <h2 className="text-lg font-display font-black mb-4">Active Combo Deals</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {combos.map((combo) => (
              <div key={combo._id} className="rounded-2xl border-2 border-chiya-ink/15 bg-chiya-cream/40 overflow-hidden flex flex-col justify-between">
                <div>
                  <div className="h-32 relative overflow-hidden">
                    <img src={combo.image} alt={combo.title} className="w-full h-full object-cover" />
                    {combo.isTodaysSpecial && (
                      <span className="absolute top-2 left-2 px-2.5 py-0.5 rounded-full bg-chiya-pink text-white text-[10px] font-black uppercase">
                        Today&apos;s Special
                      </span>
                    )}
                  </div>
                  <div className="p-4">
                    <h3 className="font-display font-black text-base text-chiya-ink">{combo.title}</h3>
                    <p className="text-xs text-chiya-ink/70 mt-1">{combo.itemsText}</p>
                    <div className="flex items-center gap-2 mt-2">
                      <span className="font-display font-black text-chiya-orange">Rs. {combo.comboPrice}</span>
                      {combo.originalPrice > combo.comboPrice && (
                        <span className="text-xs line-through text-chiya-ink/45">Rs. {combo.originalPrice}</span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="px-4 pb-4 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleSetSpecial(combo)}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                      combo.isTodaysSpecial ? 'bg-chiya-yellow border-chiya-ink text-chiya-ink' : 'bg-white border-chiya-ink/25 text-chiya-ink/70'
                    }`}
                  >
                    <Star size={12} /> {combo.isTodaysSpecial ? 'Special Active' : 'Make Special'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCombo(combo._id)}
                    className="p-2 rounded-xl text-red-500 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AnimatedPage>
  )
}

export default OffersManager
