import { useEffect, useState } from 'react'
import { Plus, Edit2, Trash2, X, RefreshCw, Upload } from 'lucide-react'
import AnimatedPage from '../../components/layout/AnimatedPage'
import { menuCategories, menuItems as mockMenuItems } from '../../data/mockMenu'
import {
  getAdminMenu,
  createAdminMenuItem,
  updateAdminMenuItem,
  deleteAdminMenuItem,
  uploadAdminImage,
} from '../../lib/api'
import toast from 'react-hot-toast'

const USE_MOCK = import.meta.env.VITE_USE_MOCK_API !== 'false'

const emptyForm = {
  name: '',
  categoryId: 'tea',
  description: '',
  price: '',
  image: '/images/masala-chiya.webp',
  popular: false,
  available: true,
}

const MenuManager = () => {
  const [items, setItems] = useState(USE_MOCK ? mockMenuItems : [])
  const [loading, setLoading] = useState(!USE_MOCK)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [editingItem, setEditingItem] = useState(null)

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const res = await uploadAdminImage(file)
      setForm((curr) => ({ ...curr, image: res.url }))
      toast.success('Menu image uploaded!')
    } catch (error) {
      toast.error(error.message || 'Image upload failed.')
    } finally {
      setUploading(false)
    }
  }
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)

  const loadMenu = async () => {
    if (USE_MOCK) return
    setLoading(true)
    try {
      const data = await getAdminMenu()
      setItems(data)
    } catch (error) {
      toast.error(error.message || 'Could not load menu from server.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (USE_MOCK) return
    let active = true
    getAdminMenu()
      .then((data) => { if (active) setItems(data) })
      .catch((error) => { if (active) toast.error(error.message || 'Could not load menu from server.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const openCreateModal = () => {
    setEditingItem(null)
    setForm(emptyForm)
    setIsModalOpen(true)
  }

  const openEditModal = (item) => {
    setEditingItem(item)
    setForm({
      name: item.name || '',
      categoryId: item.categoryId || 'tea',
      description: item.description || '',
      price: String(item.price ?? ''),
      image: item.image || '/images/masala-chiya.webp',
      popular: Boolean(item.popular),
      available: item.available !== false,
    })
    setIsModalOpen(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const payload = {
      name: form.name.trim(),
      categoryId: form.categoryId,
      description: form.description.trim(),
      price: Number(form.price),
      image: form.image.trim() || '/images/masala-chiya.webp',
      popular: Boolean(form.popular),
      available: Boolean(form.available),
    }
    if (!payload.name || Number.isNaN(payload.price) || payload.price < 0) {
      toast.error('Please enter a valid item name and price.')
      return
    }

    if (USE_MOCK) {
      if (editingItem) {
        setItems((curr) => curr.map((it) => (it.id === editingItem.id ? { ...it, ...payload } : it)))
        toast.success('Menu item updated (demo)')
      } else {
        setItems((curr) => [...curr, { ...payload, id: Date.now() }])
        toast.success('Menu item added (demo)')
      }
      setIsModalOpen(false)
      return
    }

    setSaving(true)
    try {
      if (editingItem) {
        const targetId = editingItem._id || editingItem.id
        const updated = await updateAdminMenuItem(targetId, payload)
        setItems((curr) => curr.map((it) => ((it._id || it.id) === targetId ? updated : it)))
        toast.success('Menu item updated!')
      } else {
        const created = await createAdminMenuItem(payload)
        setItems((curr) => [...curr, created])
        toast.success('Menu item created!')
      }
      setIsModalOpen(false)
    } catch (error) {
      toast.error(error.message || 'Could not save menu item.')
    } finally {
      setSaving(false)
    }
  }

  const handleToggleAvailable = async (item) => {
    const nextAvailable = item.available === false
    if (USE_MOCK) {
      setItems((curr) => curr.map((it) => (it.id === item.id ? { ...it, available: nextAvailable } : it)))
      return
    }
    try {
      const targetId = item._id || item.id
      const updated = await updateAdminMenuItem(targetId, { available: nextAvailable })
      setItems((curr) => curr.map((it) => ((it._id || it.id) === targetId ? updated : it)))
      toast.success(`${item.name} marked ${nextAvailable ? 'Available' : 'Unavailable'}`)
    } catch (error) {
      toast.error(error.message || 'Failed to update availability.')
    }
  }

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete "${item.name}" from the menu?`)) return
    if (USE_MOCK) {
      setItems((curr) => curr.filter((it) => it.id !== item.id))
      return
    }
    try {
      const targetId = item._id || item.id
      await deleteAdminMenuItem(targetId)
      setItems((curr) => curr.filter((it) => (it._id || it.id) !== targetId))
      toast.success('Menu item deleted!')
    } catch (error) {
      toast.error(error.message || 'Could not delete item.')
    }
  }

  return (
    <AnimatedPage className="space-y-6 p-1">
      <div className="flex flex-wrap justify-between items-center gap-4 border-b-2 border-chiya-ink/10 pb-6">
        <div>
          <h1 className="text-3xl font-display font-black text-chiya-ink">Menu Management</h1>
          <p className="text-sm font-sans font-medium text-chiya-ink/65 mt-1">
            {USE_MOCK ? 'Managing local demo menu items.' : 'Connected to MongoDB menu catalog.'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {!USE_MOCK && (
            <button
              type="button"
              onClick={loadMenu}
              className="btn-outline py-2.5 px-4 text-xs"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Refresh
            </button>
          )}
          <button type="button" onClick={openCreateModal} className="btn-primary py-2.5 px-5 text-xs">
            <Plus size={16} /> Add New Item
          </button>
        </div>
      </div>

      <div className="bg-white rounded-[2rem] border-2 border-chiya-ink shadow-[6px_6px_0px_0px_var(--color-ink)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-chiya-cream/70 border-b border-chiya-ink/10">
              <tr className="text-chiya-ink/60 text-xs font-display font-black uppercase tracking-wider">
                <th className="p-4 w-16">Image</th>
                <th className="p-4">Name & Description</th>
                <th className="p-4">Category</th>
                <th className="p-4">Price</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-chiya-ink/10">
              {items.map((item) => {
                const rowKey = item._id || item.id
                const isAvailable = item.available !== false
                return (
                  <tr key={rowKey} className="hover:bg-chiya-cream/35 transition-colors">
                    <td className="p-4">
                      <img src={item.image} alt={item.name} className="w-12 h-12 rounded-xl object-cover border border-chiya-ink/20" />
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <p className="font-display font-bold text-chiya-ink">{item.name}</p>
                        {item.popular && (
                          <span className="bg-chiya-pink text-white text-[10px] px-2 py-0.5 rounded-full font-bold uppercase">
                            Popular
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-chiya-ink/60 line-clamp-1 mt-0.5">{item.description}</p>
                    </td>
                    <td className="p-4 text-xs font-display font-bold text-chiya-ink/75 capitalize">
                      {item.categoryId}
                    </td>
                    <td className="p-4 font-display font-black text-chiya-orange">
                      Rs. {item.price}
                    </td>
                    <td className="p-4">
                      <button
                        type="button"
                        onClick={() => handleToggleAvailable(item)}
                        className={`px-3 py-1 rounded-full text-[10px] font-display font-black uppercase border cursor-pointer transition ${
                          isAvailable
                            ? 'bg-green-100 text-green-700 border-green-300'
                            : 'bg-gray-100 text-gray-600 border-gray-300'
                        }`}
                      >
                        {isAvailable ? 'Available' : 'Sold Out'}
                      </button>
                    </td>
                    <td className="p-4">
                      <div className="flex gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition cursor-pointer"
                          title="Edit item"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition cursor-pointer"
                          title="Delete item"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
              {!loading && items.length === 0 && (
                <tr>
                  <td colSpan="6" className="p-8 text-center text-sm font-semibold text-chiya-ink/55">
                    No menu items found. Add your first item above!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="bg-white border-2 border-chiya-ink rounded-3xl p-6 w-full max-w-md shadow-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-chiya-ink/10 pb-3 mb-4">
              <h2 className="text-xl font-display font-black text-chiya-ink">
                {editingItem ? 'Edit Menu Item' : 'Add Menu Item'}
              </h2>
              <button type="button" onClick={() => setIsModalOpen(false)} className="p-1.5 rounded-full hover:bg-black/5 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-display font-bold uppercase text-chiya-ink/70 mb-1">Item Name</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-chiya-ink/20 focus:border-chiya-orange outline-none text-sm font-semibold"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-display font-bold uppercase text-chiya-ink/70 mb-1">Category</label>
                  <select
                    value={form.categoryId}
                    onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-chiya-ink/20 focus:border-chiya-orange outline-none text-sm font-semibold bg-white"
                  >
                    {menuCategories.map((cat) => (
                      <option key={cat.id} value={cat.id}>{cat.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-display font-bold uppercase text-chiya-ink/70 mb-1">Price (Rs.)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-chiya-ink/20 focus:border-chiya-orange outline-none text-sm font-semibold"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-display font-bold uppercase text-chiya-ink/70 mb-1">Description</label>
                <textarea
                  rows="2"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-chiya-ink/20 focus:border-chiya-orange outline-none text-sm resize-none"
                />
              </div>
              <div>
                <label className="block text-xs font-display font-bold uppercase text-chiya-ink/70 mb-1">Image Path / Upload</label>
                <div className="flex gap-2 items-center">
                  <input
                    type="text"
                    value={form.image}
                    onChange={(e) => setForm({ ...form, image: e.target.value })}
                    className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border-2 border-chiya-ink/20 focus:border-chiya-orange outline-none text-sm"
                  />
                  <label className="px-3 py-2.5 rounded-xl border-2 border-chiya-ink bg-chiya-cream hover:bg-chiya-yellow text-xs font-display font-black cursor-pointer inline-flex items-center gap-1 shrink-0">
                    <Upload size={14} /> {uploading ? '...' : 'Upload'}
                    <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                  </label>
                </div>
              </div>
              <div className="flex items-center gap-6 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.popular}
                    onChange={(e) => setForm({ ...form, popular: e.target.checked })}
                  />
                  Popular Badge
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.available}
                    onChange={(e) => setForm({ ...form, available: e.target.checked })}
                  />
                  Available
                </label>
              </div>
              <button type="submit" disabled={saving} className="w-full btn-primary py-3 text-sm justify-center">
                {saving ? 'Saving...' : editingItem ? 'Update Item' : 'Create Item'}
              </button>
            </form>
          </div>
        </div>
      )}
    </AnimatedPage>
  )
}

export default MenuManager
