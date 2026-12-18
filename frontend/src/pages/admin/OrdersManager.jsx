import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, Clock, ShieldAlert, Printer, RefreshCw, Search, Volume2, VolumeX, Banknote, Utensils, MessageCircle, BellRing } from 'lucide-react'
import AnimatedPage from '../../components/layout/AnimatedPage'
import BillReceiptModal from '../../components/ui/BillReceiptModal'
import useOrdersStore from '../../store/ordersStore'
import useAuthStore from '../../store/authStore'
import toast from 'react-hot-toast'
import { getAdminOrders, updateAdminOrder } from '../../lib/api'
import { joinAdminSocketRoom } from '../../lib/socket'
import { requestNotificationPermission, showBrowserNotification } from '../../lib/notifications'

const USE_MOCK = import.meta.env.VITE_USE_MOCK_API !== 'false'

const playNewOrderChime = () => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const now = ctx.currentTime
    ;[523.25, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, now + i * 0.12)
      gain.gain.setValueAtTime(0.12, now + i * 0.12)
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.25)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + i * 0.12)
      osc.stop(now + i * 0.12 + 0.25)
    })
  } catch {
    // Audio playback may be blocked until user interaction
  }
}

const OrdersManager = () => {
  const { orders, updateOrderStatus } = useOrdersStore()
  const logout = useAuthStore(state => state.logout)
  const [filter, setFilter] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [liveOrders, setLiveOrders] = useState([])
  const [loading, setLoading] = useState(!USE_MOCK)
  const [loadError, setLoadError] = useState('')
  const [billModal, setBillModal] = useState(null) // { order, mode: 'bill' | 'kot' }
  const seenOrderIdsRef = useRef(null)
  const soundEnabledRef = useRef(soundEnabled)

  useEffect(() => {
    soundEnabledRef.current = soundEnabled
  }, [soundEnabled])

  const applyFetchedOrders = useCallback((data) => {
    if (seenOrderIdsRef.current !== null) {
      const newPending = data.filter(
        (o) => !seenOrderIdsRef.current.has(o.id) && o.status === 'Pending'
      )
      if (newPending.length > 0) {
        toast.success(`New order received: ${newPending[0].id}!`, { icon: '🔔' })
        if (soundEnabledRef.current) playNewOrderChime()
      }
    }
    seenOrderIdsRef.current = new Set(data.map((o) => o.id))
    setLiveOrders(data)
    setLoadError('')
  }, [])

  const fetchOrders = useCallback(async (silent = false) => {
    if (USE_MOCK) return
    if (!silent) setLoading(true)
    try {
      const data = await getAdminOrders()
      applyFetchedOrders(data)
    } catch (error) {
      const message = error.message || 'Could not load orders from server.'
      setLoadError(message)
      if (message.toLowerCase().includes('session expired')) {
        toast.error(message)
        logout()
        return
      }
      if (!silent) toast.error(message)
    } finally {
      if (!silent) setLoading(false)
    }
  }, [applyFetchedOrders, logout])

  useEffect(() => {
    if (USE_MOCK) return
    let active = true
    const run = () => {
      getAdminOrders()
        .then((data) => {
          if (!active) return
          applyFetchedOrders(data)
        })
        .catch((error) => {
          if (!active) return
          const message = error.message || 'Could not load orders from server.'
          setLoadError(message)
          if (message.toLowerCase().includes('session expired')) {
            toast.error(message)
            logout()
          }
        })
        .finally(() => { if (active) setLoading(false) })
    }
    run()
    const interval = setInterval(run, 30000)

    const socket = joinAdminSocketRoom()
    const handleNewOrder = (order) => {
      if (!active || !order?.id) return
      setLiveOrders((curr) => (curr.some((o) => o.id === order.id) ? curr : [order, ...curr]))
      if (!seenOrderIdsRef.current?.has(order.id)) {
        seenOrderIdsRef.current = new Set([...(seenOrderIdsRef.current || []), order.id])
        toast.success(`Live Order: ${order.id} (${order.customer})`, { icon: '🔔' })
        if (soundEnabledRef.current) playNewOrderChime()
        showBrowserNotification(`New Chiya Ghar Order: ${order.id}`, {
          body: `${order.customer} · Rs. ${order.total} (${order.mode})`,
          tag: order.id,
        })
      }
    }
    const handleUpdatedOrder = (order) => {
      if (!active || !order?.id) return
      setLiveOrders((curr) => curr.map((o) => (o.id === order.id ? order : o)))
    }
    socket?.on('order:new', handleNewOrder)
    socket?.on('order:updated', handleUpdatedOrder)

    return () => {
      active = false
      clearInterval(interval)
      socket?.off('order:new', handleNewOrder)
      socket?.off('order:updated', handleUpdatedOrder)
    }
  }, [applyFetchedOrders, logout])

  const visibleOrders = USE_MOCK ? orders : liveOrders

  const updateStatus = async (id, newStatus) => {
    if (USE_MOCK) updateOrderStatus(id, newStatus)
    else {
      try {
        const updated = await updateAdminOrder(id, newStatus)
        setLiveOrders((current) => current.map((order) => order.id === id ? updated : order))
      } catch {
        toast.error('Could not update this order.')
        return
      }
    }
    toast.success(`Order ${id} marked as ${newStatus}!`, { icon: '⚡' })
  }

  const togglePaymentStatus = async (order) => {
    const nextPayment = order.paymentStatus === 'Paid' ? 'Pending' : 'Paid'
    if (USE_MOCK) {
      toast('Payment status toggle requires the live backend.')
      return
    }
    try {
      const updated = await updateAdminOrder(order.id, { paymentStatus: nextPayment })
      setLiveOrders((current) => current.map((o) => (o.id === order.id ? updated : o)))
      toast.success(`${order.id} marked as ${nextPayment}!`)
    } catch {
      toast.error('Could not update payment status.')
    }
  }

  const filteredOrders = visibleOrders.filter((o) => {
    const matchesStatus =
      filter === 'All'
        ? true
        : filter === 'Active'
          ? o.status === 'Pending' || o.status === 'Preparing'
          : o.status === filter
    if (!matchesStatus) return false
    const q = searchQuery.trim().toLowerCase()
    if (!q) return true
    return (
      String(o.id || '').toLowerCase().includes(q) ||
      String(o.customer || '').toLowerCase().includes(q) ||
      String(o.phone || '').toLowerCase().includes(q) ||
      String(o.items || '').toLowerCase().includes(q)
    )
  })

  return (
    <AnimatedPage className="space-y-6 p-1">
      {/* Header section */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b-2 border-chiya-ink/10 pb-6">
        <div>
          <h1 className="text-3xl font-display font-black text-chiya-ink flex items-center gap-2">
            📋 Order Pipeline
          </h1>
          <p className="text-sm font-sans font-medium text-chiya-ink/65 mt-1">
            Accept, prepare, and complete customer orders inside the Belbari kitchen queue.
          </p>
        </div>

        {/* Filter Badges + Sound + Refresh */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              const res = await requestNotificationPermission()
              if (res === 'granted') toast.success('Desktop/Mobile Push Alerts enabled!')
              else toast('Browser notifications blocked or unsupported.')
            }}
            className="px-3 py-2 rounded-xl text-xs font-display font-black uppercase border-2 border-chiya-ink bg-white hover:bg-chiya-yellow cursor-pointer inline-flex items-center gap-1.5"
            title="Enable background browser push notifications"
          >
            <BellRing size={13} /> Push
          </button>
          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            className={`px-3 py-2 rounded-xl text-xs font-display font-black uppercase border-2 border-chiya-ink cursor-pointer inline-flex items-center gap-1.5 ${
              soundEnabled ? 'bg-chiya-yellow text-chiya-ink' : 'bg-white text-chiya-ink/60'
            }`}
            title="Toggle sound alert for new orders"
          >
            {soundEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
            {soundEnabled ? 'Alert On' : 'Muted'}
          </button>
          {!USE_MOCK && (
            <button
              type="button"
              onClick={() => fetchOrders(false)}
              className="px-3.5 py-2 rounded-xl text-xs font-display font-black uppercase tracking-wider border-2 border-chiya-ink bg-chiya-cream hover:bg-chiya-yellow cursor-pointer inline-flex items-center gap-1.5"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Sync
            </button>
          )}
          {['All', 'Active', 'Pending', 'Preparing', 'Completed', 'Cancelled'].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-xl text-xs font-display font-black uppercase tracking-wider border-2 border-chiya-ink cursor-pointer transition-all ${
                filter === f
                  ? 'bg-chiya-orange text-white shadow-pop translate-y-[-2px]'
                  : 'bg-white text-chiya-ink hover:bg-chiya-cream'
              }`}
            >
              {f} ({
                f === 'All' ? visibleOrders.length :
                f === 'Active' ? visibleOrders.filter(o => o.status === 'Pending' || o.status === 'Preparing').length :
                visibleOrders.filter(o => o.status === f).length
              })
            </button>
          ))}
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-chiya-ink/45" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search Order Ref, Customer Name, Phone, or Item..."
          className="w-full pl-11 pr-4 py-2.5 rounded-2xl border-2 border-chiya-ink bg-white text-sm font-semibold focus:outline-none focus:ring-4 focus:ring-chiya-orange/20"
        />
      </div>

      {loadError && (
        <div role="alert" className="rounded-2xl border-2 border-red-300 bg-red-50 p-4 text-sm font-semibold text-red-700">
          {loadError}
        </div>
      )}

      {/* Orders Grid / Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {filteredOrders.map((order) => {
          const isPending = order.status === 'Pending'
          const isPreparing = order.status === 'Preparing'
          const isCompleted = order.status === 'Completed'
          const isCancelled = order.status === 'Cancelled'
          const isPaid = order.paymentStatus === 'Paid' || order.status === 'Completed'

          return (
            <div
              key={order.id}
              className={`bg-white border-2 border-chiya-ink rounded-[2rem] p-6 shadow-[6px_6px_0px_0px_var(--color-ink)] hover:translate-y-[-2px] transition-all flex flex-col justify-between space-y-5 ${
                isCompleted ? 'bg-green-50/10' : isCancelled ? 'bg-red-50/10' : ''
              }`}
            >
              <div>
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <span className="text-[10px] font-mono font-black text-chiya-orange uppercase tracking-wider">
                      {order.date}
                    </span>
                    <h3 className="text-xl font-display font-black text-chiya-ink mt-0.5">{order.id}</h3>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-display font-black uppercase border border-chiya-ink ${
                      isPaid ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-700'
                    }`}>
                      {isPaid ? 'Paid' : 'Unpaid'}
                    </span>
                    <span className={`px-3 py-1 rounded-full text-[10px] font-display font-black uppercase tracking-wider inline-flex items-center gap-1 border-2 border-chiya-ink ${
                      isCompleted ? 'bg-green-100 text-green-700' :
                      isPreparing ? 'bg-blue-100 text-blue-700' :
                      isCancelled ? 'bg-red-100 text-red-700' :
                      'bg-amber-100 text-amber-700'
                    }`}>
                      {isCompleted && <Check size={12} />}
                      {isPreparing && <Clock size={12} />}
                      {isCancelled && <ShieldAlert size={12} />}
                      {order.status}
                    </span>
                  </div>
                </div>

                {/* Customer Details */}
                <div className="mt-4 flex flex-wrap justify-between gap-2 text-xs">
                  <div>
                    <p className="font-display font-bold text-chiya-ink/50 uppercase tracking-wide">Customer</p>
                    <p className="font-display font-extrabold text-sm text-chiya-ink">
                      {order.customer}{order.phone ? ` • ${order.phone}` : ''}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-display font-bold text-chiya-ink/50 uppercase tracking-wide">Service</p>
                    <p className="font-display font-extrabold text-xs uppercase text-chiya-orange">
                      {order.mode}{order.tableNumber ? ` (${order.tableNumber})` : ''}
                    </p>
                    {order.scheduledFor && order.scheduledFor !== 'ASAP' && (
                      <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-chiya-yellow/60 text-[10px] font-black text-chiya-ink">
                        ⏰ {order.scheduledFor}
                      </span>
                    )}
                  </div>
                </div>
                {order.mode === 'delivery' && order.address && (
                  <p className="text-xs text-chiya-ink/70 mt-1">📍 {order.address}</p>
                )}
                {order.paymentRef && (
                  <p className="text-xs text-emerald-700 font-bold mt-1">QR Ref: {order.paymentRef}</p>
                )}

                {/* Items string lists */}
                <div className="mt-4 bg-chiya-cream/40 border border-chiya-ink/10 rounded-2xl p-4">
                  <p className="text-[10px] font-display font-bold text-chiya-ink/40 uppercase tracking-wide mb-1.5">Items list</p>
                  <ul className="space-y-1.5">
                    {order.items.split('; ').map((item, idx) => (
                      <li key={idx} className="text-xs font-sans font-bold text-chiya-ink/80 flex justify-between">
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                  {order.notes && (
                    <p className="mt-2 pt-2 border-t border-chiya-ink/10 text-xs text-chiya-ink/70">
                      <span className="font-bold">Note:</span> {order.notes}
                    </p>
                  )}
                </div>
              </div>

              {/* Total Amount & Actions */}
              <div className="border-t border-chiya-ink/10 pt-4 flex flex-wrap justify-between items-center gap-3">
                <div>
                  <span className="text-[10px] font-display font-bold text-chiya-ink/40 uppercase tracking-wide">
                    {order.paymentMethod === 'qr' ? 'Fonepay / QR' : order.paymentMethod === 'esewa' ? 'eSewa' : order.paymentMethod === 'khalti' ? 'Khalti' : 'Cash / Counter'}
                  </span>
                  <p className="text-lg font-display font-black text-chiya-orange">Rs. {order.total}</p>
                </div>

                {/* Action buttons */}
                <div className="flex flex-wrap gap-2 justify-end">
                  {order.phone && (
                    <a
                      href={`https://wa.me/977${String(order.phone).replace(/\D/g, '')}?text=${encodeURIComponent(`Namaste ${order.customer || ''}! Your Chiya Ghar Belbari order ${order.id} (Rs. ${order.total}) is currently: ${order.status}.`)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-2 border-2 border-chiya-ink bg-green-50 text-green-700 hover:bg-green-500 hover:text-white rounded-xl text-xs font-display font-black uppercase transition-all shadow-[2px_2px_0px_0px_var(--color-ink)] cursor-pointer inline-flex items-center gap-1"
                      title="Notify customer on WhatsApp"
                    >
                      <MessageCircle size={13} /> WA
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => togglePaymentStatus(order)}
                    className="px-3 py-2 border-2 border-chiya-ink bg-emerald-50 text-emerald-700 hover:bg-emerald-500 hover:text-white rounded-xl text-xs font-display font-black uppercase transition-all shadow-[2px_2px_0px_0px_var(--color-ink)] cursor-pointer inline-flex items-center gap-1"
                    title="Toggle Paid / Unpaid"
                  >
                    <Banknote size={13} /> {order.paymentStatus === 'Paid' ? 'Paid' : 'Mark Paid'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillModal({ order, mode: 'kot' })}
                    className="px-3 py-2 border-2 border-chiya-ink bg-chiya-ink text-white hover:bg-chiya-orange rounded-xl text-xs font-display font-black uppercase transition-all shadow-[2px_2px_0px_0px_var(--color-ink)] cursor-pointer inline-flex items-center gap-1"
                    title="Print 58mm Kitchen Order Ticket (KOT)"
                  >
                    <Utensils size={13} /> KOT
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillModal({ order, mode: 'bill' })}
                    className="px-3 py-2 border-2 border-chiya-ink bg-chiya-cream text-chiya-ink hover:bg-chiya-yellow rounded-xl text-xs font-display font-black uppercase transition-all shadow-[2px_2px_0px_0px_var(--color-ink)] hover:translate-y-[-1px] cursor-pointer inline-flex items-center gap-1.5"
                    title="View & Print Payment Bill"
                  >
                    <Printer size={13} /> Bill
                  </button>
                  {isPending && (
                    <button
                      onClick={() => updateStatus(order.id, 'Preparing')}
                      className="px-4 py-2 border-2 border-chiya-ink bg-blue-50 text-blue-600 hover:bg-blue-500 hover:text-white rounded-xl text-xs font-display font-black uppercase transition-all shadow-[2px_2px_0px_0px_var(--color-ink)] hover:translate-y-[-1px] cursor-pointer"
                    >
                      Accept
                    </button>
                  )}

                  {isPreparing && (
                    <button
                      onClick={() => updateStatus(order.id, 'Completed')}
                      className="px-4 py-2 border-2 border-chiya-ink bg-green-50 text-green-600 hover:bg-green-500 hover:text-white rounded-xl text-xs font-display font-black uppercase transition-all shadow-[2px_2px_0px_0px_var(--color-ink)] hover:translate-y-[-1px] cursor-pointer"
                    >
                      Complete
                    </button>
                  )}

                  {!isCompleted && !isCancelled && (
                    <button
                      onClick={() => updateStatus(order.id, 'Cancelled')}
                      className="px-3 py-2 border-2 border-chiya-ink bg-red-50 text-red-500 hover:bg-red-500 hover:text-white rounded-xl text-xs font-display font-black uppercase transition-all shadow-[2px_2px_0px_0px_var(--color-ink)] hover:translate-y-[-1px] cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            </div>
          )
        })}

        {filteredOrders.length === 0 && (
          <div className="col-span-full bg-white border-2 border-chiya-ink border-dashed rounded-[2.5rem] p-12 text-center text-chiya-ink/50">
            <ShieldAlert className="mx-auto mb-4 text-chiya-ink/30 animate-pulse" size={48} />
            <h3 className="text-lg font-display font-black">No Pipeline Orders found</h3>
            <p className="text-xs font-sans font-medium mt-1">There are no orders that match the selected filter or search query.</p>
          </div>
        )}
      </div>
      {billModal && (
        <BillReceiptModal
          order={billModal.order}
          initialMode={billModal.mode}
          onClose={() => setBillModal(null)}
        />
      )}
    </AnimatedPage>
  )
}

export default OrdersManager
