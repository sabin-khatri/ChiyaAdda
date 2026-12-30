import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Printer, X, Copy, CheckCircle2, Receipt, Utensils } from 'lucide-react'
import { menuItems as staticMenuItems } from '../../data/mockMenu'
import useBodyScrollLock from '../../hooks/useBodyScrollLock'
import useStoreSettings from '../../hooks/useStoreSettings'
import toast from 'react-hot-toast'

const menuPriceByName = new Map(
  staticMenuItems.map((item) => [item.name.toLowerCase(), item.price])
)

function parseOrderLineItems(order) {
  if (Array.isArray(order?.lineItems) && order.lineItems.length > 0) {
    return order.lineItems.map((item) => ({
      name: item.name,
      quantity: Number(item.quantity || 1),
      unitPrice: Number(item.price || 0),
      lineTotal: Number(item.price || 0) * Number(item.quantity || 1),
      optionsText: item.options ? Object.values(item.options).join(', ') : '',
    }))
  }

  return String(order?.items || '')
    .split(/[;,]/)
    .map((segment) => segment.trim())
    .filter(Boolean)
    .map((segment) => {
      const qtyMatch = segment.match(/^(\d+)\s*x\s*(.+)$/i)
      const quantity = qtyMatch ? Number(qtyMatch[1]) : 1
      const rawName = qtyMatch ? qtyMatch[2].trim() : segment
      const optionMatch = rawName.match(/^(.*?)\s*\(([^)]+)\)\s*$/)
      const name = optionMatch ? optionMatch[1].trim() : rawName
      const optionsText = optionMatch ? optionMatch[2].trim() : ''
      const matchedPrice = menuPriceByName.get(name.toLowerCase()) || 0
      return {
        name,
        quantity,
        unitPrice: matchedPrice,
        lineTotal: matchedPrice * quantity,
        optionsText,
      }
    })
}

const paymentLabels = {
  qr: 'Fonepay / QR Scan',
  esewa: 'eSewa Wallet',
  khalti: 'Khalti Wallet',
  cod: 'Cash on Delivery / Counter',
}

