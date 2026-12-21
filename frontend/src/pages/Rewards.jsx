/* eslint-disable no-unused-vars */
import React, { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, useAnimation, useReducedMotion } from 'framer-motion'
import { Gift, Sparkles, Trophy, Lock, Image, Download, Sliders, Star, Coffee, RotateCcw, Search } from 'lucide-react'
import AnimatedPage from '../components/layout/AnimatedPage'
import useCartStore from '../store/cartStore'
import useDocumentTitle from '../hooks/useDocumentTitle'
import { useT } from '../data/translations'
import { getCustomerLoyalty, getMenu, spinCustomerWheel, validatePromoCode } from '../lib/api'
import { menuItems as mockMenuItems } from '../data/mockMenu'
import toast from 'react-hot-toast'

const Rewards = () => {
  useDocumentTitle('Chiya Rewards')
  const t = useT()
  const navigate = useNavigate()
  const applyPromoDetails = useCartStore(state => state.applyPromoDetails)
  const applyPromoCode = useCartStore(state => state.applyPromoCode)
  const addItem = useCartStore(state => state.addItem)
  const shouldReduce = useReducedMotion()
  const controls = useAnimation()

  const [loyaltyPhone, setLoyaltyPhone] = useState(() => localStorage.getItem('chiya_loyalty_phone') || '')
  const [loyaltyData, setLoyaltyData] = useState(null)
  const [loadingLoyalty, setLoadingLoyalty] = useState(false)
  const [catalog, setCatalog] = useState(mockMenuItems)

  useEffect(() => {
    getMenu().then(setCatalog).catch(() => {})
  }, [])

  const fetchLoyalty = async (phoneToCheck) => {
    const clean = String(phoneToCheck || '').trim()
    if (!/^\d{10}$/.test(clean)) {
      toast.error('Enter a valid 10-digit phone number.')
      return
    }
    localStorage.setItem('chiya_loyalty_phone', clean)
    setLoadingLoyalty(true)
    try {
      const data = await getCustomerLoyalty(clean)
      setLoyaltyData(data)
      if (data.nextSpinAt) {
        localStorage.setItem('chiya_last_spin', String(new Date(data.nextSpinAt).getTime() - 24 * 60 * 60 * 1000))
      }
    } catch (err) {
      toast.error(err.message || 'Could not load loyalty card.')
    } finally {
      setLoadingLoyalty(false)
    }
  }

  const handleReorder = (order) => {
    const lineItems = Array.isArray(order.lineItems) && order.lineItems.length > 0
      ? order.lineItems
      : []
    if (lineItems.length > 0) {
      lineItems.forEach((it) => {
        const matched = catalog.find((m) => m.id === it.id || m.name.toLowerCase() === String(it.name || '').toLowerCase())
        addItem({
          id: it.id || matched?.id || Date.now(),
          name: it.name,
          price: Number(it.price || matched?.price || 120),
          image: matched?.image || '/images/masala-chiya.webp',
          options: it.options || undefined,
        }, it.quantity || 1)
      })
      toast.success('Order items added back to cart!', { icon: '🍵' })
      navigate('/cart')
      return
    }
    toast('Items copied — browse menu to customize.', { icon: '🍵' })
    navigate('/menu')
  }
  
  const [spinning, setSpinning] = useState(false)
  const [prize, setPrize] = useState(null)
  const [promoCode, setPromoCode] = useState('')
  const [hasSpun, setHasSpun] = useState(false)
  
  // Cooldown & Daily Limit state
  const [spinLimitReached, setSpinLimitReached] = useState(false)
  const [timeRemaining, setTimeRemaining] = useState('')

  const sectors = [
    { text: '10% OFF', code: '10_OFF', color: 'bg-chiya-orange text-white' },
    { text: 'TRY AGAIN', code: null, color: 'bg-chiya-ink text-chiya-cream' },
    { text: '15% OFF', code: 'CHIYA_LOVE', color: 'bg-chiya-pink text-white' },
    { text: 'TRY AGAIN', code: null, color: 'bg-chiya-ink text-chiya-cream' },
    { text: '20% OFF', code: 'FREE_MOMO', color: 'bg-chiya-yellow text-chiya-ink' },
    { text: 'TRY AGAIN', code: null, color: 'bg-chiya-ink text-chiya-cream' }
  ]

  // Meme Card Creator state
  const [selectedTea, setSelectedTea] = useState('Classic Masala Chiya')
  const [memeQuote, setMemeQuote] = useState('Chiya over code, always.')
  const [cardGradient, setCardGradient] = useState('bg-gradient-to-br from-chiya-orange to-chiya-pink')
  const [stats, setStats] = useState({
    caffeine: 85,
    sweetness: 60,
    spicy: 75,
    vibes: 95
  })
  
  const cardRef = useRef(null)

  // Check 24-hour limit on load and update countdown
  useEffect(() => {
    const checkLimit = () => {
      const lastSpin = localStorage.getItem('chiya_last_spin')
      if (lastSpin) {
        const timePassed = Date.now() - parseInt(lastSpin)
        const cooldown = 24 * 60 * 60 * 1000 // 24 hours
        
        if (timePassed < cooldown) {
          setSpinLimitReached(true)
          const remaining = cooldown - timePassed
          const hours = Math.floor(remaining / (1000 * 60 * 60))
          const minutes = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60))
          const seconds = Math.floor((remaining % (1000 * 60)) / 1000)
          
          setTimeRemaining(
            `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
          )
        } else {
          setSpinLimitReached(false)
        }
      }
    }

    checkLimit()
    const timer = setInterval(checkLimit, 1000)
    return () => clearInterval(timer)
  }, [])

  const handleSpin = async () => {
    if (spinning || hasSpun || spinLimitReached) return
    setSpinning(true)

    let winIndex = [0, 2, 4][Math.floor(Math.random() * 3)]
    let wonPrize = sectors[winIndex]

    if (/^\d{10}$/.test(loyaltyPhone.trim())) {
      try {
        const res = await spinCustomerWheel(loyaltyPhone.trim())
        if (res?.prize?.code) {
          const matchedIdx = sectors.findIndex((s) => s.code === res.prize.code)
          if (matchedIdx >= 0) winIndex = matchedIdx
          wonPrize = { text: res.prize.label, code: res.prize.code, color: sectors[winIndex].color }
        }
      } catch (err) {
        setSpinning(false)
        toast.error(err.message || 'Daily spin already used.')
        return
      }
    }

    const sectorAngle = 360 / sectors.length
    const totalRotation = 360 * 5 - (winIndex * sectorAngle) - (sectorAngle / 2)

    if (shouldReduce) {
      setPrize(wonPrize)
      setPromoCode(wonPrize.code)
      setHasSpun(true)
      setSpinning(false)

      localStorage.setItem('chiya_last_spin', Date.now().toString())
      setSpinLimitReached(true)

      toast.success(`You won: ${wonPrize.text}!`)
      return
    }

    await controls.start({
      rotate: totalRotation,
      transition: { duration: 4, ease: [0.25, 0.1, 0.25, 1] }
    })

    setPrize(wonPrize)
    setPromoCode(wonPrize.code)
    setHasSpun(true)
    setSpinning(false)

    localStorage.setItem('chiya_last_spin', Date.now().toString())
    setSpinLimitReached(true)

    toast.success(`Congratulations! You won: ${wonPrize.text}!`, { icon: '🎉' })
  }

  const handleClaim = async () => {
    if (!promoCode) return
    try {
      const rule = await validatePromoCode(promoCode, 500)
      applyPromoDetails(rule)
      toast.success(`Promo code "${rule.code}" applied to your cart!`, { icon: '🎟️' })
    } catch {
      const success = applyPromoCode(promoCode)
      if (success) {
        toast.success(`Promo code "${promoCode}" applied to your cart!`, { icon: '🎟️' })
      } else {
        toast.error('Invalid promo code.')
      }
    }
  }

  const handleDownloadMemeCard = () => {
    const canvas = document.createElement('canvas')
    canvas.width = 800
    canvas.height = 1120
    const context = canvas.getContext('2d')
    if (!context) {
      toast.error('Could not create the card. Please try again.')
      return
    }

    const palettes = {
      sunset: ['#f97316', '#ec4899'],
      mint: ['#14b8a6', '#17212b'],
      cyber: ['#ec4899', '#9333ea'],
      honey: ['#facc15', '#f97316'],
    }
    const paletteKey = cardGradient.includes('to-chiya-teal')
      ? 'mint'
      : cardGradient.includes('to-purple-600')
        ? 'cyber'
        : cardGradient.includes('to-chiya-yellow')
          ? 'honey'
          : 'sunset'
    const gradient = context.createLinearGradient(0, 0, 800, 1120)
    gradient.addColorStop(0, palettes[paletteKey][0])
    gradient.addColorStop(1, palettes[paletteKey][1])
    context.fillStyle = gradient
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.strokeStyle = '#17212b'
    context.lineWidth = 16
    context.strokeRect(8, 8, 784, 1104)

    context.fillStyle = 'rgba(255,255,255,0.2)'
    context.beginPath()
    context.roundRect(52, 52, 300, 48, 24)
    context.fill()
    context.fillStyle = '#ffffff'
    context.font = 'bold 24px Arial, sans-serif'
    context.fillText('CHIYA REVIEW CARD', 72, 84)
    context.fillStyle = '#ffe45e'
    context.font = 'bold 34px Arial, sans-serif'
    context.fillText('★★★★★', 590, 88)

    const drawWrappedText = (text, x, y, maxWidth, lineHeight) => {
      let line = ''
      text.split(' ').forEach((word) => {
        const next = line ? `${line} ${word}` : word
        if (context.measureText(next).width > maxWidth && line) {
          context.fillText(line, x, y)
          line = word
          y += lineHeight
        } else {
          line = next
        }
      })
      if (line) context.fillText(line, x, y)
      return y
    }

    context.fillStyle = '#ffffff'
    context.font = '900 54px Arial, sans-serif'
    const titleBottom = drawWrappedText(selectedTea, 56, 210, 690, 68)
    const statItems = [
      ['CAFFEINE VIBE', stats.caffeine],
      ['SWEETNESS', stats.sweetness],
      ['SPICE BLEND', stats.spicy],
      ['OVERALL VIBE', stats.vibes],
    ]
    const statsStart = Math.max(410, titleBottom + 120)
    statItems.forEach(([label, value], index) => {
      const y = statsStart + index * 120
      context.fillStyle = '#ffffff'
      context.font = 'bold 25px Arial, sans-serif'
      context.fillText(label, 58, y)
      context.textAlign = 'right'
      context.fillText(`${value}%`, 742, y)
      context.textAlign = 'left'
      context.fillStyle = 'rgba(255,255,255,0.28)'
      context.beginPath()
      context.roundRect(58, y + 22, 684, 20, 10)
      context.fill()
      context.fillStyle = '#ffffff'
      context.beginPath()
      context.roundRect(58, y + 22, 684 * value / 100, 20, 10)
      context.fill()
    })

    context.strokeStyle = 'rgba(255,255,255,0.5)'
    context.beginPath()
    context.moveTo(58, 944)
    context.lineTo(742, 944)
    context.stroke()
    context.fillStyle = '#ffffff'
    context.font = 'italic bold 34px Arial, sans-serif'
    drawWrappedText(`“${memeQuote}”`, 58, 1000, 680, 44)

    canvas.toBlob((blob) => {
      if (!blob) {
        toast.error('Could not save the card. Please try again.')
        return
      }
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'chiya-review-card.png'
      link.click()
      URL.revokeObjectURL(url)
      toast.success('Review card downloaded!')
    }, 'image/png')
  }

  return (
    <AnimatedPage className="min-h-screen bg-chiya-cream py-12">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        
        {/* Header */}
        <div className="text-center">
          <h1 className="text-4xl md:text-5xl font-display font-black text-chiya-ink mb-4 flex items-center justify-center gap-2">
            <Gift className="text-chiya-pink animate-bounce" size={36} /> Chiya Rewards Lab
          </h1>
          <p className="text-chiya-ink/75 max-w-lg mx-auto font-sans font-medium text-sm">
            Spin the wheel once a day to win discount promo codes, or customize your own tea review cards.
          </p>
        </div>

        {/* Section 0: Customer Loyalty Stamp Card & 1-Click Reorder */}
        <div className="bg-white border-2 border-chiya-ink rounded-[2rem] p-6 sm:p-8 shadow-[8px_8px_0px_0px_var(--color-ink)] space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-[11px] font-display font-black uppercase tracking-widest text-chiya-orange">{t.rewards.eyebrow}</span>
              <h2 className="text-2xl font-display font-black text-chiya-ink flex items-center gap-2 mt-0.5">
                <Coffee className="text-chiya-orange" size={24} /> {t.rewards.stampTitle}
              </h2>
              <p className="text-xs sm:text-sm text-chiya-ink/70 mt-1">{t.rewards.stampSub}</p>
            </div>
            <form
              onSubmit={(e) => { e.preventDefault(); fetchLoyalty(loyaltyPhone) }}
              className="flex gap-2 shrink-0"
            >
              <input
                type="tel"
                pattern="[0-9]{10}"
                value={loyaltyPhone}
                onChange={(e) => setLoyaltyPhone(e.target.value)}
                placeholder="98XXXXXXXX"
                className="w-40 px-3.5 py-2.5 rounded-xl border-2 border-chiya-ink text-sm font-bold"
              />
              <button type="submit" disabled={loadingLoyalty} className="btn-primary py-2.5 px-4 text-xs">
                <Search size={14} /> {loadingLoyalty ? '...' : 'Check'}
              </button>
            </form>
          </div>

          {loyaltyData && (
            <div className="space-y-5 pt-2 border-t border-chiya-ink/10">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-display font-black text-base text-chiya-ink">
                    {loyaltyData.name ? `Namaste, ${loyaltyData.name}!` : `Phone: ${loyaltyData.phone}`}
                  </p>
                  <p className="text-xs text-chiya-ink/65">
                    Total Orders: <strong>{loyaltyData.totalOrders}</strong> • Stamps: <strong>{loyaltyData.stamps}/{loyaltyData.stampsTarget}</strong>
                  </p>
                </div>
                {loyaltyData.freeCupCredits > 0 && (
                  <span className="px-4 py-1.5 rounded-full bg-chiya-yellow border-2 border-chiya-ink font-display font-black text-xs text-chiya-ink animate-pulse">
                    🎉 {loyaltyData.freeCupCredits} Free Cup Ready (Rs. {loyaltyData.freeCupValue} off at Checkout!)
                  </span>
                )}
              </div>

              <div className="grid grid-cols-5 sm:grid-cols-10 gap-2.5">
                {Array.from({ length: loyaltyData.stampsTarget || 9 }).map((_, idx) => {
                  const filled = idx < (loyaltyData.stamps || 0)
                  return (
                    <div
                      key={idx}
                      className={`h-12 rounded-2xl border-2 border-chiya-ink flex items-center justify-center font-display font-black text-xs transition ${
                        filled ? 'bg-chiya-orange text-white shadow-sm' : 'bg-chiya-cream/60 text-chiya-ink/30'
                      }`}
                    >
                      {filled ? '☕' : idx + 1}
                    </div>
                  )
                })}
                <div className="h-12 rounded-2xl border-2 border-dashed border-chiya-pink bg-chiya-pink/10 flex items-center justify-center font-display font-black text-[10px] text-chiya-pink text-center px-1">
                  FREE CUP
                </div>
              </div>

              {loyaltyData.recentOrders?.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-sm font-display font-black text-chiya-ink">{t.rewards.historyTitle}</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {loyaltyData.recentOrders.slice(0, 4).map((ord) => (
                      <div key={ord.id} className="p-3.5 rounded-2xl border border-chiya-ink/15 bg-chiya-cream/50 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-mono font-black text-xs text-chiya-orange">{ord.id} • Rs. {ord.total}</p>
                          <p className="text-xs text-chiya-ink/75 truncate">{ord.items}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleReorder(ord)}
                          className="px-3 py-1.5 rounded-xl border-2 border-chiya-ink bg-white hover:bg-chiya-yellow text-xs font-display font-black inline-flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <RotateCcw size={12} /> {t.rewards.reorder}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Section 1: Spin Wheel */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
          
          {/* Wheel Visual */}
          <div className="flex flex-col items-center">
            <div className="relative w-80 h-80 rounded-full border-4 border-chiya-ink bg-white shadow-[8px_8px_0px_0px_var(--color-ink)] flex items-center justify-center overflow-hidden">
              
              {/* Pointer */}
              <div className="absolute top-0 z-20 w-4 h-8 bg-chiya-pink border-2 border-chiya-ink rounded-b-full shadow-md" style={{ transform: 'translateX(-50%)', left: '50%' }} />

              <motion.div
                animate={controls}
                className="w-full h-full relative rounded-full"
                style={{ transformOrigin: 'center' }}
              >
                {sectors.map((sec, idx) => {
                  const rotation = idx * (360 / sectors.length)
                  return (
                    <div
                      key={idx}
                      className="absolute inset-0"
                      style={{
                        transform: `rotate(${rotation}deg)`,
                        clipPath: 'polygon(50% 50%, 30% 0, 70% 0)'
                      }}
                    >
                      <div className={`w-full h-full flex justify-center pt-8 font-display font-extrabold text-xs ${sec.color}`}>
                        <span style={{ transform: 'rotate(90deg) translateY(-10px)' }} className="origin-center block">
                          {sec.text}
                        </span>
                      </div>
                    </div>
                  )
                })}
              </motion.div>

              {/* Pin Center Button */}
              <button
                onClick={handleSpin}
                disabled={spinning || hasSpun || spinLimitReached}
                className={`absolute z-30 w-16 h-16 rounded-full border-4 border-chiya-ink flex items-center justify-center font-display font-black text-xs shadow-[2px_2px_0px_0px_var(--color-ink)] cursor-pointer transition-all ${
                  spinning 
                    ? 'bg-gray-200 text-gray-400' 
                    : spinLimitReached 
                    ? 'bg-gray-300 text-gray-600 cursor-not-allowed'
                    : hasSpun 
                    ? 'bg-chiya-pink text-white' 
                    : 'bg-chiya-yellow text-chiya-ink hover:bg-chiya-orange hover:text-white'
                }`}
              >
                {spinning ? 'SPIN...' : spinLimitReached ? 'LOCKED' : hasSpun ? 'WON!' : 'SPIN'}
              </button>
            </div>
            
            {/* Countdown / Status display */}
            {spinLimitReached && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-8 bg-white/70 backdrop-blur border border-chiya-ink/10 rounded-2xl p-4 flex items-center gap-3 shadow-md"
              >
                <Lock size={18} className="text-chiya-pink animate-pulse" />
                <div className="text-left">
                  <p className="text-xs font-display font-black text-chiya-ink/50 uppercase tracking-wide">Next Spin Available In</p>
                  <p className="text-lg font-display font-black text-chiya-pink font-mono">{timeRemaining}</p>
                </div>
              </motion.div>
            )}

            {hasSpun && prize && (
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="mt-6 font-display font-black text-xl text-chiya-orange flex items-center gap-1.5"
              >
                <Trophy size={20} /> You won: {prize.text}!
              </motion.div>
            )}
          </div>

          {/* Form & Claim Details */}
          <div className="space-y-6">
            <div className="bg-white border-2 border-chiya-ink rounded-[2rem] p-6 shadow-[8px_8px_0px_0px_var(--color-ink)]">
              <h3 className="text-xl font-display font-black mb-4 flex items-center gap-2">
                <Sparkles size={20} className="text-chiya-yellow" /> Redeem Promo Code
              </h3>
              
              <div className="space-y-4">
                <p className="text-sm font-sans font-medium text-chiya-ink/75">
                  Enter your winning code below or type any valid promo code (e.g. <code className="bg-chiya-cream px-1.5 py-0.5 rounded text-chiya-orange font-bold font-sans">CHIYA_LOVE</code>) to apply your discount.
                </p>

                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Enter code"
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                    className="flex-grow px-4 py-3 rounded-xl border-2 border-chiya-ink focus:outline-none focus:ring-4 focus:ring-chiya-orange/20 font-display font-bold"
                  />
                  <button
                    onClick={handleClaim}
                    type="button"
                    className="btn-primary py-3 px-6 shadow-pop shrink-0"
                  >
                    Apply Code
                  </button>
                </div>
              </div>
            </div>  

            <div className="bg-chiya-teal/10 border-2 border-chiya-ink rounded-[2rem] p-6 shadow-[8px_8px_0px_0px_var(--color-ink)] space-y-4">
              <h3 className="text-lg font-display font-black text-chiya-teal">Chiya Club Rules</h3>
              <ul className="space-y-2 text-xs font-sans font-bold text-chiya-ink/80 list-disc list-inside">
                <li>Strictly one spin per customer every 24 hours.</li>
                <li>Discounts apply to cart totals on checkout.</li>
                <li>Discounts cannot be combined with other offers.</li>
              </ul>
            </div>

          </div>
        </div>

        {/* Section 2: Meme Card Creator */}
        <div className="border-t-4 border-chiya-ink/10 pt-16 space-y-8">
          <div className="text-center">
            <h2 className="text-3xl font-display font-black text-chiya-ink mb-2 flex items-center justify-center gap-2">
              <Image className="text-chiya-orange" size={28} /> Chiya Review Card Creator
            </h2>
            <p className="text-chiya-ink/75 max-w-lg mx-auto font-sans font-medium text-sm">
              Generate customizable review cards of your favorite drinks to share with your friends.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
            {/* Live Card Preview */}
            <div className="flex flex-col items-center">
              <motion.div
                ref={cardRef}
                whileHover={{ rotateY: 10, rotateX: -5 }}
                style={{ perspective: 1000 }}
                className={`w-80 h-[450px] ${cardGradient} border-4 border-chiya-ink rounded-[2.5rem] p-6 shadow-[8px_8px_0px_0px_var(--color-ink)] text-white relative z-10 flex flex-col justify-between overflow-hidden`}
              >
                <div>
                  {/* Badge Header */}
                  <div className="flex justify-between items-center mb-6">
                    <span className="text-[10px] font-display font-black uppercase tracking-wider bg-white/20 border border-white/30 px-3 py-1 rounded-full backdrop-blur">
                      ☕ Chiya Card
                    </span>
                    <div className="flex gap-0.5 text-chiya-yellow">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star key={i} size={10} fill="currentColor" />
                      ))}
                    </div>
                  </div>

                  {/* Title & Description */}
                  <h3 className="text-2xl font-display font-black leading-tight mb-2">
                    {selectedTea}
                  </h3>
                  
                  {/* Stats bars */}
                  <div className="space-y-3.5 mt-6">
                    {[
                      { key: 'caffeine', label: '⚡ Caffeine Vibe', val: stats.caffeine },
                      { key: 'sweetness', label: '🍯 Sweetness', val: stats.sweetness },
                      { key: 'spicy', label: '🌶️ Spice Blend', val: stats.spicy },
                      { key: 'vibes', label: '💖 Overall Vibe', val: stats.vibes }
                    ].map((stat) => (
                      <div key={stat.key} className="space-y-1">
                        <div className="flex justify-between text-[10px] font-display font-bold">
                          <span>{stat.label}</span>
                          <span>{stat.val}%</span>
                        </div>
                        <div className="bg-white/20 h-2 rounded-full overflow-hidden">
                          <div className="bg-white h-full" style={{ width: `${stat.val}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Meme Quote */}
                <div className="border-t border-white/20 pt-4 text-center">
                  <p className="text-sm font-display font-extrabold italic leading-relaxed">
                    "{memeQuote}"
                  </p>
                </div>
              </motion.div>
            </div>

            {/* Controls panel */}
            <div className="bg-white border-2 border-chiya-ink rounded-[2rem] p-8 shadow-[8px_8px_0px_0px_var(--color-ink)] space-y-6">
              <h3 className="text-xl font-display font-black flex items-center gap-2">
                <Sliders size={20} className="text-chiya-pink" /> Customize Options
              </h3>

              {/* Selector */}
              <div>
                <label className="block text-xs font-display font-extrabold uppercase text-chiya-ink/50 mb-2">Select Drink</label>
                <select
                  value={selectedTea}
                  onChange={(e) => setSelectedTea(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border-2 border-chiya-ink focus:outline-none font-bold text-sm bg-white"
                >
                  <option>Classic Masala Chiya</option>
                  <option>Dudh Chiya</option>
                  <option>Kalo Chiya</option>
                  <option>Lemon Ginger Chiya</option>
                  <option>Honey Lemon Ginger Chiya</option>
                  <option>Pudina Chiya</option>
                </select>
              </div>

              {/* Meme Text Input */}
              <div>
                <label className="block text-xs font-display font-extrabold uppercase text-chiya-ink/50 mb-2">Meme Quote / Caption</label>
                <input
                  type="text"
                  maxLength={40}
                  value={memeQuote}
                  onChange={(e) => setMemeQuote(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border-2 border-chiya-ink focus:outline-none font-bold text-sm"
                  placeholder="e.g. Chiya is the answer."
                />
              </div>

              {/* Stats Sliders */}
              <div className="space-y-4 pt-2">
                {[
                  { key: 'caffeine', label: 'Caffeine Power' },
                  { key: 'sweetness', label: 'Sweetness level' },
                  { key: 'spicy', label: 'Spice factor' },
                  { key: 'vibes', label: 'Cozy vibes' }
                ].map((stat) => (
                  <div key={stat.key}>
                    <div className="flex justify-between text-[11px] font-display font-black text-chiya-ink mb-1.5">
                      <span>{stat.label}</span>
                      <span className="text-chiya-orange">{stats[stat.key]}%</span>
                    </div>
                    <input
                      type="range"
                      min="10"
                      max="100"
                      value={stats[stat.key]}
                      onChange={(e) => setStats({ ...stats, [stat.key]: parseInt(e.target.value) })}
                      className="w-full h-1.5 bg-chiya-ink/10 rounded-lg appearance-none cursor-pointer accent-chiya-pink"
                    />
                  </div>
                ))}
              </div>

              {/* Background Theme Preset */}
              <div>
                <label className="block text-xs font-display font-extrabold uppercase text-chiya-ink/50 mb-2">Background gradient</label>
                <div className="flex gap-2">
                  {[
                    { id: 'sunset', bg: 'bg-gradient-to-br from-chiya-orange to-chiya-pink', label: 'Sunset' },
                    { id: 'mint', bg: 'bg-gradient-to-br from-chiya-teal to-chiya-ink', label: 'Mint' },
                    { id: 'cyber', bg: 'bg-gradient-to-br from-chiya-pink to-purple-600', label: 'Cyber' },
                    { id: 'honey', bg: 'bg-gradient-to-br from-chiya-yellow to-chiya-orange', label: 'Honey' }
                  ].map((preset) => (
                    <button
                      key={preset.id}
                      onClick={() => setCardGradient(preset.bg)}
                      className={`w-10 h-10 rounded-xl border-2 border-chiya-ink cursor-pointer transition-all ${preset.bg} ${cardGradient === preset.bg ? 'scale-110 shadow-pop' : ''}`}
                      title={preset.label}
                    />
                  ))}
                </div>
              </div>

              <button
                onClick={handleDownloadMemeCard}
                className="w-full btn-primary py-3.5 flex items-center justify-center gap-2"
              >
                <Download size={16} /> Save Meme Card
              </button>
            </div>
          </div>
        </div>

      </div>
    </AnimatedPage>
  )
}

export default Rewards
