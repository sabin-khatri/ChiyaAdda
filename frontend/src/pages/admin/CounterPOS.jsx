import { useEffect, useMemo, useState } from 'react'
import { Minus, Plus, Printer, QrCode, Banknote, Search, Trash2, UtensilsCrossed, Store, CheckCircle2, Receipt } from 'lucide-react'
import AnimatedPage from '../../components/layout/AnimatedPage'
import BillReceiptModal from '../../components/ui/BillReceiptModal'
import { menuCategories, menuItems as mockMenu } from '../../data/mockMenu'
import { createAdminPosOrder, getAdminMenu } from '../../lib/api'
import useOrdersStore from '../../store/ordersStore'
import toast from 'react-hot-toast'

const USE_MOCK = import.meta.env.VITE_USE_MOCK_API !== 'false'
const tables = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6']

const CounterPOS = () => {
  const addLocalOrder = useOrdersStore((s) => s.addOrder)
  const [menu, setMenu] = useState(USE_MOCK ? mockMenu : [])
  const [loadingMenu, setLoadingMenu] = useState(!USE_MOCK)
  const [category, setCategory] = useState('all')
  const [search, setSearch] = useState('')

  const [ticketItems, setTicketItems] = useState([])
  const [customerName, setCustomerName] = useState('Walk-in Guest')
  const [phone, setPhone] = useState('')
  const [mode, setMode] = useState('pickup') // 'pickup' | 'dine-in'
  const [tableNumber, setTableNumber] = useState('T1')
  const [paymentMethod, setPaymentMethod] = useState('cod') // 'cod' | 'qr'
  const [paymentStatus, setPaymentStatus] = useState('Paid')
  const [discountAmount, setDiscountAmount] = useState('')
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [billOrder, setBillOrder] = useState(null)
  const [billMode, setBillMode] = useState('bill')

  useEffect(() => {
    if (USE_MOCK) return
    let active = true
    getAdminMenu()
      .then((items) => {
        if (active) setMenu(items.filter((it) => it.available !== false))
      })
      .catch(() => toast.error('Could not load menu items.'))
      .finally(() => { if (active) setLoadingMenu(false) })
    return () => { active = false }
  }, [])

  const filteredMenu = useMemo(() => {
    const q = search.trim().toLowerCase()
    return menu.filter((item) => {
      if (category !== 'all' && item.categoryId !== category) return false
      if (!q) return true
      return item.name.toLowerCase().includes(q)
    })
  }, [menu, category, search])

  const addToTicket = (item) => {
    setTicketItems((curr) => {
      const existing = curr.find((x) => x.id === item.id)
      if (existing) {
        return curr.map((x) => (x.id === item.id ? { ...x, quantity: x.quantity + 1 } : x))
      }
      return [...curr, { id: item.id, name: item.name, price: Number(item.price), quantity: 1 }]
    })
  }

  const updateQty = (id, delta) => {
    setTicketItems((curr) =>
      curr
        .map((x) => (x.id === id ? { ...x, quantity: x.quantity + delta } : x))
        .filter((x) => x.quantity > 0)
    )
  }

  const subtotal = ticketItems.reduce((sum, x) => sum + x.price * x.quantity, 0)
  const discount = Math.min(subtotal, Math.max(0, Math.round(Number(discountAmount) || 0)))
  const tax = Math.round(subtotal * 0.1)
  const total = Math.max(0, subtotal - discount + tax)

  const handleCheckoutPOS = async (printMode = null) => {
    if (!ticketItems.length) {
      toast.error('Tap menu items first to add to the POS bill.')
      return
    }
    const cleanName = customerName.trim() || 'Walk-in Guest'
    const cleanPhone = phone.trim() || 'Walk-in'

    if (USE_MOCK) {
      const orderRef = `POS-${Date.now().toString().slice(-6)}`
      const orderObj = {
        id: orderRef,
        customer: cleanName,
        phone: cleanPhone,
        address: mode === 'dine-in' ? `Table ${tableNumber}` : 'Counter Walk-in (Belbari)',
        mode,
        tableNumber: mode === 'dine-in' ? tableNumber : '',
        items: ticketItems.map((x) => `${x.quantity}x ${x.name}`).join('; '),
        lineItems: ticketItems,
        subtotal,
        discount,
        deliveryFee: 0,
        tax,
        total,
        notes,
        paymentMethod,
        paymentStatus,
        status: 'Preparing',
        date: new Date().toLocaleString('en-US'),
      }
      addLocalOrder(orderObj)
      toast.success(`POS Order ${orderRef} created!`)
      if (printMode) {
        setBillMode(printMode)
        setBillOrder(orderObj)
      }
      setTicketItems([])
      setDiscountAmount('')
      setNotes('')
      return
    }

    setSubmitting(true)
    try {
      const res = await createAdminPosOrder({
        customerName: cleanName,
        phone: cleanPhone,
        cartItems: ticketItems.map(({ id, quantity }) => ({ id, quantity })),
        mode,
        tableNumber: mode === 'dine-in' ? tableNumber : '',
        paymentMethod,
        paymentStatus,
        discountAmount: discount,
        notes,
        status: 'Preparing',
      })
      toast.success(`Counter order ${res.orderRef} sent to kitchen!`, { icon: '🧾' })
      if (printMode && res.data) {
        setBillMode(printMode)
        setBillOrder(res.data)
      }
      setTicketItems([])
      setDiscountAmount('')
      setNotes('')
      setPhone('')
      setCustomerName('Walk-in Guest')
    } catch (err) {
      toast.error(err.message || 'Could not create POS order.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AnimatedPage className="space-y-6 p-1">
      <div className="flex flex-wrap justify-between items-center gap-4 border-b-2 border-chiya-ink/10 pb-4">
        <div>
          <h1 className="text-3xl font-display font-black text-chiya-ink">🧾 Counter POS Billing</h1>
          <p className="text-sm font-sans font-medium text-chiya-ink/65 mt-1">
            Fast 1-tap billing for walk-in & dine-in guests in Belbari. Automatically updates Kitchen KDS & inventory.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Menu Tap Grid */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-chiya-ink/45" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search chiya, coffee, momo..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border-2 border-chiya-ink bg-white text-sm font-semibold focus:outline-none"
              />
            </div>
            <div className="flex gap-1.5 flex-wrap">
              {[{ id: 'all', name: 'All' }, ...menuCategories].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`px-3 py-2 rounded-xl border-2 border-chiya-ink text-xs font-display font-black uppercase cursor-pointer transition ${
                    category === cat.id ? 'bg-chiya-orange text-white shadow-pop' : 'bg-white text-chiya-ink'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {loadingMenu ? (
            <div className="p-8 text-center font-semibold text-chiya-ink/60">Loading menu items...</div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {filteredMenu.map((item) => {
                const inTicket = ticketItems.find((x) => x.id === item.id)
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => addToTicket(item)}
                    className={`text-left p-3 rounded-2xl border-2 border-chiya-ink bg-white hover:bg-chiya-cream/70 transition shadow-[3px_3px_0px_0px_var(--color-ink)] active:translate-y-0.5 cursor-pointer relative ${
                      inTicket ? 'ring-2 ring-chiya-orange' : ''
                    }`}
                  >
                    {inTicket && (
                      <span className="absolute -top-2 -right-2 bg-chiya-orange text-white text-xs font-display font-black w-6 h-6 rounded-full border-2 border-chiya-ink flex items-center justify-center">
                        {inTicket.quantity}
                      </span>
                    )}
                    <img src={item.image} alt={item.name} className="w-full h-24 object-cover rounded-xl border border-chiya-ink/15 mb-2" />
                    <p className="font-display font-black text-xs text-chiya-ink line-clamp-1">{item.name}</p>
                    <p className="font-display font-black text-sm text-chiya-orange mt-0.5">Rs. {item.price}</p>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* Right: Counter Ticket & Bill */}
        <div className="lg:col-span-5 liquid-glass-panel rounded-[2rem] border-2 border-chiya-ink p-5 shadow-[6px_6px_0px_0px_var(--color-ink)] space-y-4 sticky top-6">
          <div className="flex items-center justify-between border-b border-chiya-ink/15 pb-3">
            <h2 className="font-display font-black text-lg text-chiya-ink flex items-center gap-2">
              <Receipt size={18} className="text-chiya-orange" /> Current Ticket
            </h2>
            {ticketItems.length > 0 && (
              <button
                type="button"
                onClick={() => setTicketItems([])}
                className="text-xs font-bold text-red-600 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Trash2 size={13} /> Clear
              </button>
            )}
          </div>

          {/* Guest & Mode */}
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Guest Name"
              className="px-3 py-2 rounded-xl border-2 border-chiya-ink/20 bg-white text-xs font-bold"
            />
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone (Optional)"
              className="px-3 py-2 rounded-xl border-2 border-chiya-ink/20 bg-white text-xs font-bold"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMode('pickup')}
              className={`py-2 rounded-xl border-2 border-chiya-ink text-xs font-display font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                mode === 'pickup' ? 'bg-chiya-orange text-white' : 'bg-white text-chiya-ink'
              }`}
            >
              <Store size={14} /> Counter
            </button>
            <button
              type="button"
              onClick={() => setMode('dine-in')}
              className={`py-2 rounded-xl border-2 border-chiya-ink text-xs font-display font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                mode === 'dine-in' ? 'bg-chiya-orange text-white' : 'bg-white text-chiya-ink'
              }`}
            >
              <UtensilsCrossed size={14} /> Dine-In Table
            </button>
          </div>

          {mode === 'dine-in' && (
            <div className="flex gap-1.5 flex-wrap">
              {tables.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTableNumber(t)}
                  className={`px-3 py-1 rounded-lg border border-chiya-ink text-xs font-display font-black cursor-pointer ${
                    tableNumber === t ? 'bg-chiya-yellow text-chiya-ink' : 'bg-white text-chiya-ink/70'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          )}

          {/* Ticket Line Items */}
          <div className="max-h-56 overflow-y-auto divide-y divide-chiya-ink/10 bg-white/70 rounded-2xl border border-chiya-ink/15 px-3">
            {ticketItems.length === 0 ? (
              <p className="py-6 text-center text-xs font-semibold text-chiya-ink/50">
                Tap any menu item on the left to start billing.
              </p>
            ) : (
              ticketItems.map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0 flex-1">
                    <p className="font-display font-bold text-chiya-ink truncate">{item.name}</p>
                    <p className="text-[11px] text-chiya-ink/60">Rs. {item.price} each</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateQty(item.id, -1)}
                      className="w-6 h-6 rounded-lg border border-chiya-ink bg-chiya-cream flex items-center justify-center cursor-pointer"
                    >
                      <Minus size={12} />
                    </button>
                    <span className="w-6 text-center font-display font-black">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQty(item.id, 1)}
                      className="w-6 h-6 rounded-lg border border-chiya-ink bg-chiya-cream flex items-center justify-center cursor-pointer"
                    >
                      <Plus size={12} />
                    </button>
                  </div>
                  <span className="font-display font-black text-chiya-orange w-16 text-right">
                    Rs. {item.price * item.quantity}
                  </span>
                </div>
              ))
            )}
          </div>

          {/* Payment & Discount */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setPaymentMethod('cod')}
              className={`py-2 rounded-xl border-2 border-chiya-ink text-[11px] font-display font-black flex items-center justify-center gap-1 cursor-pointer ${
                paymentMethod === 'cod' ? 'bg-chiya-yellow text-chiya-ink' : 'bg-white'
              }`}
            >
              <Banknote size={13} /> Cash
            </button>
            <button
              type="button"
              onClick={() => setPaymentMethod('qr')}
              className={`py-2 rounded-xl border-2 border-chiya-ink text-[11px] font-display font-black flex items-center justify-center gap-1 cursor-pointer ${
                paymentMethod === 'qr' ? 'bg-chiya-yellow text-chiya-ink' : 'bg-white'
              }`}
            >
              <QrCode size={13} /> QR
            </button>
            <button
              type="button"
              onClick={() => setPaymentStatus((s) => (s === 'Paid' ? 'Pending' : 'Paid'))}
              className={`py-2 rounded-xl border-2 border-chiya-ink text-[11px] font-display font-black flex items-center justify-center gap-1 cursor-pointer ${
                paymentStatus === 'Paid' ? 'bg-emerald-500 text-white' : 'bg-amber-100 text-amber-800'
              }`}
            >
              <CheckCircle2 size={13} /> {paymentStatus}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min="0"
              value={discountAmount}
              onChange={(e) => setDiscountAmount(e.target.value)}
              placeholder="Discount (Rs.)"
              className="px-3 py-2 rounded-xl border border-chiya-ink/20 bg-white text-xs font-bold"
            />
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Kitchen note..."
              className="px-3 py-2 rounded-xl border border-chiya-ink/20 bg-white text-xs font-bold"
            />
          </div>

          {/* Totals */}
          <div className="bg-chiya-cream/80 rounded-2xl p-3.5 space-y-1 text-xs font-bold">
            <div className="flex justify-between text-chiya-ink/75">
              <span>Subtotal</span><span>Rs. {subtotal}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount</span><span>- Rs. {discount}</span>
              </div>
            )}
            <div className="flex justify-between text-chiya-ink/75">
              <span>Tax (10%)</span><span>Rs. {tax}</span>
            </div>
            <div className="flex justify-between text-base font-display font-black text-chiya-ink pt-1.5 border-t border-chiya-ink/15">
              <span>Grand Total</span>
              <span className="text-chiya-orange">Rs. {total}</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={submitting || !ticketItems.length}
              onClick={() => handleCheckoutPOS(null)}
              className="btn-outline py-3 text-[11px] justify-center px-2"
            >
              {submitting ? '...' : 'Kitchen'}
            </button>
            <button
              type="button"
              disabled={submitting || !ticketItems.length}
              onClick={() => handleCheckoutPOS('kot')}
              className="btn-outline py-3 text-[11px] justify-center px-2"
            >
              <Printer size={13} /> KOT
            </button>
            <button
              type="button"
              disabled={submitting || !ticketItems.length}
              onClick={() => handleCheckoutPOS('bill')}
              className="btn-primary py-3 text-[11px] justify-center px-2"
            >
              <Printer size={13} /> Bill
            </button>
          </div>
        </div>
      </div>

      {billOrder && (
        <BillReceiptModal order={billOrder} initialMode={billMode} onClose={() => setBillOrder(null)} />
      )}
    </AnimatedPage>
  )
}

export default CounterPOS
