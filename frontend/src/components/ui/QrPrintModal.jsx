import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import QRCode from 'qrcode'
import { Download, Printer, X, QrCode } from 'lucide-react'
import useBodyScrollLock from '../../hooks/useBodyScrollLock'

const QrPrintModal = ({ tableId, shopName = 'Chiya-Ghar Belbari', onClose }) => {
  useBodyScrollLock(Boolean(tableId))
  const [qrDataUrl, setQrDataUrl] = useState('')
  const targetUrl = tableId ? `${window.location.origin}/menu?table=${encodeURIComponent(tableId)}` : ''

  useEffect(() => {
    if (!targetUrl) return
    QRCode.toDataURL(targetUrl, {
      width: 420,
      margin: 2,
      color: { dark: '#1A1523', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''))
  }, [targetUrl])

  if (!tableId) return null

  const handleDownload = () => {
    if (!qrDataUrl) return
    const a = document.createElement('a')
    a.href = qrDataUrl
    a.download = `chiyaghar-table-${tableId}-qr.png`
    a.click()
  }

  return createPortal(
    <div
      id="chiya-bill-print-portal"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto print:static print:bg-white print:p-0 print:block"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-white text-[#1A1523] border-2 border-[#1A1523] rounded-3xl shadow-2xl overflow-hidden print:border-2 print:shadow-none print:mx-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 bg-chiya-cream border-b-2 border-[#1A1523]/15 print:hidden">
          <div className="flex items-center gap-2 font-display font-black text-sm">
            <QrCode size={18} className="text-chiya-orange" />
            <span>Printable Table QR Card</span>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-full hover:bg-black/5 cursor-pointer">
            <X size={18} />
          </button>
        </div>

        <div className="p-8 text-center space-y-4 bg-white">
          <div className="inline-block px-3 py-1 rounded-full bg-chiya-orange/10 border border-chiya-orange/40 text-chiya-orange text-[11px] font-display font-black uppercase tracking-widest">
            ☕ {shopName}
          </div>
          <h2 className="text-2xl font-display font-black text-[#1A1523]">
            Scan to Order
          </h2>
          <p className="text-xs font-bold text-[#1A1523]/70">
            Order fresh chiya & momos straight from your seat
          </p>

          <div className="mx-auto w-56 h-56 p-3 rounded-3xl border-4 border-[#1A1523] bg-white flex items-center justify-center">
            {qrDataUrl ? (
              <img src={qrDataUrl} alt={`Table ${tableId} QR Code`} className="w-full h-full object-contain" />
            ) : (
              <span className="text-xs font-bold text-gray-400">Generating QR...</span>
            )}
          </div>

          <div className="inline-block px-5 py-2 rounded-2xl bg-[#1A1523] text-white font-display font-black text-lg tracking-wider">
            TABLE {tableId}
          </div>
          <p className="text-[10px] font-mono text-[#1A1523]/55 break-all">{targetUrl}</p>
        </div>

        <div className="px-5 py-4 bg-chiya-cream border-t-2 border-[#1A1523]/15 flex gap-3 print:hidden">
          <button type="button" onClick={() => window.print()} className="flex-1 btn-primary py-2.5 text-xs justify-center">
            <Printer size={15} /> Print Card
          </button>
          <button type="button" onClick={handleDownload} className="btn-outline py-2.5 px-4 text-xs justify-center">
            <Download size={15} /> PNG
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}

export default QrPrintModal
