import { useEffect, useState } from 'react'
import { Copy, KeyRound, Printer, QrCode, Save, Store, Upload, Users, Trash2, Plus } from 'lucide-react'
import AnimatedPage from '../../components/layout/AnimatedPage'
import QrPrintModal from '../../components/ui/QrPrintModal'
import useStoreSettings, { notifySettingsUpdated } from '../../hooks/useStoreSettings'
import { changeAdminPassword, createAdminStaff, deleteAdminStaff, getAdminStaff, updateAdminSettings, uploadAdminImage } from '../../lib/api'
import toast from 'react-hot-toast'

const USE_MOCK = import.meta.env.VITE_USE_MOCK_API !== 'false'

const tables = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6']

const AdminSettings = () => {
  const storeSettings = useStoreSettings()
  const [draft, setDraft] = useState({})
  const form = { ...storeSettings, ...draft }
  const setForm = (next) => setDraft(next)
  const [savingSettings, setSavingSettings] = useState(false)
  const [uploadingQr, setUploadingQr] = useState(false)
  const [qrModalTable, setQrModalTable] = useState('')
  const [customTableInput, setCustomTableInput] = useState('')

  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [savingPassword, setSavingPassword] = useState(false)
  const [staffList, setStaffList] = useState([])
  const [staffForm, setStaffForm] = useState({ username: '', displayName: '', role: 'kitchen', password: '' })

  useEffect(() => {
    if (USE_MOCK) return
    getAdminStaff().then(setStaffList).catch(() => {})
  }, [])

  const handleAddStaff = async (e) => {
    e.preventDefault()
    if (USE_MOCK) return toast('Connect backend to add staff logins.')
    try {
      const created = await createAdminStaff(staffForm)
      setStaffList((curr) => [...curr, created])
      setStaffForm({ username: '', displayName: '', role: 'kitchen', password: '' })
      toast.success(`Added ${created.role} login: ${created.username}`)
    } catch (err) {
      toast.error(err.message || 'Could not create staff login.')
    }
  }

  const handleQrFileUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingQr(true)
    try {
      const res = await uploadAdminImage(file)
      setForm({ ...form, qrImageUrl: res.url })
      toast.success('QR image uploaded!')
    } catch (error) {
      toast.error(error.message || 'Could not upload QR image.')
    } finally {
      setUploadingQr(false)
    }
  }

  const handleSaveSettings = async (e) => {
    e.preventDefault()
    if (USE_MOCK) {
      notifySettingsUpdated(form)
      toast.success('Settings updated for preview!')
      return
    }
    setSavingSettings(true)
    try {
      const updated = await updateAdminSettings({
        ...form,
        deliveryFee: Number(form.deliveryFee || 0),
      })
      notifySettingsUpdated(updated)
      setDraft({})
      toast.success('Belbari store settings saved!')
    } catch (error) {
      toast.error(error.message || 'Could not save settings.')
    } finally {
      setSavingSettings(false)
    }
  }

  const handlePasswordChange = async (e) => {
    e.preventDefault()
    if (passwords.newPassword !== passwords.confirmPassword) {
      toast.error('New password and confirmation do not match.')
      return
    }
    if (passwords.newPassword.length < 6) {
      toast.error('New password must be at least 6 characters.')
      return
    }
    if (USE_MOCK) {
      toast.error('Connect the live backend to change admin password.')
      return
    }
    setSavingPassword(true)
    try {
      const res = await changeAdminPassword({
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      })
      toast.success(res.message || 'Password updated!')
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' })
    } catch (error) {
      toast.error(error.message || 'Could not update password.')
    } finally {
      setSavingPassword(false)
    }
  }

  const copyTableLink = async (tableId) => {
    const url = `${window.location.origin}/menu?table=${tableId}`
    try {
      await navigator.clipboard.writeText(url)
      toast.success(`Copied Table ${tableId} QR ordering link!`)
    } catch {
      toast.error('Could not copy link.')
    }
  }

  return (
    <AnimatedPage className="space-y-8 p-1">
      <div className="border-b-2 border-chiya-ink/10 pb-6">
        <h1 className="text-3xl font-display font-black text-chiya-ink">⚙️ Store & Handover Settings</h1>
        <p className="text-sm font-sans font-medium text-chiya-ink/65 mt-1">
          Configure Chiya Ghar Belbari contact info, billing PAN, local delivery fee, Fonepay QR, and admin password.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* Store Profile & Billing Form */}
        <form
          onSubmit={handleSaveSettings}
          className="lg:col-span-2 bg-white border-2 border-chiya-ink rounded-[2rem] p-6 sm:p-8 shadow-[6px_6px_0px_0px_var(--color-ink)] space-y-5"
        >
          <h2 className="text-xl font-display font-black text-chiya-ink flex items-center gap-2 border-b border-chiya-ink/10 pb-3">
            <Store size={20} className="text-chiya-orange" /> Belbari Shop & Bill Details
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-display font-bold uppercase text-chiya-ink/70 mb-1">Shop Name</label>
              <input
                type="text"
                value={form.shopName || ''}
                onChange={(e) => setForm({ ...form, shopName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-chiya-ink/20 focus:border-chiya-orange outline-none text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-display font-bold uppercase text-chiya-ink/70 mb-1">PAN / VAT Number (Shown on Bill)</label>
              <input
                type="text"
                value={form.panNumber || ''}
                onChange={(e) => setForm({ ...form, panNumber: e.target.value })}
                placeholder="e.g. 601234567"
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-chiya-ink/20 focus:border-chiya-orange outline-none text-sm font-semibold"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-display font-bold uppercase text-chiya-ink/70 mb-1">Belbari Address</label>
            <input
              type="text"
              value={form.address || ''}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border-2 border-chiya-ink/20 focus:border-chiya-orange outline-none text-sm font-semibold"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-display font-bold uppercase text-chiya-ink/70 mb-1">Primary Phone</label>
              <input
                type="text"
                value={form.phone || ''}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-chiya-ink/20 focus:border-chiya-orange outline-none text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-display font-bold uppercase text-chiya-ink/70 mb-1">Alt Phone</label>
              <input
                type="text"
                value={form.phoneAlt || ''}
                onChange={(e) => setForm({ ...form, phoneAlt: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-chiya-ink/20 focus:border-chiya-orange outline-none text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-display font-bold uppercase text-chiya-ink/70 mb-1">Email</label>
              <input
                type="email"
                value={form.email || ''}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-chiya-ink/20 focus:border-chiya-orange outline-none text-sm font-semibold"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-display font-bold uppercase text-chiya-ink/70 mb-1">Weekday Hours</label>
              <input
                type="text"
                value={form.hoursWeekday || ''}
                onChange={(e) => setForm({ ...form, hoursWeekday: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-chiya-ink/20 focus:border-chiya-orange outline-none text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-display font-bold uppercase text-chiya-ink/70 mb-1">Weekend Hours</label>
              <input
                type="text"
                value={form.hoursWeekend || ''}
                onChange={(e) => setForm({ ...form, hoursWeekend: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-chiya-ink/20 focus:border-chiya-orange outline-none text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-display font-bold uppercase text-chiya-ink/70 mb-1">Delivery Fee (Rs.)</label>
              <input
                type="number"
                min="0"
                value={form.deliveryFee ?? 50}
                onChange={(e) => setForm({ ...form, deliveryFee: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-chiya-ink/20 focus:border-chiya-orange outline-none text-sm font-semibold"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-chiya-ink/10 space-y-4">
            <h3 className="text-sm font-display font-black uppercase text-chiya-ink flex items-center gap-2">
              <QrCode size={16} className="text-chiya-orange" /> Fonepay / eSewa QR Checkout Settings
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-display font-bold uppercase text-chiya-ink/70 mb-1">QR Merchant Name</label>
                <input
                  type="text"
                  value={form.qrMerchantName || ''}
                  onChange={(e) => setForm({ ...form, qrMerchantName: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-chiya-ink/20 focus:border-chiya-orange outline-none text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-display font-bold uppercase text-chiya-ink/70 mb-1">QR Image Path / Upload</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={form.qrImageUrl || ''}
                    onChange={(e) => setForm({ ...form, qrImageUrl: e.target.value })}
                    placeholder="/images/fonepay-qr.png or https://..."
                    className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border-2 border-chiya-ink/20 focus:border-chiya-orange outline-none text-sm font-semibold"
                  />
                  <label className="px-3 py-2.5 rounded-xl border-2 border-chiya-ink bg-chiya-cream hover:bg-chiya-yellow text-xs font-display font-black cursor-pointer inline-flex items-center gap-1 shrink-0">
                    <Upload size={14} /> {uploadingQr ? '...' : 'Upload'}
                    <input type="file" accept="image/*" onChange={handleQrFileUpload} className="hidden" />
                  </label>
                </div>
              </div>
            </div>
            <div>
              <label className="block text-xs font-display font-bold uppercase text-chiya-ink/70 mb-1">Checkout QR Instructions</label>
              <input
                type="text"
                value={form.qrNote || ''}
                onChange={(e) => setForm({ ...form, qrNote: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-chiya-ink/20 focus:border-chiya-orange outline-none text-sm font-semibold"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-chiya-ink/10">
              <div>
                <label className="block text-xs font-display font-bold uppercase text-chiya-ink/70 mb-1">Stamps for Free Cup</label>
                <input
                  type="number"
                  min="3"
                  max="20"
                  value={form.stampsForFreeCup ?? 9}
                  onChange={(e) => setForm({ ...form, stampsForFreeCup: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-chiya-ink/20 focus:border-chiya-orange outline-none text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-display font-bold uppercase text-chiya-ink/70 mb-1">Free Cup Value (Rs.)</label>
                <input
                  type="number"
                  min="50"
                  value={form.freeCupValue ?? 120}
                  onChange={(e) => setForm({ ...form, freeCupValue: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-chiya-ink/20 focus:border-chiya-orange outline-none text-sm font-semibold"
                />
              </div>
              <div className="flex flex-col justify-center gap-1.5 pt-2">
                <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.esewaEnabled !== false}
                    onChange={(e) => setForm({ ...form, esewaEnabled: e.target.checked })}
                  />
                  Enable eSewa Pay
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.khaltiEnabled !== false}
                    onChange={(e) => setForm({ ...form, khaltiEnabled: e.target.checked })}
                  />
                  Enable Khalti Pay
                </label>
              </div>
            </div>
          </div>

          <button type="submit" disabled={savingSettings} className="btn-primary py-3 px-6 text-sm">
            <Save size={16} /> {savingSettings ? 'Saving...' : 'Save Store Settings'}
          </button>
        </form>

        {/* Right column: Password & Table QR Links */}
        <div className="space-y-6">
          <form
            onSubmit={handlePasswordChange}
            className="bg-white border-2 border-chiya-ink rounded-[2rem] p-6 shadow-[6px_6px_0px_0px_var(--color-ink)] space-y-4"
          >
            <h2 className="text-lg font-display font-black text-chiya-ink flex items-center gap-2">
              <KeyRound size={18} className="text-chiya-orange" /> Change Admin Password
            </h2>
            <div>
              <label className="block text-xs font-bold text-chiya-ink/70 mb-1">Current Password</label>
              <input
                type="password"
                required
                value={passwords.currentPassword}
                onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-chiya-ink/20 focus:border-chiya-orange outline-none text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-chiya-ink/70 mb-1">New Password (min 6 chars)</label>
              <input
                type="password"
                required
                minLength={6}
                value={passwords.newPassword}
                onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-chiya-ink/20 focus:border-chiya-orange outline-none text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-chiya-ink/70 mb-1">Confirm New Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={passwords.confirmPassword}
                onChange={(e) => setPasswords({ ...passwords, confirmPassword: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-chiya-ink/20 focus:border-chiya-orange outline-none text-sm"
              />
            </div>
            <button type="submit" disabled={savingPassword} className="w-full btn-outline py-2.5 text-xs justify-center">
              {savingPassword ? 'Updating...' : 'Update Password'}
            </button>
          </form>

          <div className="bg-white border-2 border-chiya-ink rounded-[2rem] p-6 shadow-[6px_6px_0px_0px_var(--color-ink)] space-y-3">
            <h2 className="text-lg font-display font-black text-chiya-ink flex items-center gap-2">
              <QrCode size={18} className="text-chiya-orange" /> Printable Table QR Cards
            </h2>
            <p className="text-xs text-chiya-ink/65">
              Print or download PNG QR tent cards for tables in Belbari so guests can scan & order straight from their seat:
            </p>
            <div className="space-y-2">
              {tables.map((t) => (
                <div key={t} className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border-2 border-chiya-ink/15 bg-chiya-cream/60">
                  <span className="text-xs font-display font-black">Table {t}</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setQrModalTable(t)}
                      className="px-2.5 py-1 rounded-lg bg-chiya-ink text-white hover:bg-chiya-orange text-[11px] font-display font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Printer size={11} /> Print QR
                    </button>
                    <button
                      type="button"
                      onClick={() => copyTableLink(t)}
                      className="p-1.5 rounded-lg border border-chiya-ink/25 bg-white hover:bg-chiya-yellow text-chiya-ink cursor-pointer"
                      title="Copy Link"
                    >
                      <Copy size={11} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex gap-2 pt-2">
              <input
                type="text"
                value={customTableInput}
                onChange={(e) => setCustomTableInput(e.target.value)}
                placeholder="Custom table (e.g. T7, Patio)"
                className="flex-1 min-w-0 px-3 py-2 rounded-xl border-2 border-chiya-ink/20 text-xs font-semibold"
              />
              <button
                type="button"
                onClick={() => customTableInput.trim() && setQrModalTable(customTableInput.trim())}
                className="px-3 py-2 rounded-xl border-2 border-chiya-ink bg-chiya-yellow text-xs font-display font-black cursor-pointer"
              >
                Generate
              </button>
            </div>
          </div>

          <div className="bg-white border-2 border-chiya-ink rounded-[2rem] p-6 shadow-[6px_6px_0px_0px_var(--color-ink)] space-y-4">
            <h2 className="text-lg font-display font-black text-chiya-ink flex items-center gap-2">
              <Users size={18} className="text-chiya-orange" /> Staff Accounts &amp; Roles
            </h2>
            <p className="text-xs text-chiya-ink/65">
              Give kitchen or cashier staff separate logins (kitchen staff only see KDS, Orders &amp; Stock).
            </p>
            <form onSubmit={handleAddStaff} className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  placeholder="Username"
                  value={staffForm.username}
                  onChange={(e) => setStaffForm({ ...staffForm, username: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-chiya-ink/20 text-xs font-semibold"
                />
                <select
                  value={staffForm.role}
                  onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-chiya-ink/20 text-xs font-bold bg-white"
                >
                  <option value="kitchen">Kitchen Staff</option>
                  <option value="cashier">Cashier</option>
                  <option value="owner">Co-Owner</option>
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Password (6+ chars)"
                  value={staffForm.password}
                  onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-chiya-ink/20 text-xs font-semibold"
                />
                <button type="submit" className="px-3 py-2 rounded-xl border-2 border-chiya-ink bg-chiya-orange text-white text-xs font-black inline-flex items-center gap-1 cursor-pointer">
                  <Plus size={13} /> Add
                </button>
              </div>
            </form>
            <div className="space-y-2">
              {staffList.map((s) => (
                <div key={s._id} className="flex items-center justify-between px-3 py-2 rounded-xl bg-chiya-cream/60 border border-chiya-ink/10 text-xs">
                  <div>
                    <span className="font-display font-black">{s.username}</span>
                    <span className="ml-2 px-2 py-0.5 rounded-full bg-white border border-chiya-ink/20 text-[10px] font-bold uppercase">{s.role || 'owner'}</span>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await deleteAdminStaff(s._id)
                        setStaffList((curr) => curr.filter((x) => x._id !== s._id))
                        toast.success('Staff removed.')
                      } catch (err) {
                        toast.error(err.message || 'Cannot remove.')
                      }
                    }}
                    className="p-1 text-red-500 hover:bg-red-50 rounded cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      {qrModalTable && (
        <QrPrintModal
          tableId={qrModalTable}
          shopName={form.shopName || 'Chiya-Ghar Belbari'}
          onClose={() => setQrModalTable('')}
        />
      )}
    </AnimatedPage>
  )
}

export default AdminSettings