const BillReceiptModal = ({ order, onClose, initialMode = 'bill' }) => {
  useBodyScrollLock(Boolean(order))
  const settings = useStoreSettings()
  const [docMode, setDocMode] = useState(initialMode) // 'bill' | 'kot'

  const receipt = useMemo(() => {
    if (!order) return null
    const lineItems = parseOrderLineItems(order)
    const computedItemsSubtotal = lineItems.reduce((sum, item) => sum + item.lineTotal, 0)
    const hasExactSubtotal = typeof order.subtotal === 'number' && order.subtotal > 0
    const deliveryFee = typeof order.deliveryFee === 'number'
      ? order.deliveryFee
      : order.mode === 'delivery'
        ? 120
        : 0
    const discount = Number(order.discount || 0)
    const total = Number(order.total || 0)
    const subtotal = hasExactSubtotal
      ? order.subtotal
      : computedItemsSubtotal > 0
        ? computedItemsSubtotal
        : Math.max(0, total - deliveryFee)
    const tax = typeof order.tax === 'number'
      ? order.tax
      : Math.max(0, total - subtotal + discount - deliveryFee)

    const orderRef = order.id || order.orderRef || 'ORD-RECEIPT'
    const customerName = order.customer || order.customerName || 'Valued Guest'
    const paymentMethod = order.paymentMethod || 'cod'
    const isPaid = order.paymentStatus === 'Paid' || paymentMethod === 'qr' || order.status === 'Completed'
    const dateLabel = order.date || (order.createdAt ? new Date(order.createdAt).toLocaleString('en-US') : new Date().toLocaleString('en-US'))

    return {
      orderRef,
      customerName,
      phone: order.phone || '',
      address: order.address || '',
      tableNumber: order.tableNumber || '',
      paymentRef: order.paymentRef || '',
      mode: order.mode || 'pickup',
      status: order.status || 'Pending',
      notes: order.notes || '',
      appliedPromo: order.appliedPromo || '',
      paymentMethod,
      paymentLabel: paymentLabels[paymentMethod] || paymentMethod.toUpperCase(),
      isPaid,
      dateLabel,
      lineItems,
      subtotal,
      discount,
      deliveryFee,
      tax,
      total,
    }
  }, [order])

  if (!order || !receipt) return null

  const handlePrint = () => {
    window.print()
  }

  const handleCopyText = async () => {
    const lines = [
      '=== CHIYA GHAR RECEIPT ===',
      `Bill / Order Ref: ${receipt.orderRef}`,
      `Date: ${receipt.dateLabel}`,
      `Customer: ${receipt.customerName}${receipt.phone ? ` (${receipt.phone})` : ''}`,
      `Mode: ${receipt.mode === 'delivery' ? 'Delivery' : 'Store Pickup'}`,
      `Payment: ${receipt.paymentLabel} [${receipt.isPaid ? 'PAID' : 'PAYABLE'}]`,
      '--------------------------',
      ...receipt.lineItems.map((item) =>
        `${item.quantity}x ${item.name}${item.optionsText ? ` (${item.optionsText})` : ''}${item.lineTotal ? ` - Rs. ${item.lineTotal}` : ''}`
      ),
      '--------------------------',
      `Subtotal: Rs. ${receipt.subtotal}`,
      ...(receipt.discount > 0 ? [`Discount${receipt.appliedPromo ? ` (${receipt.appliedPromo})` : ''}: -Rs. ${receipt.discount}`] : []),
      ...(receipt.deliveryFee > 0 ? [`Delivery Fee: Rs. ${receipt.deliveryFee}`] : []),
      `Tax (10%): Rs. ${receipt.tax}`,
      `GRAND TOTAL: Rs. ${receipt.total}`,
      'Thank you for visiting Chiya Ghar!',
    ]
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      toast.success('Bill summary copied!')
    } catch {
      toast.error('Could not copy to clipboard.')
    }
  }

  return createPortal(
    <div
      id="chiya-bill-print-portal"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto print:static print:inset-auto print:bg-white print:p-0 print:block"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white text-[#1A1523] border-2 border-[#1A1523] rounded-3xl shadow-2xl overflow-hidden my-auto print:border-0 print:rounded-none print:shadow-none print:max-w-none print:w-full"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Action Bar (hidden when printing) */}
        <div className="flex items-center justify-between gap-2 px-5 py-3.5 bg-chiya-cream border-b-2 border-[#1A1523]/15 print:hidden">
          <div className="flex items-center gap-1.5 bg-white border border-[#1A1523]/20 rounded-full p-1">
            <button
              type="button"
              onClick={() => setDocMode('bill')}
              className={`px-3 py-1 rounded-full text-xs font-display font-black inline-flex items-center gap-1 cursor-pointer transition ${
                docMode === 'bill' ? 'bg-chiya-orange text-white' : 'text-[#1A1523]/70 hover:text-[#1A1523]'
              }`}
            >
              <Receipt size={13} /> Bill
            </button>
            <button
              type="button"
              onClick={() => setDocMode('kot')}
              className={`px-3 py-1 rounded-full text-xs font-display font-black inline-flex items-center gap-1 cursor-pointer transition ${
                docMode === 'kot' ? 'bg-[#1A1523] text-white' : 'text-[#1A1523]/70 hover:text-[#1A1523]'
              }`}
            >
              <Utensils size={13} /> KOT (58mm)
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-black/5 text-[#1A1523] transition cursor-pointer"
            aria-label="Close bill preview"
          >
            <X size={18} />
          </button>
        </div>

        {/* Printable Sheet: KOT Thermal Mode OR Customer Bill Mode */}
        {docMode === 'kot' ? (
          <div className="p-5 font-mono text-xs text-[#1A1523] bg-white max-w-[300px] mx-auto print:max-w-[58mm] print:p-2">
            <div className="text-center border-b-2 border-dashed border-[#1A1523] pb-3">
              <p className="text-sm font-black uppercase tracking-widest">*** KITCHEN ORDER (KOT) ***</p>
              <p className="font-display font-black text-xl mt-1">{receipt.orderRef}</p>
              <p className="text-[11px] font-bold uppercase mt-1 px-2 py-0.5 border border-[#1A1523] inline-block">
                {receipt.mode}{receipt.tableNumber ? ` • TABLE ${receipt.tableNumber}` : ''}
              </p>
              <p className="text-[10px] text-[#1A1523]/70 mt-1">{receipt.dateLabel}</p>
            </div>

            <div className="py-3 border-b-2 border-dashed border-[#1A1523] space-y-2.5">
              {receipt.lineItems.map((item, idx) => (
                <div key={idx} className="border-b border-[#1A1523]/15 pb-2 last:border-0 last:pb-0">
                  <div className="flex items-start gap-2 text-sm font-black">
                    <span className="px-1.5 py-0.5 bg-[#1A1523] text-white print:bg-transparent print:text-black print:border print:border-black rounded text-xs">
                      {item.quantity}x
                    </span>
                    <span className="leading-tight">{item.name}</span>
                  </div>
                  {item.optionsText && (
                    <p className="text-[11px] font-bold text-[#1A1523]/80 pl-8 mt-0.5">
                      → {item.optionsText}
                    </p>
                  )}
                </div>
              ))}
            </div>

            {receipt.notes && (
              <div className="py-3 border-b-2 border-dashed border-[#1A1523]">
                <p className="text-[11px] font-black uppercase">SPECIAL NOTE:</p>
                <p className="text-xs font-bold mt-0.5">{receipt.notes}</p>
              </div>
            )}

            <div className="pt-3 text-center text-[10px] font-bold">
              <p>Guest: {receipt.customerName}</p>
              <p className="mt-0.5">--- PREPARE FRESH ---</p>
            </div>
          </div>
        ) : (
        <div className="p-6 sm:p-7 font-mono text-xs text-[#1A1523] bg-white print:p-4">
          {/* Brand Header */}
          <div className="text-center border-b-2 border-dashed border-[#1A1523]/30 pb-4">
            <p className="font-display font-black text-2xl tracking-tight text-[#1A1523]">
              ☕ {settings.shopName || 'CHIYA GHAR BELBARI'}
            </p>
            <p className="text-[11px] font-sans font-semibold text-[#1A1523]/75 mt-1">
              {settings.address}
            </p>
            <p className="text-[11px] font-sans text-[#1A1523]/70">
              Tel: {settings.phone} | {settings.email}
            </p>
            {settings.panNumber && (
              <p className="text-[10px] font-bold text-[#1A1523]/75 mt-0.5">
                PAN / VAT No: {settings.panNumber}
              </p>
            )}
            <div className="inline-flex items-center gap-1.5 mt-2.5 px-3 py-0.5 rounded-full border border-[#1A1523] text-[10px] font-bold uppercase tracking-widest">
              <span>{receipt.isPaid ? 'PAID TAX INVOICE' : 'CUSTOMER ORDER BILL'}</span>
            </div>
          </div>

          {/* Order Meta */}
          <div className="py-4 border-b-2 border-dashed border-[#1A1523]/30 space-y-1.5">
            <div className="flex justify-between">
              <span className="text-[#1A1523]/60">Bill / Order Ref:</span>
              <span className="font-bold">{receipt.orderRef}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[#1A1523]/60">Date & Time:</span>
              <span className="text-right">{receipt.dateLabel}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[#1A1523]/60">Customer:</span>
              <span className="font-bold text-right">{receipt.customerName}</span>
            </div>
            {receipt.phone && (
              <div className="flex justify-between">
                <span className="text-[#1A1523]/60">Phone:</span>
                <span>{receipt.phone}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[#1A1523]/60">Service Mode:</span>
              <span className="uppercase font-bold">
                {receipt.mode}{receipt.tableNumber ? ` (Table ${receipt.tableNumber})` : ''}
              </span>
            </div>
            {receipt.mode === 'delivery' && receipt.address && (
              <div className="flex justify-between gap-4">
                <span className="text-[#1A1523]/60 shrink-0">Delivery To:</span>
                <span className="text-right">{receipt.address}</span>
              </div>
            )}
            <div className="flex justify-between items-center pt-1">
              <span className="text-[#1A1523]/60">Payment:</span>
              <span className="font-bold flex items-center gap-1">
                {receipt.isPaid && <CheckCircle2 size={12} className="text-green-600 print:text-black" />}
                {receipt.paymentLabel} ({receipt.isPaid ? 'PAID' : 'DUE'})
              </span>
            </div>
            {receipt.paymentRef && (
              <div className="flex justify-between">
                <span className="text-[#1A1523]/60">Txn Ref:</span>
                <span className="font-bold">{receipt.paymentRef}</span>
              </div>
            )}
          </div>

          {/* Itemized Table */}
          <div className="py-4 border-b-2 border-dashed border-[#1A1523]/30">
            <div className="grid grid-cols-12 text-[10px] font-bold uppercase tracking-wider text-[#1A1523]/60 pb-2 border-b border-[#1A1523]/15">
              <span className="col-span-2">Qty</span>
              <span className="col-span-7">Item</span>
              <span className="col-span-3 text-right">Amt</span>
            </div>
            <div className="divide-y divide-[#1A1523]/10">
              {receipt.lineItems.map((item, idx) => (
                <div key={idx} className="grid grid-cols-12 py-2 items-start gap-1">
                  <span className="col-span-2 font-bold">{item.quantity}x</span>
                  <div className="col-span-7">
                    <p className="font-semibold leading-snug">{item.name}</p>
                    {item.optionsText && (
                      <p className="text-[10px] text-[#1A1523]/60 leading-tight mt-0.5">
                        {item.optionsText}
                      </p>
                    )}
                  </div>
                  <span className="col-span-3 text-right font-semibold">
                    {item.lineTotal > 0 ? `Rs. ${item.lineTotal}` : '—'}
                  </span>
                </div>
              ))}
            </div>
            {receipt.notes && (
              <p className="mt-2 pt-2 border-t border-[#1A1523]/10 text-[11px] text-[#1A1523]/75">
                <span className="font-bold">Note:</span> {receipt.notes}
              </p>
            )}
          </div>

          {/* Totals */}
          <div className="py-4 border-b-2 border-dashed border-[#1A1523]/30 space-y-1.5">
            <div className="flex justify-between">
              <span className="text-[#1A1523]/70">Subtotal</span>
              <span>Rs. {receipt.subtotal}</span>
            </div>
            {receipt.discount > 0 && (
              <div className="flex justify-between text-green-700 print:text-black">
                <span>Discount {receipt.appliedPromo ? `(${receipt.appliedPromo})` : ''}</span>
                <span>- Rs. {receipt.discount}</span>
              </div>
            )}
            {receipt.deliveryFee > 0 && (
              <div className="flex justify-between">
                <span className="text-[#1A1523]/70">Delivery Charge</span>
                <span>Rs. {receipt.deliveryFee}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[#1A1523]/70">Service Tax (10%)</span>
              <span>Rs. {receipt.tax}</span>
            </div>
            <div className="flex justify-between items-center pt-2 mt-2 border-t border-[#1A1523] text-sm font-black">
              <span>GRAND TOTAL</span>
              <span>Rs. {receipt.total}</span>
            </div>
          </div>

          {/* Receipt Footer */}
          <div className="pt-4 text-center space-y-1">
            <p className="font-sans font-bold text-xs">Thank you! We hope to see you again at Chiya Ghar. ☕</p>
            <p className="text-[10px] text-[#1A1523]/60">
              Status: {receipt.status} • Printed on {new Date().toLocaleDateString('en-US')}
            </p>
          </div>
        </div>
        )}

        {/* Bottom Print Actions (hidden when printing) */}
        <div className="px-6 py-4 bg-chiya-cream border-t-2 border-[#1A1523]/15 flex flex-wrap gap-3 print:hidden">
          <button
            type="button"
            onClick={handlePrint}
            className="flex-1 btn-primary py-2.5 px-4 text-xs justify-center"
          >
            <Printer size={15} /> {docMode === 'kot' ? 'Print Kitchen KOT (58mm)' : 'Print / Save PDF Bill'}
          </button>
          <button
            type="button"
            onClick={handleCopyText}
            className="btn-outline py-2.5 px-4 text-xs justify-center"
          >
            <Copy size={15} /> Copy
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}

export default BillReceiptModal
