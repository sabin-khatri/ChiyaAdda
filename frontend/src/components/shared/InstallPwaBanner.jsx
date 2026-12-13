import { useEffect, useState } from 'react'
import { Download, X } from 'lucide-react'
import { useT } from '../../data/translations'

const InstallPwaBanner = () => {
  const t = useT()
  const [deferredPrompt, setDeferredPrompt] = useState(null)
  const [dismissed, setDismissed] = useState(() => sessionStorage.getItem('chiya_pwa_dismissed') === '1')

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault()
      setDeferredPrompt(e)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  if (!deferredPrompt || dismissed) return null

  const handleInstall = async () => {
    deferredPrompt.prompt()
    await deferredPrompt.userChoice
    setDeferredPrompt(null)
  }

  const handleDismiss = () => {
    sessionStorage.setItem('chiya_pwa_dismissed', '1')
    setDismissed(true)
  }

  return (
    <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-sm z-40 bg-chiya-ink text-white border-2 border-white/20 rounded-2xl p-3.5 shadow-2xl flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <img src="/images/logo.png" alt="" className="w-9 h-9 rounded-xl bg-white p-1 shrink-0" />
        <div className="min-w-0">
          <p className="font-display font-black text-xs truncate">{t.pwa.title}</p>
          <p className="text-[11px] text-white/70 truncate">{t.pwa.subtitle}</p>
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={handleInstall}
          className="px-3 py-1.5 rounded-full bg-chiya-orange hover:bg-chiya-pink text-white text-xs font-display font-black inline-flex items-center gap-1 cursor-pointer transition"
        >
          <Download size={12} /> {t.pwa.install}
        </button>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss install banner"
          className="p-1.5 rounded-full hover:bg-white/10 text-white/70 cursor-pointer"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  )
}

export default InstallPwaBanner
