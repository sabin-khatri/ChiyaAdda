import { useEffect, useState } from 'react'
import { Flame, CheckCircle2, Clock, Maximize2, Minimize2, Printer, RefreshCw } from 'lucide-react'
import AnimatedPage from '../../components/layout/AnimatedPage'
import BillReceiptModal from '../../components/ui/BillReceiptModal'
import useOrdersStore from '../../store/ordersStore'
import { getAdminOrders, updateAdminOrder } from '../../lib/api'
import { joinAdminSocketRoom } from '../../lib/socket'
import toast from 'react-hot-toast'

const USE_MOCK = import.meta.env.VITE_USE_MOCK_API !== 'false'

const getElapsedMins = (createdAt, dateStr) => {
  const ts = createdAt ? new Date(createdAt).getTime() : new Date(dateStr).getTime()
  if (Number.isNaN(ts)) return 0
  return Math.max(0, Math.floor((Date.now() - ts) / 60000))
}

const KitchenDisplay = () => {
  const mockOrders = useOrdersStore((s) => s.orders)
  const updateMockStatus = useOrdersStore((s) => s.updateOrderStatus)
  const [liveOrders, setLiveOrders] = useState([])
  const [loading, setLoading] = useState(!USE_MOCK)
  const [fullscreen, setFullscreen] = useState(false)
  const [kotOrder, setKotOrder] = useState(null)
  const [, setTick] = useState(0)

  useEffect(() => {
    const t = setInterval(() => setTick((v) => v + 1), 30000)
    return () => clearInterval(t)
  }, [])

  const load = () => {
    if (USE_MOCK) return
    setLoading(true)
    getAdminOrders()
      .then(setLiveOrders)
      .catch(() => {})
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    if (USE_MOCK) return
    let active = true
    getAdminOrders()
      .then((res) => { if (active) setLiveOrders(res) })
      .catch(() => {})
      .finally(() => { if (active) setLoading(false) })

    const socket = joinAdminSocketRoom()
    const onNew = (ord) => {
      if (!active || !ord?.id) return
      setLiveOrders((curr) => (curr.some((o) => o.id === ord.id) ? curr : [ord, ...curr]))
      toast.success(`KDS Ticket: ${ord.id}`, { icon: '🔥' })
    }
    const onUpdated = (ord) => {
      if (!active || !ord?.id) return
      setLiveOrders((curr) => curr.map((o) => (o.id === ord.id ? ord : o)))
    }
    socket?.on('order:new', onNew)
    socket?.on('order:updated', onUpdated)
    return () => {
      active = false
      socket?.off('order:new', onNew)
      socket?.off('order:updated', onUpdated)
    }
  }, [])

  const orders = USE_MOCK ? mockOrders : liveOrders
  const columns = [
    { key: 'Pending', title: 'New Tickets', badge: 'bg-amber-100 text-amber-800 border-amber-400', next: 'Preparing', nextLabel: 'Start Brewing' },
    { key: 'Preparing', title: 'On The Stove', badge: 'bg-blue-100 text-blue-800 border-blue-400', next: 'Completed', nextLabel: 'Mark Ready' },
    { key: 'Completed', title: 'Recently Ready', badge: 'bg-green-100 text-green-800 border-green-400', next: null, nextLabel: '' },
  ]

  const advanceOrder = async (order, nextStatus) => {
    if (USE_MOCK) {
      updateMockStatus(order.id, nextStatus)
      toast.success(`${order.id} → ${nextStatus}`)
      return
    }
    try {
      const updated = await updateAdminOrder(order.id, nextStatus)
      setLiveOrders((curr) => curr.map((o) => (o.id === order.id ? updated : o)))
      toast.success(`${order.id} → ${nextStatus}`)
    } catch {
      toast.error('Could not update ticket.')
    }
  }

  return (
    <AnimatedPage className={fullscreen ? 'fixed inset-0 z-50 bg-chiya-ink text-white p-6 overflow-y-auto' : 'space-y-6 p-1'}>
      <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-chiya-ink/15 pb-4">
        <div>
          <h1 className={`text-2xl sm:text-3xl font-display font-black flex items-center gap-2 ${fullscreen ? 'text-white' : 'text-chiya-ink'}`}>
            <Flame className="text-chiya-orange" /> Kitchen Display System (KDS)
          </h1>
          <p className={`text-xs mt-1 ${fullscreen ? 'text-white/70' : 'text-chiya-ink/65'}`}>
            Live preparation board with ticket timers — zero financial clutter for counter & kitchen staff.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!USE_MOCK && (
            <button type="button" onClick={load} className="btn-outline py-2 px-3.5 text-xs">
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Sync
            </button>
          )}
          <button
            type="button"
            onClick={() => setFullscreen((v) => !v)}
            className="btn-primary py-2 px-4 text-xs"
          >
            {fullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            {fullscreen ? 'Exit Fullscreen' : 'Fullscreen KDS'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {columns.map((col) => {
          const list = orders
            .filter((o) => o.status === col.key)
            .slice(0, col.key === 'Completed' ? 6 : 20)
          return (
            <div key={col.key} className={`rounded-3xl border-2 border-chiya-ink p-4 space-y-4 ${fullscreen ? 'bg-white/5 border-white/20' : 'bg-white shadow-pop'}`}>
              <div className="flex items-center justify-between">
                <h2 className={`font-display font-black text-base ${fullscreen ? 'text-white' : 'text-chiya-ink'}`}>
                  {col.title}
                </h2>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-black border ${col.badge}`}>
                  {list.length}
                </span>
              </div>

              <div className="space-y-3">
                {list.map((order) => {
                  const mins = getElapsedMins(order.createdAt, order.date)
                  const isLate = col.key !== 'Completed' && mins >= 12
                  return (
                    <div
                      key={order.id}
                      className={`rounded-2xl border-2 p-4 space-y-3 ${
                        isLate ? 'border-red-500 bg-red-50 text-chiya-ink' : 'border-chiya-ink bg-chiya-cream/60 text-chiya-ink'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="font-mono font-black text-sm text-chiya-orange">{order.id}</span>
                          <p className="text-[11px] font-bold uppercase text-chiya-ink/70">
                            {order.mode}{order.tableNumber ? ` · Table ${order.tableNumber}` : ''} · {order.scheduledFor || 'ASAP'}
                          </p>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black inline-flex items-center gap-1 ${
                          isLate ? 'bg-red-600 text-white animate-pulse' : 'bg-white border border-chiya-ink/20 text-chiya-ink'
                        }`}>
                          <Clock size={10} /> {mins}m
                        </span>
                      </div>

                      <ul className="space-y-1 text-xs font-bold border-y border-chiya-ink/10 py-2">
                        {String(order.items || '').split('; ').map((line, i) => (
                          <li key={i}>{line}</li>
                        ))}
                      </ul>

                      {order.notes && (
                        <p className="text-xs font-bold bg-chiya-yellow/40 px-2.5 py-1.5 rounded-xl">
                          Note: {order.notes}
                        </p>
                      )}

                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setKotOrder(order)}
                          className="px-3 py-1.5 rounded-xl border border-chiya-ink bg-white hover:bg-chiya-yellow text-xs font-display font-black inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Printer size={12} /> KOT
                        </button>
                        {col.next && (
                          <button
                            type="button"
                            onClick={() => advanceOrder(order, col.next)}
                            className="flex-1 px-3 py-1.5 rounded-xl border-2 border-chiya-ink bg-chiya-orange hover:bg-chiya-pink text-white text-xs font-display font-black inline-flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 size={13} /> {col.nextLabel}
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
                {list.length === 0 && (
                  <p className={`text-xs text-center py-8 ${fullscreen ? 'text-white/45' : 'text-chiya-ink/45'}`}>
                    No tickets here.
                  </p>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {kotOrder && (
        <BillReceiptModal order={kotOrder} initialMode="kot" onClose={() => setKotOrder(null)} />
      )}
    </AnimatedPage>
  )
}

export default KitchenDisplay
