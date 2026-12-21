import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { Trash2, Plus, Minus, ArrowLeft, ArrowRight, Truck, Store, UtensilsCrossed, Tag, X } from 'lucide-react'
import AnimatedPage from '../components/layout/AnimatedPage'
import useCartStore from '../store/cartStore'
import useDocumentTitle from '../hooks/useDocumentTitle'
import useStoreSettings from '../hooks/useStoreSettings'
import { useT } from '../data/translations'
import { validatePromoCode } from '../lib/api'
import { getFadeUp } from '../motion/variants'
import { getCustomizationSchema, formatOptionsSummary } from '../data/customizationSchemas'
import toast from 'react-hot-toast'

const Cart = () => {
  useDocumentTitle('Your Cart')
  const { 
    items, 
    removeItem, 
    updateQuantity, 
    getOrderTotals,
    pickupMode, 
    tableNumber,
    deliveryFee, 
    eta, 
    setPickupMode,
    setConfiguredDeliveryFee,
    appliedPromo,
    applyPromoDetails,
    clearPromo,
  } = useCartStore()
  const settings = useStoreSettings()
  const t = useT()
  const [promoInput, setPromoInput] = useState('')
  const [checkingPromo, setCheckingPromo] = useState(false)

  useEffect(() => {
    if (typeof settings.deliveryFee === 'number') {
      setConfiguredDeliveryFee(settings.deliveryFee)
    }
  }, [settings.deliveryFee, setConfiguredDeliveryFee])
  
  const navigate = useNavigate()
  const shouldReduce = useReducedMotion()
  const fadeUp = getFadeUp(shouldReduce)
  const { subtotal: total, discount, tax, total: grandTotal } = getOrderTotals()

  const handleApplyPromo = async (e) => {
    e.preventDefault()
    if (!promoInput.trim()) return
    setCheckingPromo(true)
    try {
      const res = await validatePromoCode(promoInput.trim(), total)
      applyPromoDetails(res)
      toast.success(`Applied ${res.code} (-Rs. ${res.discount})!`, { icon: '🎟️' })
      setPromoInput('')
    } catch (err) {
      toast.error(err.message || 'Invalid promo code.')
    } finally {
      setCheckingPromo(false)
    }
  }

  return (
    <AnimatedPage className="min-h-screen bg-chiya-cream py-12">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <h1 className="text-3xl md:text-4xl font-display font-black text-chiya-ink mb-8">{t.cart.title}</h1>

        {items.length === 0 ? (
          <motion.div 
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            className="liquid-glass-panel rounded-[2rem] p-12 text-center ring-1 ring-chiya-ink/10"
          >
            <div className="w-24 h-24 liquid-glass-pill rounded-full flex items-center justify-center mx-auto mb-6">
              <svg className="w-12 h-12 text-chiya-orange" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
              </svg>
            </div>
            <h2 className="text-2xl font-display font-black text-chiya-ink mb-4">Your cart is empty</h2>
            <p className="text-chiya-ink/75 mb-8 font-sans font-medium">Looks like you haven't added any delicious teas or snacks yet.</p>
            <Link to="/menu" className="liquid-glass-btn water-glass-sheen text-white font-display font-black px-8 py-3.5 rounded-full inline-flex items-center gap-2">
              <ArrowLeft size={18} /> Browse Menu
            </Link>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
            
            {/* Items List */}
            <div className="lg:col-span-2">
              <div className="liquid-glass-panel rounded-[2rem] ring-1 ring-chiya-ink/10 overflow-hidden">
                <ul className="divide-y divide-chiya-ink/10">
                  <AnimatePresence mode="popLayout">
                    {items.map((item) => (
                      <motion.li 
                        key={item.cartItemId}
                        layout
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2 }}
                        className="p-4 sm:p-6 flex items-start gap-3 sm:gap-6 bg-white/35 backdrop-blur-md"
                      >
                        <div className="w-20 h-20 sm:w-28 sm:h-28 shrink-0 rounded-2xl p-0.5 bg-white/80 border border-white shadow-md overflow-hidden">
                          <img src={item.image} alt={item.name} className="w-full h-full rounded-[14px] object-cover" />
                        </div>
                        
                        <div className="flex-grow min-w-0 flex flex-col justify-between h-full">
                          <div className="flex justify-between items-start mb-1">
                            <div className="min-w-0 pr-1">
                              <h3 className="text-base sm:text-lg font-display font-black text-chiya-ink leading-snug break-words">{item.name}</h3>
                              {item.options && (() => {
                                const schema = getCustomizationSchema(item)
                                const summary = formatOptionsSummary(item.options, schema)
                                return (
                                  <p className="text-xs font-bold text-chiya-ink/65 mt-1.5 flex gap-1.5 flex-wrap">
                                    {(summary.length ? summary : Object.entries(item.options).map(([k, v]) => ({ key: k, label: k, value: v }))).map(({ key, label, value }) => (
                                      <span key={key} className="liquid-glass-pill px-2.5 py-0.5 rounded-full text-[10px]">
                                        {label}: {value}
                                      </span>
                                    ))}
                                  </p>
                                )
                              })()}
                            </div>
                            <button 
                              onClick={() => removeItem(item.cartItemId)}
                              aria-label={`Remove ${item.name} from cart`}
                              className="shrink-0 text-chiya-pink hover:text-red-600 p-1.5 rounded-full liquid-glass-pill cursor-pointer transition-colors"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                          
                          <p className="text-chiya-orange font-display font-black mb-4">Rs. {item.price}</p>
                          
                          <div className="flex items-center gap-2 sm:gap-4">
                            <div className="flex items-center rounded-full liquid-glass-pill p-1">
                              <button 
                                onClick={() => updateQuantity(item.cartItemId, item.quantity - 1)}
                                aria-label={`Decrease ${item.name} quantity`}
                                className="w-8 h-8 rounded-full flex items-center justify-center text-chiya-ink hover:bg-white/70 transition font-extrabold cursor-pointer disabled:opacity-35"
                                disabled={item.quantity <= 1}
                              >
                                <Minus size={14} />
                              </button>
                              <span className="px-3.5 font-display font-extrabold min-w-[2.2rem] text-center text-sm text-chiya-ink">
                                {item.quantity}
                              </span>
                              <button 
                                onClick={() => updateQuantity(item.cartItemId, item.quantity + 1)}
                                aria-label={`Increase ${item.name} quantity`}
                                className="w-8 h-8 rounded-full flex items-center justify-center text-chiya-ink hover:bg-white/70 transition font-extrabold cursor-pointer"
                              >
                                <Plus size={14} />
                              </button>
                            </div>
                            <span className="font-display font-black text-chiya-ink text-sm sm:text-base ml-auto">
                              Rs. {item.price * item.quantity}
                            </span>
                          </div>
                        </div>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              </div>
            </div>

            {/* Summary Panel */}
            <div className="lg:col-span-1">
              <div className="liquid-glass-panel rounded-[2rem] ring-1 ring-chiya-ink/10 p-6 sticky top-28 space-y-6">
                <h3 className="text-xl font-display font-black text-chiya-ink border-b border-chiya-ink/10 pb-4">Order Summary</h3>
                
                {/* Pickup/Delivery/Dine-in Toggle */}
                <div>
                  <label className="block text-xs font-display font-extrabold uppercase text-chiya-ink/60 mb-2">Fulfillment Mode</label>
                  <div className={`grid ${tableNumber ? 'grid-cols-3' : 'grid-cols-2'} gap-1.5 liquid-glass-pill p-1 rounded-full`}>
                    {tableNumber && (
                      <button
                        onClick={() => setPickupMode('dine-in')}
                        className={`flex items-center justify-center gap-1 py-2 rounded-full font-display font-bold text-xs cursor-pointer transition ${pickupMode === 'dine-in' ? 'liquid-glass-btn text-white' : 'text-chiya-ink'}`}
                      >
                        <UtensilsCrossed size={14} /> {tableNumber}
                      </button>
                    )}
                    <button
                      onClick={() => setPickupMode('pickup')}
                      className={`flex items-center justify-center gap-1.5 py-2 rounded-full font-display font-bold text-xs cursor-pointer transition ${pickupMode === 'pickup' ? 'liquid-glass-btn text-white' : 'text-chiya-ink'}`}
                    >
                      <Store size={14} /> Pickup
                    </button>
                    <button
                      onClick={() => setPickupMode('delivery')}
                      className={`flex items-center justify-center gap-1.5 py-2 rounded-full font-display font-bold text-xs cursor-pointer transition ${pickupMode === 'delivery' ? 'liquid-glass-btn text-white' : 'text-chiya-ink'}`}
                    >
                      <Truck size={14} /> Delivery
                    </button>
                  </div>
                </div>

                {/* Info Box */}
                <div className="liquid-glass-pill px-4 py-3 rounded-2xl flex items-center justify-between text-sm font-bold text-chiya-ink">
                  <span>Estimated Time:</span>
                  <span className="text-chiya-orange font-display font-black">{eta}</span>
                </div>

                {/* Promo Code Input */}
                <form onSubmit={handleApplyPromo} className="space-y-2">
                  {appliedPromo ? (
                    <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-green-100/80 border border-green-300 text-xs font-bold text-green-800">
                      <span className="inline-flex items-center gap-1.5"><Tag size={13} /> {appliedPromo} applied</span>
                      <button type="button" onClick={clearPromo} className="p-0.5 hover:text-red-600 cursor-pointer" title="Remove promo">
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={promoInput}
                        onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                        placeholder={t.cart.promoPlaceholder}
                        className="flex-1 min-w-0 px-3.5 py-2 rounded-full border border-chiya-ink/20 bg-white/80 text-xs font-bold uppercase focus:outline-none focus:border-chiya-orange"
                      />
                      <button
                        type="submit"
                        disabled={checkingPromo}
                        className="px-4 py-2 rounded-full bg-chiya-ink text-white hover:bg-chiya-orange text-xs font-display font-black cursor-pointer transition shrink-0"
                      >
                        {checkingPromo ? '...' : t.cart.apply}
                      </button>
                    </div>
                  )}
                </form>
                
                <div className="space-y-3.5 font-sans font-bold text-chiya-ink/80 text-sm">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span className="text-chiya-ink">Rs. {total}</span>
                  </div>
                  
                  {discount > 0 && (
                    <div className="flex justify-between text-green-700 bg-green-100/70 backdrop-blur-md p-2.5 rounded-xl border border-green-200">
                      <span>Promo Discount ({appliedPromo})</span>
                      <span>- Rs. {discount}</span>
                    </div>
                  )}

                  <div className="flex justify-between">
                    <span>Delivery Fee</span>
                    <span className="text-chiya-ink">Rs. {deliveryFee}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Tax (10%)</span>
                    <span className="text-chiya-ink">Rs. {tax}</span>
                  </div>
                  <div className="border-t border-chiya-ink/15 pt-4 flex justify-between items-center text-chiya-ink">
                    <span className="font-display font-black text-lg">Total</span>
                    <span className="font-display font-black text-2xl text-chiya-orange">
                      Rs. {grandTotal}
                    </span>
                  </div>
                </div>

                <button 
                  onClick={() => navigate('/checkout')}
                  className="w-full liquid-glass-btn water-glass-sheen text-white font-display font-black rounded-full flex items-center justify-center gap-2 py-3.5 text-base cursor-pointer"
                >
                  Proceed to Checkout <ArrowRight size={18} />
                </button>
                
                <Link to="/menu" className="w-full text-center block text-chiya-orange font-display font-bold hover:underline">
                  Continue Shopping
                </Link>
              </div>
            </div>
          </div>
        )}

      </div>
    </AnimatedPage>
  )
}

export default Cart
