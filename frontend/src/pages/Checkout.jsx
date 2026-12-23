import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { CheckCircle2, ChevronRight, ArrowLeft, Receipt, QrCode, Gift, ShieldCheck, Wallet } from 'lucide-react'
import AnimatedPage from '../components/layout/AnimatedPage'
import BillReceiptModal from '../components/ui/BillReceiptModal'
import useCartStore from '../store/cartStore'
import useOrdersStore from '../store/ordersStore'
import useDocumentTitle from '../hooks/useDocumentTitle'
import useStoreSettings from '../hooks/useStoreSettings'
import { useT } from '../data/translations'
import {
  getCustomerLoyalty,
  initiateEsewaPayment,
  initiateKhaltiPayment,
  submitOrder,
  verifyEsewaPayment,
  verifyKhaltiPayment,
} from '../lib/api'
import { getFadeUp, getSpringScale } from '../motion/variants'
import toast from 'react-hot-toast'

const USE_MOCK = import.meta.env.VITE_USE_MOCK_API !== 'false'

const Checkout = () => {
  useDocumentTitle('Checkout')
  const t = useT()
  const {
    items,
    getOrderTotals,
    clearCart,
    pickupMode,
    tableNumber,
    deliveryFee,
    eta,
    setConfiguredDeliveryFee,
    appliedPromo,
    redeemFreeCup,
    setFreeCupRedemption,
  } = useCartStore()
  const settings = useStoreSettings()
  const addOrder = useOrdersStore(state => state.addOrder)

  useEffect(() => {
    if (typeof settings.deliveryFee === 'number') {
      setConfiguredDeliveryFee(settings.deliveryFee)
    }
  }, [settings.deliveryFee, setConfiguredDeliveryFee])
  const navigate = useNavigate()
  const shouldReduce = useReducedMotion()
  const fadeUp = getFadeUp(shouldReduce)
  const springScale = getSpringScale(shouldReduce)
  
  const [step, setStep] = useState(1) // 1: Order Review, 2: Guest Details, 3: Confirmation Success
  const [loading, setLoading] = useState(false)
  const [orderId, setOrderId] = useState('')
  const [completedOrder, setCompletedOrder] = useState(null)
  const [showBill, setShowBill] = useState(false)
  const [loyaltyProfile, setLoyaltyProfile] = useState(null)
  const [gatewayModal, setGatewayModal] = useState(null) // { provider: 'esewa' | 'khalti', orderRef, total, pidx?, orderRecord }
  const [verifyingGateway, setVerifyingGateway] = useState(false)

  const { subtotal, discount, loyaltyDiscount, tax, total } = getOrderTotals()

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    address: '',
    paymentMethod: 'cod',
    paymentRef: '',
    notes: ''
  })

  useEffect(() => {
    const cleanPhone = formData.phone.trim()
    if (!/^\d{10}$/.test(cleanPhone)) return
    let active = true
    getCustomerLoyalty(cleanPhone)
      .then((profile) => {
        if (!active) return
        setLoyaltyProfile(profile)
        setFormData((curr) => ({
          ...curr,
          name: curr.name || profile.name || '',
          address: curr.address || profile.savedAddress || '',
        }))
      })
      .catch(() => {})
    return () => { active = false }
  }, [formData.phone])

  // If cart is empty and not on success step, redirect
  useEffect(() => {
    if (items.length === 0 && step !== 3) {
      navigate('/cart')
    }
  }, [items, navigate, step])

  const handleSubmitDetails = (e) => {
    e.preventDefault()
    if (pickupMode === 'delivery' && !formData.address) {
      toast.error("Please enter a delivery address.")
      return
    }
    handlePlaceOrder()
  }

  const handlePlaceOrder = async () => {
    setLoading(true)
    
    // Construct order items string
    const orderItemsString = items.map(item => {
      const optionStr = item.options ? ` (${Object.values(item.options).join(', ')})` : ''
      return `${item.quantity}x ${item.name}${optionStr}`
    }).join('; ')

    const orderPayload = {
      customerName: formData.name,
      phone: formData.phone,
      address: pickupMode === 'delivery' ? formData.address : pickupMode === 'dine-in' && tableNumber ? `Table ${tableNumber}` : 'Store Pickup (Belbari)',
      items: orderItemsString,
      cartItems: items.map(({ id, comboId, quantity, options }) => (
        comboId ? { comboId, quantity } : { id, quantity, options }
      )),
      appliedPromo,
      redeemFreeCup,
      subtotal,
      deliveryFee,
      tax,
      total,
      notes: formData.notes,
      paymentMethod: formData.paymentMethod,
      paymentRef: formData.paymentRef,
      tableNumber: pickupMode === 'dine-in' ? tableNumber : '',
      mode: pickupMode
    }

    try {
      const result = await submitOrder(orderPayload)
      if (result.success) {
        setOrderId(result.orderRef)
        const orderRecord = {
          id: result.orderRef,
          customer: formData.name,
          phone: formData.phone,
          address: orderPayload.address,
          tableNumber: orderPayload.tableNumber,
          mode: pickupMode,
          items: orderItemsString,
          lineItems: items.map(({ name, quantity, price, options }) => ({ name, quantity, price, options })),
          subtotal,
          discount,
          appliedPromo,
          deliveryFee,
          tax,
          total: result.data?.total ?? total,
          notes: formData.notes,
          paymentMethod: formData.paymentMethod,
          paymentRef: formData.paymentRef,
          paymentStatus: formData.paymentMethod === 'qr' && formData.paymentRef.trim() ? 'Paid' : 'Pending',
          status: 'Pending',
          date: new Date().toLocaleString('en-US', { 
            year: 'numeric', month: 'short', day: 'numeric', 
            hour: '2-digit', minute: '2-digit' 
          })
        }
        setCompletedOrder(orderRecord)
        if (USE_MOCK) addOrder(orderRecord)

        if (formData.paymentMethod === 'esewa') {
          const init = await initiateEsewaPayment({ orderRef: result.orderRef, total: orderRecord.total })
          if (init.sandbox || !init.gatewayUrl || USE_MOCK) {
            setGatewayModal({ provider: 'esewa', orderRef: result.orderRef, total: orderRecord.total, orderRecord })
            clearCart()
            return
          }
          // Live eSewa v2 form POST redirect
          const form = document.createElement('form')
          form.method = 'POST'
          form.action = init.gatewayUrl
          Object.entries(init.fields || {}).forEach(([k, v]) => {
            const input = document.createElement('input')
            input.type = 'hidden'
            input.name = k
            input.value = String(v)
            form.appendChild(input)
          })
          document.body.appendChild(form)
          clearCart()
          form.submit()
          return
        }

        if (formData.paymentMethod === 'khalti') {
          const init = await initiateKhaltiPayment({ orderRef: result.orderRef })
          if (init.payment_url && !init.sandbox) {
            clearCart()
            window.location.href = init.payment_url
            return
          }
          setGatewayModal({ provider: 'khalti', orderRef: result.orderRef, total: orderRecord.total, pidx: init.pidx, orderRecord })
          clearCart()
          return
        }

        toast.success('Order placed successfully!', { icon: '🎉' })
        setStep(3)
        clearCart()
      }
    } catch (err) {
      toast.error(err.message || 'Failed to submit order. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleCompleteSandboxPayment = async () => {
    if (!gatewayModal) return
    setVerifyingGateway(true)
    try {
      if (gatewayModal.provider === 'esewa') {
        await verifyEsewaPayment({ orderRef: gatewayModal.orderRef, sandboxApprove: true })
      } else {
        await verifyKhaltiPayment({ orderRef: gatewayModal.orderRef, pidx: gatewayModal.pidx })
      }
      setCompletedOrder((curr) => (curr ? { ...curr, paymentStatus: 'Paid' } : curr))
      setGatewayModal(null)
      setStep(3)
      toast.success(`${gatewayModal.provider === 'esewa' ? 'eSewa' : 'Khalti'} payment verified!`, { icon: '✅' })
    } catch (err) {
      toast.error(err.message || 'Verification failed.')
    } finally {
      setVerifyingGateway(false)
    }
  }

  return (
    <AnimatedPage className="min-h-screen bg-chiya-cream py-12">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <h1 className="text-3xl md:text-4xl font-display font-black text-chiya-ink mb-8">Checkout</h1>

        {/* Step Indicators */}
        {step < 3 && (
          <div className="flex items-center justify-center gap-2 sm:gap-4 mb-8 sm:mb-10" aria-label={`Checkout step ${step} of 2`}>
            <span aria-current={step === 1 ? 'step' : undefined} className={`px-3 sm:px-4 py-2 rounded-full text-xs sm:text-sm font-bold border-2 border-chiya-ink transition ${step === 1 ? 'bg-chiya-orange text-white shadow-pop' : 'bg-white text-chiya-ink'}`}>
              1. Review Cart
            </span>
            <ChevronRight className="text-chiya-ink shrink-0" size={16} />
            <span aria-current={step === 2 ? 'step' : undefined} className={`px-3 sm:px-4 py-2 rounded-full text-xs sm:text-sm font-bold border-2 border-chiya-ink transition ${step === 2 ? 'bg-chiya-orange text-white shadow-pop' : 'bg-white text-chiya-ink'}`}>
              2. Delivery & Pay
            </span>
          </div>
        )}

        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div 
              key="step1"
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              exit="hidden"
              className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start"
            >
              {/* Order review details */}
              <div className="lg:col-span-2 bg-white border-2 border-chiya-ink rounded-card-lg p-4 sm:p-6 shadow-pop">
                <h2 className="text-xl font-display font-black mb-6">Review Items</h2>
                <ul className="divide-y-2 divide-chiya-ink/5 space-y-4">
                  {items.map(item => (
                    <li key={item.cartItemId} className="flex justify-between items-center gap-3 py-2">
                      <div className="flex items-start gap-3 sm:gap-4 min-w-0">
                        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl border-2 border-chiya-ink overflow-hidden shadow-sm shrink-0">
                          <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-display font-bold text-chiya-ink">{item.name}</p>
                          <p className="text-xs font-semibold text-chiya-ink/60 mt-1">Quantity: {item.quantity}</p>
                        </div>
                      </div>
                      <span className="font-display font-black text-sm sm:text-base text-chiya-ink whitespace-nowrap">Rs. {item.price * item.quantity}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Total Card */}
              <div className="lg:col-span-1 bg-white border-2 border-chiya-ink rounded-card-lg p-6 shadow-pop space-y-6">
                <h3 className="text-lg font-display font-black">Fulfillment Summary</h3>
                <div className="space-y-3 font-sans font-bold text-chiya-ink/80 text-sm">
                  <div className="flex justify-between">
                    <span>Fulfillment Mode:</span>
                    <span className="text-chiya-orange capitalize">{pickupMode}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Estimated Time:</span>
                    <span>{eta}</span>
                  </div>
                  <div className="border-t border-dashed border-chiya-ink/20 pt-3 flex justify-between">
                    <span>Subtotal:</span>
                    <span>Rs. {subtotal}</span>
                  </div>
                  
                  {discount > 0 && (
                    <div className="flex justify-between text-green-600 bg-green-50 p-2.5 rounded-xl border border-green-200">
                      <span>Promo Discount ({appliedPromo}):</span>
                      <span>- Rs. {discount}</span>
                    </div>
                  )}

                  <div className="flex justify-between">
                    <span>Delivery Fee:</span>
                    <span>Rs. {deliveryFee}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Tax (10%):</span>
                    <span>Rs. {tax}</span>
                  </div>
                  <div className="border-t-2 border-chiya-ink pt-4 flex justify-between items-center text-chiya-ink">
                    <span className="font-display font-black text-lg">Total:</span>
                    <span className="font-display font-black text-xl text-chiya-orange">Rs. {total}</span>
                  </div>
                </div>

                <button 
                  onClick={() => setStep(2)}
                  className="w-full btn-primary py-3 justify-center text-base"
                >
                  Confirm Items <ChevronRight size={18} />
                </button>
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div 
              key="step2"
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              exit="hidden"
              className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start"
            >
              {/* Form Details */}
              <div className="bg-white border-2 border-chiya-ink rounded-card-lg p-8 shadow-pop">
                <button 
                  type="button" 
                  onClick={() => setStep(1)}
                  className="flex items-center gap-2 text-chiya-orange font-display font-bold mb-6 hover:underline"
                >
                  <ArrowLeft size={16} /> Back to order review
                </button>

                <h2 className="text-xl font-display font-black mb-6">Guest Contact Details</h2>
                
                <form onSubmit={handleSubmitDetails} className="space-y-6">
                  <div>
                    <label className="block text-sm font-bold text-chiya-ink mb-2">Full Name</label>
                    <input 
                      type="text" required
                      value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})}
                      className="w-full px-4 py-3 rounded-xl border-2 border-chiya-ink focus:outline-none focus:ring-4 focus:ring-chiya-orange/20 font-bold"
                      placeholder="Sabin khatri "
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-chiya-ink mb-2">Phone Number</label>
                    <input 
                      type="tel" required
                      pattern="[0-9]{10}"
                      value={formData.phone} onChange={e => {
                        const nextPhone = e.target.value
                        setFormData({...formData, phone: nextPhone})
                        if (!/^\d{10}$/.test(nextPhone.trim())) {
                          setLoyaltyProfile(null)
                          setFreeCupRedemption(false)
                        }
                      }}
                      className="w-full px-4 py-3 rounded-xl border-2 border-chiya-ink focus:outline-none focus:ring-4 focus:ring-chiya-orange/20 font-bold"
                      placeholder="98XXXXXXXX"
                    />
                    {loyaltyProfile && (
                      <div className="mt-2 p-3 rounded-xl bg-chiya-yellow/25 border border-chiya-ink/20 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-chiya-ink inline-flex items-center gap-1.5">
                          <Gift size={14} className="text-chiya-pink" />
                          Chiya Stamps: <strong>{loyaltyProfile.stamps}/{loyaltyProfile.stampsTarget}</strong>
                          {loyaltyProfile.freeCupCredits > 0 && ` • ${loyaltyProfile.freeCupCredits} Free Cup Ready!`}
                        </span>
                        {loyaltyProfile.freeCupCredits > 0 && (
                          <label className="inline-flex items-center gap-1.5 font-display font-black text-chiya-orange cursor-pointer">
                            <input
                              type="checkbox"
                              checked={redeemFreeCup}
                              onChange={(e) => setFreeCupRedemption(e.target.checked, loyaltyProfile.freeCupValue)}
                            />
                            Redeem Free Cup (-Rs. {loyaltyDiscount || loyaltyProfile.freeCupValue})
                          </label>
                        )}
                      </div>
                    )}
                  </div>

                  {pickupMode === 'delivery' && (
                    <div>
                      <label className="block text-sm font-bold text-chiya-ink mb-2">Delivery Address (Belbari Area)</label>
                      <textarea 
                        required rows="3"
                        value={formData.address} onChange={e => setFormData({...formData, address: e.target.value})}
                        className="w-full px-4 py-3 rounded-xl border-2 border-chiya-ink focus:outline-none focus:ring-4 focus:ring-chiya-orange/20 font-bold resize-none"
                        placeholder="Belbari-4, near Highway Chowk..."
                      ></textarea>
                    </div>
                  )}

                  {pickupMode === 'dine-in' && tableNumber && (
                    <div className="bg-chiya-yellow/25 border-2 border-chiya-ink rounded-xl px-4 py-3 text-sm font-display font-bold text-chiya-ink">
                      🍽️ Serving directly to <span className="text-chiya-orange">Table {tableNumber}</span>
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-bold text-chiya-ink mb-2">Payment Method</label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setFormData({...formData, paymentMethod: 'cod'})}
                        className={`py-3 px-2 rounded-xl border-2 border-chiya-ink font-display font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer transition ${formData.paymentMethod === 'cod' ? 'bg-chiya-yellow text-chiya-ink shadow-pop' : 'bg-white'}`}
                      >
                        💵 {t.checkout.payCod}
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormData({...formData, paymentMethod: 'qr'})}
                        className={`py-3 px-2 rounded-xl border-2 border-chiya-ink font-display font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer transition ${formData.paymentMethod === 'qr' ? 'bg-chiya-yellow text-chiya-ink shadow-pop' : 'bg-white'}`}
                      >
                        🤳 {t.checkout.payWithQr}
                      </button>
                      {settings.esewaEnabled !== false && (
                        <button
                          type="button"
                          onClick={() => setFormData({...formData, paymentMethod: 'esewa'})}
                          className={`py-3 px-2 rounded-xl border-2 border-chiya-ink font-display font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer transition ${formData.paymentMethod === 'esewa' ? 'bg-emerald-500 text-white shadow-pop' : 'bg-white text-emerald-700'}`}
                        >
                          <Wallet size={15} /> {t.checkout.payWithEsewa}
                        </button>
                      )}
                      {settings.khaltiEnabled !== false && (
                        <button
                          type="button"
                          onClick={() => setFormData({...formData, paymentMethod: 'khalti'})}
                          className={`py-3 px-2 rounded-xl border-2 border-chiya-ink font-display font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer transition ${formData.paymentMethod === 'khalti' ? 'bg-purple-600 text-white shadow-pop' : 'bg-white text-purple-700'}`}
                        >
                          <ShieldCheck size={15} /> {t.checkout.payWithKhalti}
                        </button>
                      )}
                    </div>

                    {formData.paymentMethod === 'qr' && (
                      <div className="mt-4 p-4 rounded-2xl border-2 border-chiya-ink bg-chiya-cream/65 space-y-3">
                        <div className="flex items-start gap-3">
                          {settings.qrImageUrl ? (
                            <img src={settings.qrImageUrl} alt="Shop QR" className="w-24 h-24 rounded-xl border-2 border-chiya-ink object-contain bg-white p-1 shrink-0" />
                          ) : (
                            <div className="w-20 h-20 rounded-xl border-2 border-chiya-ink bg-white flex flex-col items-center justify-center shrink-0 text-chiya-ink">
                              <QrCode size={36} />
                              <span className="text-[9px] font-bold uppercase mt-0.5">Fonepay</span>
                            </div>
                          )}
                          <div className="text-xs space-y-1">
                            <p className="font-display font-black text-sm text-chiya-ink">{settings.qrMerchantName || 'Chiya Ghar Belbari'}</p>
                            <p className="text-chiya-ink/75">{settings.qrNote}</p>
                            <p className="font-bold text-chiya-orange">Payable: Rs. {total}</p>
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-chiya-ink mb-1">Transaction / Remarks ID (Optional)</label>
                          <input
                            type="text"
                            value={formData.paymentRef}
                            onChange={(e) => setFormData({ ...formData, paymentRef: e.target.value })}
                            className="w-full px-3.5 py-2.5 rounded-xl border-2 border-chiya-ink/40 bg-white focus:border-chiya-orange outline-none text-sm font-bold"
                            placeholder="e.g. eSewa / Fonepay Ref #"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-chiya-ink mb-2">Special Instructions (Optional)</label>
                    <input 
                      type="text"
                      value={formData.notes} onChange={e => setFormData({...formData, notes: e.target.value})}
                      className="w-full px-4 py-3 rounded-xl border-2 border-chiya-ink focus:outline-none font-bold"
                      placeholder="Less sugar, extra spicy, etc."
                    />
                  </div>

                  <button 
                    type="submit" 
                    disabled={loading}
                    className="w-full btn-primary py-4 text-lg justify-center shadow-pop mt-4"
                  >
                    {loading ? "Placing Order..." : `Place Order (Rs. ${total})`}
                  </button>
                </form>
              </div>

              {/* Summary details */}
              <div className="bg-chiya-ink text-white border-2 border-chiya-ink rounded-card-lg p-8 shadow-pop">
                <h2 className="text-xl font-display font-black mb-6 border-b border-white/20 pb-4">Checkout Summary</h2>
                
                <div className="space-y-4 max-h-[40vh] overflow-y-auto mb-6 pr-2">
                  {items.map(item => (
                    <div key={item.cartItemId} className="flex justify-between items-center text-sm font-sans font-semibold">
                      <div className="flex gap-2">
                        <span className="text-chiya-yellow font-bold">{item.quantity}x</span>
                        <span>{item.name}</span>
                      </div>
                      <span>Rs. {item.price * item.quantity}</span>
                    </div>
                  ))}
                </div>

                <div className="border-t border-white/20 pt-6 space-y-3 font-sans font-bold text-chiya-cream/80 text-sm">
                  <div className="flex justify-between">
                    <span>Fulfillment Mode:</span>
                    <span className="text-chiya-yellow capitalize">{pickupMode}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Subtotal:</span>
                    <span>Rs. {subtotal}</span>
                  </div>
                  
                  {discount > 0 && (
                    <div className="flex justify-between text-chiya-yellow">
                      <span>Discount ({appliedPromo}):</span>
                      <span>- Rs. {discount}</span>
                    </div>
                  )}

                  <div className="flex justify-between">
                    <span>Delivery Fee:</span>
                    <span>Rs. {deliveryFee}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Tax (10%):</span>
                    <span>Rs. {tax}</span>
                  </div>
                  <div className="border-t border-white/20 pt-4 flex justify-between items-center text-white">
                    <span className="font-display font-black text-xl">Grand Total:</span>
                    <span className="font-display font-black text-2xl text-chiya-yellow">Rs. {total}</span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div 
              key="step3"
              variants={springScale}
              initial="hidden"
              animate="visible"
              className="bg-white border-2 border-chiya-ink p-10 rounded-card-lg shadow-pop text-center max-w-md w-full mx-auto"
            >
              <motion.div 
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.2, type: 'spring', stiffness: 200, damping: 10 }}
                className="w-24 h-24 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6 border-2 border-green-500 shadow-pop"
              >
                <CheckCircle2 size={48} />
              </motion.div>
              <h2 className="text-3xl font-display font-black text-chiya-ink mb-4">Order Placed!</h2>
              <p className="text-chiya-ink/75 mb-6 font-sans font-medium">
                Thank you for your order, <span className="font-bold text-chiya-ink">{formData.name}</span>. We will prepare your tea items right away!
              </p>

              <div className="bg-chiya-cream p-4 rounded-xl border-2 border-dashed border-chiya-ink mb-6 text-sm">
                <p className="font-bold text-chiya-ink/80 mb-1">Order Reference</p>
                <p className="text-2xl font-display font-black text-chiya-orange">{orderId}</p>
              </div>

              <p className="text-sm text-chiya-ink/70 mb-5">Follow kitchen updates as your order is prepared.</p>
              <button
                type="button"
                onClick={() => setShowBill(true)}
                className="btn-outline w-full py-3 mb-3 justify-center"
              >
                <Receipt size={18} /> View & Print Payment Bill
              </button>
              <button
                onClick={() => navigate(`/track/${encodeURIComponent(orderId)}`)}
                className="btn-primary w-full py-3 mb-3"
              >
                Track This Order
              </button>
              <button 
                onClick={() => navigate('/')}
                className="btn-primary w-full py-3"
              >
                Back to Home
              </button>
            </motion.div>
          )}
        </AnimatePresence>
        
      </div>
      {showBill && completedOrder && (
        <BillReceiptModal order={completedOrder} onClose={() => setShowBill(false)} />
      )}
      {gatewayModal && (
        <div className="fixed inset-0 z-[95] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white border-2 border-chiya-ink rounded-3xl p-6 shadow-2xl space-y-4 text-center">
            <span className={`inline-block px-4 py-1 rounded-full text-xs font-display font-black uppercase text-white ${
              gatewayModal.provider === 'esewa' ? 'bg-emerald-600' : 'bg-purple-600'
            }`}>
              {gatewayModal.provider === 'esewa' ? 'eSewa Sandbox Gateway' : 'Khalti Sandbox Gateway'}
            </span>
            <h3 className="text-xl font-display font-black text-chiya-ink">
              Pay Rs. {gatewayModal.total}
            </h3>
            <p className="text-xs text-chiya-ink/70">
              Order Ref: <span className="font-mono font-bold">{gatewayModal.orderRef}</span>. Complete test verification below to mark this order as Paid.
            </p>
            <div className="flex flex-col gap-2 pt-2">
              <button
                type="button"
                disabled={verifyingGateway}
                onClick={handleCompleteSandboxPayment}
                className="btn-primary py-3 justify-center text-sm"
              >
                {verifyingGateway ? 'Verifying...' : `Confirm ${gatewayModal.provider === 'esewa' ? 'eSewa' : 'Khalti'} Payment`}
              </button>
              <button
                type="button"
                onClick={() => { setGatewayModal(null); setStep(3) }}
                className="btn-outline py-2.5 justify-center text-xs"
              >
                Pay Later / Keep Pending
              </button>
            </div>
          </div>
        </div>
      )}
    </AnimatedPage>
  )
}

export default Checkout
