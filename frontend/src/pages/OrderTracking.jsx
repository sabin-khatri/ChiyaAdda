import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { Check, Clock3, Coffee, Copy, PackageCheck, Printer, Radio, RotateCcw, Search, Share2, Store, Truck, UtensilsCrossed, XCircle } from 'lucide-react'
import AnimatedPage from '../components/layout/AnimatedPage'
import BillReceiptModal from '../components/ui/BillReceiptModal'
import { WaterGlassCard, WaterGlassTumbler } from '../components/ui/WaterGlassEffects'
import useDocumentTitle from '../hooks/useDocumentTitle'
import useOrdersStore from '../store/ordersStore'
import useCartStore from '../store/cartStore'
import { menuItems as staticMenu } from '../data/mockMenu'
import { getMenu, getOrder, lookupOrders, verifyEsewaPayment, verifyKhaltiPayment } from '../lib/api'
import { joinOrderSocketRoom } from '../lib/socket'
import { requestNotificationPermission, showBrowserNotification } from '../lib/notifications'
import toast from 'react-hot-toast'

const USE_MOCK = import.meta.env.VITE_USE_MOCK_API !== 'false'

const stages = [
  { status: 'Pending', title: 'Order received', detail: 'The Belbari kitchen has received your order.', icon: Check },
  { status: 'Preparing', title: 'Being prepared', detail: 'Your chiya and snacks are being prepared.', icon: Coffee },
  { status: 'Completed', title: 'Ready', detail: 'Your order is complete.', icon: PackageCheck },
]

