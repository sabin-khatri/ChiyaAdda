import { useCallback, useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Users, ShoppingBag, DollarSign, ArrowRight, PackageCheck, Printer, RefreshCw, Download, BarChart3 } from 'lucide-react'
import AnimatedPage from '../../components/layout/AnimatedPage'
import BillReceiptModal from '../../components/ui/BillReceiptModal'
import useOrdersStore from '../../store/ordersStore'
import useAuthStore from '../../store/authStore'
import { downloadAdminCsvReport, getAdminExpenses, getAdminOrders } from '../../lib/api'
import { joinAdminSocketRoom } from '../../lib/socket'
import toast from 'react-hot-toast'
import { Link } from 'react-router-dom'

const USE_MOCK = import.meta.env.VITE_USE_MOCK_API !== 'false'

const Dashboard = () => {
  const demoOrders = useOrdersStore(state => state.orders)
  const logout = useAuthStore(state => state.logout)
  const [liveOrders, setLiveOrders] = useState([])
  const [expenses, setExpenses] = useState([])
  const [loading, setLoading] = useState(!USE_MOCK)
  const [loadError, setLoadError] = useState('')

  const fetchOrders = useCallback(async (silent = false) => {
    if (USE_MOCK) return
    if (!silent) setLoading(true)
    try {
      const result = await getAdminOrders()
      setLiveOrders(result)
      setLoadError('')
    } catch (error) {
      const message = error.message || 'Could not load dashboard data from the backend.'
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
  }, [logout])

  useEffect(() => {
    if (USE_MOCK) return
    let active = true
    const run = () => {
      getAdminOrders()
        .then((result) => {
          if (!active) return
          setLiveOrders(result)
          setLoadError('')
        })
        .catch((error) => {
          if (!active) return
          const message = error.message || 'Could not load dashboard data from the backend.'
          setLoadError(message)
          if (message.toLowerCase().includes('session expired')) {
            toast.error(message)
            logout()
          }
        })
        .finally(() => { if (active) setLoading(false) })
      getAdminExpenses().then((exp) => { if (active) setExpenses(exp) }).catch(() => {})
    }
    run()
    const interval = setInterval(run, 30000)

    const socket = joinAdminSocketRoom()
    const handleNew = (order) => {
      if (!active || !order?.id) return
      setLiveOrders((curr) => (curr.some((o) => o.id === order.id) ? curr : [order, ...curr]))
    }
    const handleUpdated = (order) => {
      if (!active || !order?.id) return
      setLiveOrders((curr) => curr.map((o) => (o.id === order.id ? order : o)))
    }
    socket?.on('order:new', handleNew)
    socket?.on('order:updated', handleUpdated)

    return () => {
      active = false
      clearInterval(interval)
      socket?.off('order:new', handleNew)
      socket?.off('order:updated', handleUpdated)
    }
  }, [logout])

  const orders = USE_MOCK ? demoOrders : liveOrders
  const [selectedBillOrder, setSelectedBillOrder] = useState(null)

  const handleExportCsv = async () => {
    if (!USE_MOCK) {
      try {
        await downloadAdminCsvReport()
        toast.success('CSV report downloaded!')
      } catch (err) {
        toast.error(err.message || 'Export failed.')
      }
      return
    }
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const rows = [
      ['OrderRef', 'Date', 'Customer', 'Phone', 'Mode', 'Status', 'Total', 'Items'].join(','),
      ...orders.map((o) => [o.id, o.date, o.customer, o.phone, o.mode, o.status, o.total, o.items].map(esc).join(',')),
    ]
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `chiyaghar-demo-orders.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast.success('Demo CSV downloaded!')
  }

  const analytics = useMemo(() => {
    const modeCounts = { pickup: 0, delivery: 0, 'dine-in': 0 }
    const days = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const key = new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
      const label = d.toLocaleDateString('en-US', { weekday: 'short' })
      days.push({ key, label, revenue: 0, count: 0 })
    }
    const dayMap = new Map(days.map((d) => [d.key, d]))

    orders.forEach((o) => {
      if (modeCounts[o.mode] !== undefined) modeCounts[o.mode] += 1
      const rawDate = o.createdAt ? new Date(o.createdAt) : new Date(o.date)
      if (!Number.isNaN(rawDate.getTime())) {
        const key = new Date(rawDate.getTime() - rawDate.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
        const bucket = dayMap.get(key)
        if (bucket && o.status !== 'Cancelled') {
          bucket.revenue += Number(o.total || 0)
          bucket.count += 1
        }
      }
    })
    const maxRevenue = Math.max(1, ...days.map((d) => d.revenue))
    const totalModeOrders = Math.max(1, orders.length)
    return { days, maxRevenue, modeCounts, totalModeOrders }
  }, [orders])
  
  // Calculate analytics
  const revenue = orders.filter(o => o.status === 'Completed').reduce((acc, o) => acc + Number(o.total || 0), 0)
  const totalExpenses = expenses.reduce((acc, e) => acc + Number(e.amount || 0), 0)
  const netProfit = revenue - totalExpenses
  const activeOrdersCount = orders.filter(o => o.status !== 'Completed' && o.status !== 'Cancelled').length
  const totalOrdersCount = orders.length
  const completedOrdersCount = orders.filter(o => o.status === 'Completed').length
  const topSellers = orders.reduce((items, order) => {
    String(order.items || '').split(/[;,]/).forEach(line => {
      const match = line.trim().match(/^(\d+)\s*x\s*(.+)$/i)
      if (!match) return
      const name = match[2].replace(/\s*\([^)]*\)\s*$/, '').trim()
      if (!name) return
      const key = name.toLowerCase()
      items[key] = { name, quantity: (items[key]?.quantity || 0) + Number(match[1]) }
    })
    return items
  }, {})
  const rankedSellers = Object.values(topSellers).sort((a, b) => b.quantity - a.quantity).slice(0, 4)
  const highestSellerCount = rankedSellers[0]?.quantity || 1

  const stats = [
    { 
      label: 'Total Revenue', 
      value: `Rs. ${revenue.toLocaleString()}`, 
      icon: <DollarSign size={22} />, 
      color: 'from-green-500 to-emerald-600', 
      shadow: 'shadow-green-500/20' 
    },
    { 
      label: 'Active Orders', 
      value: activeOrdersCount, 
      icon: <ShoppingBag size={22} />, 
      color: 'from-chiya-orange to-red-500', 
      shadow: 'shadow-chiya-orange/20' 
    },
    { 
      label: 'Total Customer Orders', 
      value: totalOrdersCount, 
      icon: <Users size={22} />, 
      color: 'from-chiya-pink to-purple-600', 
      shadow: 'shadow-chiya-pink/20' 
    },
    { 
      label: 'Completed Orders', 
      value: completedOrdersCount, 
      icon: <PackageCheck size={22} />, 
      color: 'from-chiya-yellow to-amber-500', 
      shadow: 'shadow-chiya-yellow/20' 
    },
  ]

  return (
    <AnimatedPage className="space-y-8 p-1">
      {/* Header banner */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b-2 border-chiya-ink/10 pb-6">
        <div>
          <h1 className="text-3xl font-display font-black text-chiya-ink flex items-center gap-2">
            ☕ Admin Hub
          </h1>
          <p className="text-sm font-sans font-medium text-chiya-ink/65 mt-1">
            {USE_MOCK ? 'Demo orders saved in this browser.' : 'Orders and sales loaded from the backend database.'}
          </p>
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportCsv}
            className="btn-outline py-2.5 px-4 text-xs"
          >
            <Download size={14} /> Export CSV
          </button>
          {!USE_MOCK && (
            <button
              type="button"
              onClick={() => fetchOrders(false)}
              className="btn-outline py-2.5 px-4 text-xs"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
            </button>
          )}
          <Link 
            to="/admin/orders" 
            className="btn-primary py-2.5 px-5 text-xs flex items-center gap-1.5 shadow-[4px_4px_0px_0px_var(--color-ink)] hover:translate-y-[-2px] hover:shadow-pop"
          >
            Manage Live Orders <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, idx) => (
          <motion.div 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.08 }}
            key={idx} 
            className="bg-white border-2 border-chiya-ink p-6 rounded-[2rem] shadow-[4px_4px_0px_0px_var(--color-ink)] hover:translate-y-[-2px] hover:shadow-pop transition-all flex justify-between items-center"
          >
            <div>
              <p className="text-xs font-display font-extrabold uppercase text-chiya-ink/40 tracking-wider mb-1">{stat.label}</p>
              <h3 className="text-2xl font-display font-black text-chiya-ink">{stat.value}</h3>
            </div>
            <div className={`p-3 rounded-2xl border-2 border-chiya-ink text-white bg-gradient-to-br ${stat.color} ${stat.shadow} shadow-lg`}>
              {stat.icon}
            </div>
          </motion.div>
        ))}
      </div>

      {/* Main Grid Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Recent Orders Queue (Left columns) */}
        <div className="lg:col-span-2 bg-white border-2 border-chiya-ink rounded-[2.5rem] p-6 shadow-[8px_8px_0px_0px_var(--color-ink)] overflow-hidden">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-display font-black text-chiya-ink">Recent Orders</h2>
            <span className="text-[10px] font-display font-black bg-chiya-orange/10 text-chiya-orange px-2.5 py-1 rounded-full uppercase tracking-wider">
              Live Feed
            </span>
          </div>

          <div className="overflow-x-auto">
            {loadError && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{loadError}</p>}
            {loading && <p role="status" className="mb-4 rounded-xl bg-chiya-cream p-3 text-sm font-semibold text-chiya-ink/65">Loading orders from backend…</p>}
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="text-chiya-ink/40 text-[10px] font-display font-black uppercase tracking-wider border-b border-chiya-ink/10 pb-3">
                  <th className="pb-3 font-extrabold">Order</th>
                  <th className="pb-3 font-extrabold">Customer</th>
                  <th className="pb-3 font-extrabold">Total</th>
                  <th className="pb-3 font-extrabold">Status</th>
                  <th className="pb-3 font-extrabold text-right">Bill</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-chiya-ink/5">
                {orders.slice(0, 6).map((order) => (
                  <tr key={order.id} className="hover:bg-chiya-cream/35 transition-colors">
                    <td className="py-4 font-mono font-black text-xs text-chiya-ink">
                      {order.id}
                    </td>
                    <td className="py-4">
                      <p className="font-display font-extrabold text-xs text-chiya-ink">{order.customer}</p>
                      <p className="text-[10px] font-sans font-medium text-chiya-ink/50 max-w-[200px] truncate">{order.items}</p>
                    </td>
                    <td className="py-4 font-display font-black text-xs text-chiya-orange">
                      Rs. {order.total}
                    </td>
                    <td className="py-4">
                      <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-display font-black uppercase tracking-wider ${
                        order.status === 'Completed' ? 'bg-green-100 text-green-700 border border-green-200' :
                        order.status === 'Preparing' ? 'bg-blue-100 text-blue-700 border border-blue-200' :
                        order.status === 'Cancelled' ? 'bg-red-100 text-red-700 border border-red-200' :
                        'bg-amber-100 text-amber-700 border border-amber-200'
                      }`}>
                        {order.status}
                      </span>
                    </td>
                    <td className="py-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedBillOrder(order)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-chiya-ink bg-chiya-cream hover:bg-chiya-yellow text-[10px] font-display font-black text-chiya-ink transition cursor-pointer"
                        title="Print Bill"
                      >
                        <Printer size={12} /> Print
                      </button>
                    </td>
                  </tr>
                ))}
                {orders.length === 0 && (
                  <tr>
                    <td colSpan="5" className="py-8 text-center font-sans font-semibold text-chiya-ink/50 text-sm">
                      No customer orders recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Quick Insights (Right column) */}
        <div className="bg-white border-2 border-chiya-ink rounded-[2.5rem] p-6 shadow-[8px_8px_0px_0px_var(--color-ink)] space-y-6">
          <h2 className="text-xl font-display font-black text-chiya-ink">Top Sellers</h2>
          
          <p className="text-xs text-chiya-ink/55">Ranked by quantities in recorded orders</p>
          <div className="space-y-4">
            {rankedSellers.length > 0 ? rankedSellers.map((item) => (
              <div key={item.name} className="space-y-1">
                <div className="flex justify-between text-xs font-display font-bold">
                  <span className="text-chiya-ink">{item.name}</span>
                  <span className="text-chiya-ink/50">{item.quantity} sold</span>
                </div>
                <div className="bg-chiya-ink/10 h-2 rounded-full overflow-hidden">
                  <div className="h-full bg-chiya-orange" style={{ width: `${Math.max(8, (item.quantity / highestSellerCount) * 100)}%` }} />
                </div>
              </div>
            )) : <p className="rounded-2xl bg-chiya-cream p-4 text-sm text-chiya-ink/60">Product totals will appear after orders with item details are recorded.</p>}
          </div>

          <div className="bg-chiya-cream p-4 rounded-3xl border border-chiya-ink/10 space-y-2 mt-4">
            <h4 className="text-xs font-display font-black text-chiya-ink">💡 Kitchen Tip</h4>
            <p className="text-[10px] font-sans font-medium text-chiya-ink/75 leading-relaxed">
              Caffeine peaks are highest between 1:00 PM and 3:30 PM. Keep Masala spice mixes crushed and ready!
            </p>
          </div>
        </div>

      </div>

      {/* Revenue & Service Mode Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white border-2 border-chiya-ink rounded-[2.5rem] p-6 shadow-[8px_8px_0px_0px_var(--color-ink)]">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl font-display font-black text-chiya-ink flex items-center gap-2">
                <BarChart3 size={20} className="text-chiya-orange" /> 7-Day Revenue Trend
              </h2>
              <p className="text-xs text-chiya-ink/55 mt-0.5">Non-cancelled order totals over the last 7 days</p>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-3 items-end h-44 pt-4">
            {analytics.days.map((day) => {
              const heightPct = day.revenue > 0 ? Math.max(12, Math.round((day.revenue / analytics.maxRevenue) * 100)) : 4
              return (
                <div key={day.key} className="flex flex-col items-center justify-end h-full gap-2">
                  <span className="text-[10px] font-mono font-bold text-chiya-ink/70">
                    {day.revenue > 0 ? `Rs.${day.revenue}` : '—'}
                  </span>
                  <div className="w-full max-w-[38px] bg-chiya-cream rounded-t-xl h-28 flex items-end overflow-hidden border border-chiya-ink/10">
                    <div
                      className="w-full bg-gradient-to-t from-chiya-orange to-chiya-pink rounded-t-xl transition-all duration-500"
                      style={{ height: `${heightPct}%` }}
                      title={`${day.label}: Rs. ${day.revenue} (${day.count} orders)`}
                    />
                  </div>
                  <span className="text-[11px] font-display font-black text-chiya-ink">{day.label}</span>
                </div>
              )
            })}
          </div>
        </div>

        <div className="bg-white border-2 border-chiya-ink rounded-[2.5rem] p-6 shadow-[8px_8px_0px_0px_var(--color-ink)] space-y-5">
          <h2 className="text-xl font-display font-black text-chiya-ink">Order Channels</h2>
          <p className="text-xs text-chiya-ink/55">Pickup vs Delivery vs Dine-In split</p>
          {[
            { key: 'pickup', label: 'Store Pickup', color: 'bg-chiya-orange' },
            { key: 'delivery', label: 'Home Delivery', color: 'bg-chiya-pink' },
            { label: 'Table QR Dine-In', key: 'dine-in', color: 'bg-chiya-teal' },
          ].map((ch) => {
            const count = analytics.modeCounts[ch.key] || 0
            const pct = Math.round((count / analytics.totalModeOrders) * 100)
            return (
              <div key={ch.key} className="space-y-1.5">
                <div className="flex justify-between text-xs font-display font-bold">
                  <span>{ch.label}</span>
                  <span className="text-chiya-ink/60">{count} ({pct}%)</span>
                </div>
                <div className="h-2.5 rounded-full bg-chiya-ink/10 overflow-hidden">
                  <div className={`h-full ${ch.color}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            )
          })}
          <div className="pt-3 border-t border-chiya-ink/10 grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-2xl bg-red-50 border border-red-200">
              <p className="text-[10px] font-bold uppercase text-red-700">Expenses</p>
              <p className="font-display font-black text-sm text-red-700">Rs. {totalExpenses.toLocaleString()}</p>
            </div>
            <div className={`p-3 rounded-2xl border ${netProfit >= 0 ? 'bg-green-50 border-green-200 text-green-700' : 'bg-amber-50 border-amber-200 text-amber-800'}`}>
              <p className="text-[10px] font-bold uppercase">Net Profit</p>
              <p className="font-display font-black text-sm">Rs. {netProfit.toLocaleString()}</p>
            </div>
          </div>
        </div>
      </div>

      {selectedBillOrder && (
        <BillReceiptModal order={selectedBillOrder} onClose={() => setSelectedBillOrder(null)} />
      )}
    </AnimatedPage>
  )
}

export default Dashboard
