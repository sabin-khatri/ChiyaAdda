import { useEffect, useState } from 'react'
import { Boxes, Plus, Trash2, AlertTriangle, Wallet, Minus } from 'lucide-react'
import AnimatedPage from '../../components/layout/AnimatedPage'
import {
  getAdminInventory,
  createAdminInventory,
  updateAdminInventory,
  deleteAdminInventory,
  getAdminExpenses,
  createAdminExpense,
  deleteAdminExpense,
} from '../../lib/api'
import toast from 'react-hot-toast'

const USE_MOCK = import.meta.env.VITE_USE_MOCK_API !== 'false'

const InventoryExpenses = () => {
  const [inventory, setInventory] = useState([])
  const [expenses, setExpenses] = useState([])
  const [loading, setLoading] = useState(!USE_MOCK)

  const [invForm, setInvForm] = useState({ name: '', unit: 'pcs', quantity: '20', minThreshold: '5', linkedIdsText: '' })
  const [expForm, setExpForm] = useState({ title: '', category: 'Ingredients', amount: '', date: new Date().toISOString().slice(0, 10), notes: '' })

  useEffect(() => {
    if (USE_MOCK) return
    let active = true
    Promise.all([getAdminInventory(), getAdminExpenses().catch(() => [])])
      .then(([inv, exp]) => {
        if (!active) return
        setInventory(inv)
        setExpenses(exp)
      })
      .catch((err) => toast.error(err.message || 'Could not load stock/expenses.'))
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const handleAddInventory = async (e) => {
    e.preventDefault()
    if (USE_MOCK) return toast('Connect backend to save inventory.')
    try {
      const linkedMenuLegacyIds = invForm.linkedIdsText
        .split(',')
        .map((n) => Number(n.trim()))
        .filter((n) => Number.isInteger(n) && n > 0)
      const created = await createAdminInventory({
        name: invForm.name,
        unit: invForm.unit,
        quantity: Number(invForm.quantity),
        minThreshold: Number(invForm.minThreshold),
        linkedMenuLegacyIds,
      })
      setInventory((curr) => [...curr, created])
      setInvForm({ name: '', unit: 'pcs', quantity: '20', minThreshold: '5', linkedIdsText: '' })
      toast.success(`${created.name} added to stock!`)
    } catch (err) {
      toast.error(err.message || 'Could not add inventory item.')
    }
  }

  const adjustQty = async (item, delta) => {
    const nextQty = Math.max(0, Number(item.quantity) + delta)
    try {
      const updated = await updateAdminInventory(item._id, { quantity: nextQty })
      setInventory((curr) => curr.map((it) => (it._id === item._id ? updated : it)))
      if (nextQty === 0 && item.linkedMenuLegacyIds?.length) {
        toast('Stock hit 0 — linked menu items automatically marked Sold Out!', { icon: '⚠️' })
      }
    } catch (err) {
      toast.error(err.message || 'Update failed.')
    }
  }

  const handleAddExpense = async (e) => {
    e.preventDefault()
    if (USE_MOCK) return toast('Connect backend to record expenses.')
    try {
      const created = await createAdminExpense({ ...expForm, amount: Number(expForm.amount) })
      setExpenses((curr) => [created, ...curr])
      setExpForm({ title: '', category: 'Ingredients', amount: '', date: new Date().toISOString().slice(0, 10), notes: '' })
      toast.success('Expense recorded!')
    } catch (err) {
      toast.error(err.message || 'Could not save expense.')
    }
  }

  const totalExpenses = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0)

  return (
    <AnimatedPage className="space-y-8 p-1">
      <div className="border-b-2 border-chiya-ink/10 pb-6">
        <h1 className="text-3xl font-display font-black text-chiya-ink">📦 Stock Inventory & Daily Expenses</h1>
        <p className="text-sm text-chiya-ink/65 mt-1">
          Track raw ingredients (when linked stock hits 0, menu items auto-switch to Sold Out) and log Belbari cafe expenses.
        </p>
      </div>

      {/* Inventory Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        <form onSubmit={handleAddInventory} className="bg-white border-2 border-chiya-ink rounded-[2rem] p-6 shadow-pop space-y-4">
          <h2 className="text-lg font-display font-black flex items-center gap-2">
            <Boxes size={18} className="text-chiya-orange" /> Add Stock Item
          </h2>
          <input
            type="text"
            required
            placeholder="Ingredient name (e.g. Buffalo Milk)"
            value={invForm.name}
            onChange={(e) => setInvForm({ ...invForm, name: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl border-2 border-chiya-ink/20 text-sm font-semibold"
          />
          <div className="grid grid-cols-3 gap-2">
            <input
              type="number"
              min="0"
              required
              placeholder="Qty"
              value={invForm.quantity}
              onChange={(e) => setInvForm({ ...invForm, quantity: e.target.value })}
              className="px-3 py-2 rounded-xl border-2 border-chiya-ink/20 text-sm font-semibold"
            />
            <input
              type="text"
              placeholder="Unit"
              value={invForm.unit}
              onChange={(e) => setInvForm({ ...invForm, unit: e.target.value })}
              className="px-3 py-2 rounded-xl border-2 border-chiya-ink/20 text-sm font-semibold"
            />
            <input
              type="number"
              min="0"
              placeholder="Alert @"
              value={invForm.minThreshold}
              onChange={(e) => setInvForm({ ...invForm, minThreshold: e.target.value })}
              className="px-3 py-2 rounded-xl border-2 border-chiya-ink/20 text-sm font-semibold"
              title="Low stock alert threshold"
            />
          </div>
          <input
            type="text"
            placeholder="Linked Menu IDs (e.g. 1, 2)"
            value={invForm.linkedIdsText}
            onChange={(e) => setInvForm({ ...invForm, linkedIdsText: e.target.value })}
            className="w-full px-3.5 py-2 rounded-xl border-2 border-chiya-ink/20 text-xs font-semibold"
          />
          <button type="submit" className="w-full btn-primary py-2.5 text-xs justify-center">
            <Plus size={14} /> Add Stock
          </button>
        </form>

        <div className="lg:col-span-2 bg-white border-2 border-chiya-ink rounded-[2rem] p-6 shadow-pop space-y-3">
          <h2 className="text-lg font-display font-black">Current Kitchen Stock</h2>
          {loading ? (
            <p className="text-sm text-chiya-ink/60">Loading inventory...</p>
          ) : (
            <div className="space-y-3">
              {inventory.map((item) => {
                const isLow = item.quantity <= item.minThreshold
                return (
                  <div key={item._id} className={`p-4 rounded-2xl border-2 flex flex-wrap items-center justify-between gap-3 ${isLow ? 'border-red-300 bg-red-50/70' : 'border-chiya-ink/15 bg-chiya-cream/40'}`}>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-display font-black text-sm text-chiya-ink">{item.name}</span>
                        {isLow && (
                          <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-black inline-flex items-center gap-1">
                            <AlertTriangle size={10} /> {item.quantity === 0 ? 'OUT' : 'LOW'}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-chiya-ink/65 mt-0.5">
                        Alert below {item.minThreshold} {item.unit}
                        {item.linkedMenuLegacyIds?.length ? ` · Linked items: #${item.linkedMenuLegacyIds.join(', #')}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => adjustQty(item, -1)} className="w-8 h-8 rounded-full border border-chiya-ink bg-white flex items-center justify-center cursor-pointer hover:bg-chiya-yellow">
                        <Minus size={13} />
                      </button>
                      <span className="font-display font-black text-sm min-w-[70px] text-center">
                        {item.quantity} {item.unit}
                      </span>
                      <button type="button" onClick={() => adjustQty(item, 5)} className="px-2.5 h-8 rounded-full border border-chiya-ink bg-white text-xs font-black cursor-pointer hover:bg-chiya-yellow">
                        +5
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteAdminInventory(item._id)
                          setInventory((curr) => curr.filter((x) => x._id !== item._id))
                        }}
                        className="p-2 text-red-500 hover:bg-red-50 rounded-xl cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Daily Expense Tracker */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        <form onSubmit={handleAddExpense} className="bg-white border-2 border-chiya-ink rounded-[2rem] p-6 shadow-pop space-y-4">
          <h2 className="text-lg font-display font-black flex items-center gap-2">
            <Wallet size={18} className="text-chiya-pink" /> Log Daily Expense
          </h2>
          <input
            type="text"
            required
            placeholder="Expense title (e.g. 10L Milk + Ginger)"
            value={expForm.title}
            onChange={(e) => setExpForm({ ...expForm, title: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl border-2 border-chiya-ink/20 text-sm font-semibold"
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={expForm.category}
              onChange={(e) => setExpForm({ ...expForm, category: e.target.value })}
              className="px-3 py-2.5 rounded-xl border-2 border-chiya-ink/20 text-xs font-bold bg-white"
            >
              <option>Ingredients</option>
              <option>Gas &amp; Utilities</option>
              <option>Staff</option>
              <option>Packaging</option>
              <option>Other</option>
            </select>
            <input
              type="number"
              min="0"
              required
              placeholder="Amount (Rs.)"
              value={expForm.amount}
              onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })}
              className="px-3 py-2.5 rounded-xl border-2 border-chiya-ink/20 text-sm font-semibold"
            />
          </div>
          <input
            type="date"
            value={expForm.date}
            onChange={(e) => setExpForm({ ...expForm, date: e.target.value })}
            className="w-full px-3.5 py-2 rounded-xl border-2 border-chiya-ink/20 text-xs font-semibold"
          />
          <button type="submit" className="w-full btn-primary py-2.5 text-xs justify-center">
            <Plus size={14} /> Record Expense
          </button>
        </form>

        <div className="lg:col-span-2 bg-white border-2 border-chiya-ink rounded-[2rem] p-6 shadow-pop space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-display font-black">Expense Ledger</h2>
            <span className="px-3 py-1 rounded-full bg-red-100 text-red-700 text-xs font-display font-black">
              Total Logged: Rs. {totalExpenses.toLocaleString()}
            </span>
          </div>
          <div className="space-y-2.5">
            {expenses.map((exp) => (
              <div key={exp._id} className="p-3.5 rounded-2xl border border-chiya-ink/15 bg-chiya-cream/40 flex items-center justify-between gap-3">
                <div>
                  <p className="font-display font-black text-sm text-chiya-ink">{exp.title}</p>
                  <p className="text-xs text-chiya-ink/60">{exp.category} · {exp.date}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-display font-black text-sm text-red-600">- Rs. {exp.amount}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteAdminExpense(exp._id)
                      setExpenses((curr) => curr.filter((x) => x._id !== exp._id))
                    }}
                    className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
            {!loading && expenses.length === 0 && (
              <p className="text-xs text-chiya-ink/55 text-center py-6">No expenses logged yet.</p>
            )}
          </div>
        </div>
      </div>
    </AnimatedPage>
  )
}

export default InventoryExpenses
