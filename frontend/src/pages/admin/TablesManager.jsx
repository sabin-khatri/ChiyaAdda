import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Clock, Printer, RefreshCw, Users, UtensilsCrossed } from 'lucide-react'
import AnimatedPage from '../../components/layout/AnimatedPage'
import BillReceiptModal from '../../components/ui/BillReceiptModal'
import { getAdminTables, settleAdminTable } from '../../lib/api'
import useAuthStore from '../../store/authStore'
import toast from 'react-hot-toast'

const USE_MOCK = import.meta.env.VITE_USE_MOCK_API !== 'false'

const demoTables = [
  { id: 'T1', name: 'Couple Corner', capacity: 2, zone: 'Window', session: null, bookings: [], activeOrders: [], occupied: false },
  { id: 'T2', name: 'Lounge Sofa', capacity: 4, zone: 'Bookshelf', session: null, bookings: [], activeOrders: [], occupied: false },
  { id: 'T3', name: 'Family Dining', capacity: 6, zone: 'Central Hall', session: null, bookings: [], activeOrders: [], occupied: false },
  { id: 'T4', name: 'Bar Counter', capacity: 2, zone: 'Brew Bar', session: null, bookings: [], activeOrders: [], occupied: false },
  { id: 'T5', name: 'Garden Patio', capacity: 4, zone: 'Outdoor', session: null, bookings: [], activeOrders: [], occupied: false },
  { id: 'T6', name: 'Private Cabin', capacity: 6, zone: 'Alcove', session: null, bookings: [], activeOrders: [], occupied: false },
]