const OrderTracking = () => {
  const { orderId = '' } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const decodedOrderId = decodeURIComponent(orderId)
  const localOrders = useOrdersStore(state => state.orders)
  const addItemToCart = useCartStore(state => state.addItem)
  const localOrder = localOrders.find(item => item.id === decodedOrderId)
  const [remoteOrder, setRemoteOrder] = useState(null)
  const [showBill, setShowBill] = useState(false)
  const [lookupInput, setLookupInput] = useState('')
  const [lookupResults, setLookupResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [lookupError, setLookupError] = useState('')
  const order = USE_MOCK ? localOrder : remoteOrder
  const reduceMotion = useReducedMotion()
  useDocumentTitle('Track Order')

  const copyOrderReference = async () => {
    try {
      await navigator.clipboard.writeText(order.id)
      toast.success('Order reference copied!')
    } catch {
      toast.error('Could not copy order reference.')
    }
  }

  const shareTracking = async () => {
    const url = `${window.location.origin}/track/${encodeURIComponent(order.id)}`
    const shareData = {
      title: 'Chiya Ghar order tracking',
      text: `Track order ${order.id} at Chiya Ghar.`,
      url,
    }
    try {
      if (navigator.share && (!navigator.canShare || navigator.canShare(shareData))) {
        await navigator.share(shareData)
      } else {
        await navigator.clipboard.writeText(url)
        toast.success('Tracking link copied!')
      }
    } catch (error) {
      if (error?.name !== 'AbortError') toast.error('Could not share tracking link.')
    }
  }

  useEffect(() => {
    const gateway = searchParams.get('gateway')
    const data = searchParams.get('data')
    const pidx = searchParams.get('pidx')
    if (!decodedOrderId || !gateway || USE_MOCK) return

    const runVerify = async () => {
      try {
        if (gateway === 'esewa' && data) {
          const res = await verifyEsewaPayment({ orderRef: decodedOrderId, data })
          if (res?.order) setRemoteOrder(res.order)
          toast.success('eSewa payment verified!')
        } else if (gateway === 'khalti' && pidx) {
          const res = await verifyKhaltiPayment({ orderRef: decodedOrderId, pidx })
          if (res?.order) setRemoteOrder(res.order)
          toast.success('Khalti payment verified!')
        }
      } catch (err) {
        toast.error(err.message || 'Payment verification failed.')
      } finally {
        setSearchParams({}, { replace: true })
      }
    }
    runVerify()
  }, [decodedOrderId, searchParams, setSearchParams])

  useEffect(() => {
    if (USE_MOCK || !decodedOrderId) return
    let active = true
    const load = () => {
      getOrder(decodedOrderId)
        .then((data) => { if (active) setRemoteOrder(data) })
        .catch(() => { if (active) setRemoteOrder(null) })
    }
    load()
    const interval = setInterval(load, 25000)

    const socket = joinOrderSocketRoom(decodedOrderId)
    const handleOrderUpdated = (updated) => {
      if (active && updated?.orderRef === decodedOrderId) {
        setRemoteOrder(updated)
        toast.success(`Order ${decodedOrderId} is now ${updated.status}!`, { icon: '⚡' })
        showBrowserNotification(`Chiya Ghar Update: ${decodedOrderId}`, {
          body: `Your order status is now: ${updated.status}`,
          tag: decodedOrderId,
        })
      }
    }
    socket?.on('order:updated', handleOrderUpdated)

    return () => {
      active = false
      clearInterval(interval)
      socket?.off('order:updated', handleOrderUpdated)
    }
  }, [decodedOrderId])

  const handleReorder = async (targetOrder) => {
    if (!targetOrder) return
    let catalog = staticMenu
    try {
      const liveMenu = await getMenu()
      if (Array.isArray(liveMenu) && liveMenu.length) catalog = liveMenu
    } catch {
      // Fallback to staticMenu
    }
    const byId = new Map(catalog.map((m) => [Number(m.id), m]))
    const byName = new Map(catalog.map((m) => [m.name.toLowerCase(), m]))
    let addedCount = 0

    if (Array.isArray(targetOrder.lineItems) && targetOrder.lineItems.length) {
      targetOrder.lineItems.forEach((li) => {
        const product = byId.get(Number(li.id)) || byName.get(String(li.name || '').toLowerCase())
        if (product) {
          addItemToCart({ ...product, options: li.options || undefined }, Number(li.quantity || 1))
          addedCount += 1
        }
      })
    } else {
      String(targetOrder.items || '')
        .split(/[;,]/)
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((segment) => {
          const m = segment.match(/^(\d+)\s*x\s*(.+)$/i)
          const qty = m ? Number(m[1]) : 1
          const raw = m ? m[2].trim() : segment
          const name = raw.replace(/\s*\([^)]*\)\s*$/, '').trim()
          const product = byName.get(name.toLowerCase())
          if (product) {
            addItemToCart(product, qty)
            addedCount += 1
          }
        })
    }

    if (addedCount > 0) {
      toast.success('Previous order added to your cart!', { icon: '🍵' })
      navigate('/cart')
    } else {
      toast.error('Items from that order are no longer on the menu.')
    }
  }

  const handleLookup = async (e) => {
    e.preventDefault()
    const query = lookupInput.trim()
    if (!query) return
    setLookupError('')

    if (USE_MOCK) {
      const matches = localOrders.filter((o) =>
        o.id.toLowerCase() === query.toLowerCase() || (o.phone && o.phone === query)
      )
      setLookupResults(matches)
      if (!matches.length) setLookupError('No matching order found in demo data.')
      if (matches.length === 1) navigate(`/track/${encodeURIComponent(matches[0].id)}`)
      return
    }

    setSearching(true)
    try {
      const matches = await lookupOrders(query)
      setLookupResults(matches)
      if (!matches.length) {
        setLookupError('No order found for that Order Reference or Phone Number.')
      } else if (matches.length === 1) {
        navigate(`/track/${encodeURIComponent(matches[0].id)}`)
      }
    } catch (error) {
      setLookupError(error.message || 'Could not search orders right now.')
    } finally {
      setSearching(false)
    }
  }

  if (!decodedOrderId || !order) {
    return (
      <AnimatedPage className="min-h-[65vh] bg-chiya-cream py-12">
        <div className="max-w-xl mx-auto px-4 space-y-6">
          <div className="text-center">
            <span className="text-xs font-display font-black uppercase tracking-widest text-chiya-orange">Live Order Lookup</span>
            <h1 className="text-3xl md:text-4xl font-display font-black text-chiya-ink mt-2">Track Your Chiya</h1>
            <p className="text-sm text-chiya-ink/70 mt-2">
              Enter your Order Reference (e.g. <span className="font-mono font-bold">ORD-...</span>) or 10-digit phone number.
            </p>
          </div>

          <WaterGlassCard className="p-6 sm:p-8 shadow-pop">
            <form onSubmit={handleLookup} className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
                placeholder="ORD-123456 or 98XXXXXXXX"
                className="flex-1 px-4 py-3 rounded-xl border-2 border-chiya-ink bg-white font-bold text-sm focus:outline-none focus:ring-4 focus:ring-chiya-orange/20"
                required
              />
              <button type="submit" disabled={searching} className="btn-primary py-3 px-6 text-sm justify-center">
                <Search size={16} /> {searching ? 'Checking...' : 'Track'}
              </button>
            </form>

            {decodedOrderId && !order && !lookupError && (
              <p className="mt-4 text-sm text-red-600 font-semibold">
                Order <span className="font-mono">{decodedOrderId}</span> was not found.
              </p>
            )}
            {lookupError && (
              <p className="mt-4 text-sm text-red-600 font-semibold">{lookupError}</p>
            )}

            {lookupResults.length > 1 && (
              <div className="mt-6 space-y-2.5">
                <p className="text-xs font-display font-black uppercase text-chiya-ink/60">Recent Orders Found</p>
                {lookupResults.map((item) => (
                  <Link
                    key={item.id}
                    to={`/track/${encodeURIComponent(item.id)}`}
                    className="flex items-center justify-between p-3.5 rounded-2xl border-2 border-chiya-ink/15 bg-chiya-cream/60 hover:border-chiya-orange transition"
                  >
                    <div>
                      <p className="font-mono font-black text-sm text-chiya-orange">{item.id}</p>
                      <p className="text-xs text-chiya-ink/70 truncate max-w-[230px]">{item.items}</p>
                      {(item.date || item.createdAt) && (
                        <p className="text-[11px] text-chiya-ink/55 mt-1">
                          {item.date || new Date(item.createdAt).toLocaleString()}
                        </p>
                      )}
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-display font-black uppercase bg-chiya-yellow/50 border border-chiya-ink">
                      {item.status}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </WaterGlassCard>

          <div className="text-center">
            <Link to="/menu" className="btn-outline inline-flex text-sm py-2.5 px-6">Browse Menu</Link>
          </div>
        </div>
      </AnimatedPage>
    )
  }

  const cancelled = order.status === 'Cancelled'
  const currentStage = stages.findIndex(stage => stage.status === order.status)
  const statusCopy = cancelled
    ? { title: 'Order cancelled', detail: 'Please contact Chiya Ghar Belbari if you need help with this order.', icon: XCircle }
    : stages[Math.max(currentStage, 0)]
  const orderModeLabel = order.mode === 'delivery' ? 'delivery' : order.mode === 'dine-in' ? 'table service' : 'pickup'
  const trackingHeadline = cancelled
    ? 'This order was cancelled'
    : order.status === 'Completed'
      ? (order.mode === 'delivery' ? 'Your delivery is complete' : 'Your order is ready')
      : order.status === 'Preparing'
        ? 'Your order is being prepared'
        : 'We received your order'
  const tumblerFill = cancelled ? 15 : order.status === 'Completed' ? 92 : order.status === 'Preparing' ? 66 : 34
  const tumblerColor = cancelled ? '#EF4444' : order.status === 'Completed' ? '#05C7A6' : '#FF5A1F'

  return (
    <AnimatedPage className="min-h-[65vh] bg-chiya-cream py-12">
      <div className="max-w-2xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-8">
          <span className="text-xs font-display font-black uppercase tracking-widest text-chiya-orange">Order tracking</span>
          <h1 className="text-3xl md:text-4xl font-display font-black text-chiya-ink mt-2">{trackingHeadline}</h1>
          <p className="text-sm text-chiya-ink/65 mt-2">
            {cancelled ? 'Please contact Chiya Ghar Belbari if you need help.' : order.status === 'Completed' ? `Thanks for choosing us for ${orderModeLabel}.` : `We’ll keep you updated about your ${orderModeLabel} order.`}
          </p>
        </div>

        <WaterGlassCard className="p-6 sm:p-8 shadow-pop">
          <div className="flex flex-wrap justify-between items-start gap-4 border-b border-chiya-ink/10 pb-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-chiya-ink/50">Order reference</p>
              <div className="mt-1 flex items-center gap-2">
                <p className="text-xl font-display font-black text-chiya-orange">{order.id}</p>
                <button
                  type="button"
                  onClick={copyOrderReference}
                  aria-label="Copy order reference"
                  title="Copy order reference"
                  className="p-1.5 rounded-lg text-chiya-ink/60 hover:text-chiya-orange hover:bg-chiya-cream transition cursor-pointer"
                >
                  <Copy size={15} />
                </button>
                <button
                  type="button"
                  onClick={shareTracking}
                  aria-label="Share order tracking link"
                  title="Share tracking link"
                  className="p-1.5 rounded-lg text-chiya-ink/60 hover:text-chiya-orange hover:bg-chiya-cream transition cursor-pointer"
                >
                  <Share2 size={15} />
                </button>
              </div>
              <p className="text-sm text-chiya-ink/65 mt-1">{order.customer}</p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => handleReorder(order)}
                className="px-3 py-1.5 rounded-full text-xs font-display font-black uppercase border-2 border-chiya-ink bg-chiya-orange text-white hover:brightness-105 transition inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw size={13} /> Order Again
              </button>
              <button
                type="button"
                onClick={() => setShowBill(true)}
                className="px-3 py-1.5 rounded-full text-xs font-display font-black uppercase border-2 border-chiya-ink bg-chiya-cream hover:bg-chiya-yellow text-chiya-ink transition inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer size={13} /> Print Bill
              </button>
              <span className={`px-3 py-1 rounded-full text-xs font-display font-black uppercase border-2 border-chiya-ink ${cancelled ? 'bg-red-100 text-red-700' : 'bg-chiya-yellow/40 text-chiya-ink'}`}>
                {order.status}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 items-center py-4">
            <div className="sm:col-span-2">
              {cancelled ? (
                <div className="flex gap-4 items-start py-4">
                  <XCircle className="text-red-500 shrink-0" size={28} />
                  <div><h2 className="font-display font-black text-lg">{statusCopy.title}</h2><p className="text-sm text-chiya-ink/65 mt-1">{statusCopy.detail}</p></div>
                </div>
              ) : (
                <ol className="py-2 space-y-5">
                  {stages.map((stage, index) => {
                    const StageIcon = stage.icon
                    const complete = index <= currentStage
                    const active = index === currentStage
                    return (
                      <motion.li
                        key={stage.status}
                        initial={reduceMotion ? false : { opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.35, delay: reduceMotion ? 0 : index * 0.08 }}
                        className="flex gap-4 items-start"
                      >
                        <span className={`w-10 h-10 rounded-full border-2 border-chiya-ink flex items-center justify-center shrink-0 ${complete ? 'bg-chiya-orange text-white' : 'bg-chiya-cream text-chiya-ink/40'}`}>
                          <StageIcon size={18} />
                        </span>
                        <div className="pt-1">
                          <h2 className={`font-display font-black ${active ? 'text-chiya-orange' : 'text-chiya-ink'}`}>{stage.title}</h2>
                          <p className="text-sm text-chiya-ink/60 mt-0.5">{stage.detail}</p>
                        </div>
                      </motion.li>
                    )
                  })}
                </ol>
              )}
            </div>
            <div className="flex justify-center">
              <WaterGlassTumbler
                size="sm"
                fillPercent={tumblerFill}
                liquidColor={tumblerColor}
                label={order.status}
                sublabel="Tap glass to ripple"
              />
            </div>
          </div>

          <div className="bg-chiya-cream/70 rounded-2xl p-4 space-y-2 text-sm">
            <div className="flex items-center gap-2 text-chiya-ink/75"><Clock3 size={16} /><span>Placed {order.date}</span></div>
            {order.updatedAt && (
              <div className="flex items-center gap-2 text-chiya-ink/75">
                <Clock3 size={16} />
                <span>Last updated {new Date(order.updatedAt).toLocaleString()}</span>
              </div>
            )}
            <div className="flex items-center gap-2 text-chiya-ink/75">
              {order.mode === 'delivery' ? <Truck size={16} /> : order.mode === 'dine-in' ? <UtensilsCrossed size={16} /> : <Store size={16} />}
              <span>
                {order.mode === 'delivery' ? 'Delivery' : order.mode === 'dine-in' ? `Dine-In${order.tableNumber ? ` (Table ${order.tableNumber})` : ''}` : 'Pickup'}
              </span>
            </div>
            <p className="pt-2 border-t border-chiya-ink/10 font-semibold text-chiya-ink">{order.items}</p>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <p className="font-display font-black text-chiya-orange">Total: Rs. {order.total}</p>
              <button
                type="button"
                onClick={() => setShowBill(true)}
                className="text-xs font-display font-black text-chiya-ink underline hover:text-chiya-orange cursor-pointer"
              >
                View Payment Receipt
              </button>
            </div>
          </div>
        </WaterGlassCard>
        <div className="flex flex-wrap justify-between items-center gap-2 mt-4 text-xs text-chiya-ink/55">
          <span className={`inline-flex items-center gap-1.5 font-bold ${USE_MOCK ? 'text-chiya-ink/55' : 'text-emerald-700'}`}>
            <Radio size={13} className={USE_MOCK ? '' : 'animate-pulse'} />
            {USE_MOCK ? 'Demo order status' : 'Real-time kitchen updates active'}
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={async () => {
                const res = await requestNotificationPermission()
                if (res === 'granted') toast.success('We will notify you when your chiya is ready!')
                else toast('Enable notifications in browser settings for background alerts.')
              }}
              className="font-bold text-chiya-ink underline hover:text-chiya-orange cursor-pointer"
            >
              Notify me when ready
            </button>
            <Link to="/track" className="font-bold text-chiya-orange hover:underline">Track another order</Link>
          </div>
        </div>
      </div>
      {showBill && (
        <BillReceiptModal order={order} onClose={() => setShowBill(false)} />
      )}
    </AnimatedPage>
  )
}

export default OrderTracking