const TablesManager = () => {
  const logout = useAuthStore((s) => s.logout)
  const [tables, setTables] = useState(USE_MOCK ? demoTables : [])
  const [loading, setLoading] = useState(!USE_MOCK)
  const [settlingId, setSettlingId] = useState('')
  const [billOrder, setBillOrder] = useState(null)

  const loadTables = useCallback(async (silent = false) => {
    if (USE_MOCK) return
    if (!silent) setLoading(true)
    try {
      setTables(await getAdminTables())
    } catch (error) {
      const msg = error.message || 'Could not load tables.'
      if (!silent) toast.error(msg)
      if (msg.toLowerCase().includes('session expired')) logout()
    } finally {
      if (!silent) setLoading(false)
    }
  }, [logout])

  useEffect(() => {
    if (USE_MOCK) return
    let active = true
    const run = () => {
      getAdminTables()
        .then((data) => { if (active) setTables(data) })
        .catch(() => {})
        .finally(() => { if (active) setLoading(false) })
    }
    run()
    const interval = setInterval(run, 15000)
    return () => {
      active = false
      clearInterval(interval)
    }
  }, [])

  const handleSettle = async (table, createOrder) => {
    if (USE_MOCK) {
      toast('Table settlement requires live backend mode.')
      return
    }
    setSettlingId(table.id)
    try {
      const res = await settleAdminTable(table.id, { createOrder, paymentMethod: 'cod' })
      toast.success(`Table ${table.id} settled & freed!`)
      if (res.settledOrder) {
        setBillOrder(res.settledOrder)
      }
      await loadTables(true)
    } catch (err) {
      toast.error(err.message || 'Could not settle table.')
    } finally {
      setSettlingId('')
    }
  }

  return (
    <AnimatedPage className="space-y-6 p-1">
      <div className="flex flex-wrap justify-between items-center gap-4 border-b-2 border-chiya-ink/10 pb-6">
        <div>
          <h1 className="text-3xl font-display font-black text-chiya-ink">🪑 Belbari Floor Plan</h1>
          <p className="text-sm font-sans font-medium text-chiya-ink/65 mt-1">
            Live table occupancy, open group tabs, today&apos;s reservations, and 1-click table settlement.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!USE_MOCK && (
            <button
              type="button"
              onClick={() => loadTables(false)}
              className="btn-outline py-2.5 px-4 text-xs"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
            </button>
          )}
          <Link to="/admin/pos" className="btn-primary py-2.5 px-4 text-xs">
            Open Counter POS
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {tables.map((table) => {
          const hasSessionItems = Boolean(table.session?.items?.length)
          const hasActiveOrder = Boolean(table.activeOrders?.length)
          const hasBookings = Boolean(table.bookings?.length)
          const isOccupied = table.occupied || hasSessionItems || hasActiveOrder

          return (
            <div
              key={table.id}
              className={`rounded-[2rem] border-2 border-chiya-ink p-6 shadow-[6px_6px_0px_0px_var(--color-ink)] flex flex-col justify-between gap-4 transition ${
                isOccupied ? 'bg-amber-50/70' : 'bg-white'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-mono font-black text-chiya-orange">{table.id} · {table.zone}</span>
                    <h3 className="text-xl font-display font-black text-chiya-ink mt-0.5">{table.name}</h3>
                    <p className="text-xs font-bold text-chiya-ink/55 flex items-center gap-1 mt-0.5">
                      <Users size={12} /> {table.capacity} seats
                    </p>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-[10px] font-display font-black uppercase border-2 border-chiya-ink ${
                    isOccupied
                      ? 'bg-chiya-orange text-white'
                      : hasBookings
                        ? 'bg-chiya-yellow text-chiya-ink'
                        : 'bg-emerald-100 text-emerald-700'
                  }`}>
                    {isOccupied ? 'Occupied' : hasBookings ? 'Reserved Today' : 'Available'}
                  </span>
                </div>

                {/* Open Group Tab Items */}
                {hasSessionItems && (
                  <div className="mt-4 bg-white rounded-2xl border border-chiya-ink/15 p-3.5 space-y-1.5">
                    <div className="flex justify-between text-[11px] font-display font-black uppercase text-chiya-ink/60">
                      <span>Open Group Tab ({table.session.sessionCode})</span>
                      <span className="text-chiya-orange">Rs. {table.session.subtotal}</span>
                    </div>
                    <ul className="space-y-1 text-xs font-semibold text-chiya-ink/85 max-h-28 overflow-y-auto">
                      {table.session.items.map((it) => (
                        <li key={it.itemKey} className="flex justify-between">
                          <span>{it.quantity}x {it.name} ({it.addedBy})</span>
                          <span>Rs. {it.price * it.quantity}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Active Dine-In Kitchen Orders */}
                {hasActiveOrder && (
                  <div className="mt-3 bg-white rounded-2xl border border-chiya-ink/15 p-3.5 space-y-2">
                    <p className="text-[11px] font-display font-black uppercase text-chiya-ink/60 flex items-center gap-1">
                      <UtensilsCrossed size={12} /> Active Kitchen Orders
                    </p>
                    {table.activeOrders.map((ord) => (
                      <div key={ord.id} className="flex items-center justify-between text-xs font-bold border-t border-chiya-ink/10 pt-1.5">
                        <div>
                          <span className="font-mono text-chiya-orange">{ord.id}</span>
                          <span className="ml-2 text-chiya-ink/70">{ord.status}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setBillOrder(ord)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border border-chiya-ink bg-chiya-cream hover:bg-chiya-yellow text-[10px] cursor-pointer"
                        >
                          <Printer size={11} /> Bill
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Today's Reservations */}
                {hasBookings && (
                  <div className="mt-3 bg-chiya-yellow/25 rounded-2xl border border-chiya-ink/15 p-3 space-y-1">
                    <p className="text-[10px] font-display font-black uppercase text-chiya-ink/65 flex items-center gap-1">
                      <Clock size={11} /> Today&apos;s Bookings
                    </p>
                    {table.bookings.map((b) => (
                      <p key={b.bookingRef} className="text-xs font-bold text-chiya-ink">
                        {b.timeSlot} — {b.name} ({b.guests} guests)
                      </p>
                    ))}
                  </div>
                )}

                {!isOccupied && !hasBookings && (
                  <p className="mt-4 text-xs text-chiya-ink/50 font-semibold">
                    Table is free and ready for walk-in guests or Table QR orders.
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-chiya-ink/10 flex flex-wrap gap-2 justify-end">
                {hasSessionItems ? (
                  <button
                    type="button"
                    disabled={settlingId === table.id}
                    onClick={() => handleSettle(table, true)}
                    className="btn-primary py-2 px-4 text-xs"
                  >
                    <CheckCircle2 size={14} /> {settlingId === table.id ? 'Settling...' : 'Bill & Free Table'}
                  </button>
                ) : isOccupied ? (
                  <button
                    type="button"
                    disabled={settlingId === table.id}
                    onClick={() => handleSettle(table, false)}
                    className="btn-outline py-2 px-4 text-xs"
                  >
                    <CheckCircle2 size={14} /> {settlingId === table.id ? 'Clearing...' : 'Mark Table Free'}
                  </button>
                ) : (
                  <Link
                    to={`/menu?table=${table.id}`}
                    className="btn-outline py-2 px-4 text-xs"
                  >
                    Order for {table.id}
                  </Link>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {billOrder && (
        <BillReceiptModal order={billOrder} onClose={() => setBillOrder(null)} />
      )}
    </AnimatedPage>
  )
}

export default TablesManager
