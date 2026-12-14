import { useState, useRef } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'

/**
 * Cursor-reactive liquid glass surface with click water-ripple rings
 * and frosted refraction sheen.
 */
export const WaterGlassCard = ({
  children,
  className = '',
  glowColor = 'rgba(56, 189, 248, 0.28)',
  onClick,
  ...rest
}) => {
  const cardRef = useRef(null)
  const shouldReduceMotion = useReducedMotion()
  const [pointer, setPointer] = useState({ x: 50, y: 50, active: false })
  const [ripples, setRipples] = useState([])

  const handleMouseMove = (e) => {
    if (shouldReduceMotion || !cardRef.current) return
    const rect = cardRef.current.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * 100
    const y = ((e.clientY - rect.top) / rect.height) * 100
    setPointer({ x, y, active: true })
  }

  const handleMouseLeave = () => {
    setPointer((prev) => ({ ...prev, active: false }))
  }

  const handleClick = (e) => {
    if (!shouldReduceMotion && cardRef.current) {
      const rect = cardRef.current.getBoundingClientRect()
      const id = `${Date.now()}-${Math.random()}`
      const ripple = {
        id,
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      }
      setRipples((prev) => [...prev.slice(-3), ripple])
      setTimeout(() => {
        setRipples((prev) => prev.filter((item) => item.id !== id))
      }, 850)
    }
    onClick?.(e)
  }

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={handleClick}
      className={`water-glass-card water-glass-sheen relative bg-white/70 border-2 border-chiya-ink rounded-card-lg ${className}`}
      {...rest}
    >
      {/* Dynamic liquid glass caustic spotlight */}
      {!shouldReduceMotion && (
        <div
          className="pointer-events-none absolute inset-0 transition-opacity duration-300 z-0"
          style={{
            opacity: pointer.active ? 1 : 0,
            background: `radial-gradient(240px circle at ${pointer.x}% ${pointer.y}%, ${glowColor}, transparent 70%)`,
          }}
        />
      )}

      {/* Expanding water ripple rings on click */}
      <AnimatePresence>
        {ripples.map((r) => (
          <motion.span
            key={r.id}
            initial={{ scale: 0, opacity: 0.55 }}
            animate={{ scale: 3.4, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute rounded-full border-2 border-sky-400/70 bg-sky-300/15 z-10"
            style={{
              width: 90,
              height: 90,
              left: r.x - 45,
              top: r.y - 45,
            }}
          />
        ))}
      </AnimatePresence>

      <div className="relative z-20">{children}</div>
    </div>
  )
}

/**
 * Animated water-glass tumbler with dual undulating waves, rising bubbles,
 * glossy glass reflections, and click-to-splash interaction.
 */
export const WaterGlassTumbler = ({
  fillPercent = 72,
  liquidColor = '#FF5A1F',
  waveHighlight = 'rgba(255, 255, 255, 0.36)',
  label = 'Freshly Brewed',
  sublabel = 'Click glass to ripple',
  size = 'md',
}) => {
  const shouldReduceMotion = useReducedMotion()
  const [splashKey, setSplashKey] = useState(0)
  const clampedFill = Math.max(12, Math.min(92, fillPercent))

  const dims = size === 'sm'
    ? { wrap: 'w-28 h-36', radius: 'rounded-b-[28px] rounded-t-xl' }
    : size === 'lg'
      ? { wrap: 'w-44 h-56', radius: 'rounded-b-[42px] rounded-t-2xl' }
      : { wrap: 'w-36 h-44', radius: 'rounded-b-[34px] rounded-t-2xl' }

  const handleSplash = () => {
    if (shouldReduceMotion) return
    setSplashKey((k) => k + 1)
  }

  return (
    <div className="flex flex-col items-center select-none">
      <motion.button
        type="button"
        onClick={handleSplash}
        whileHover={shouldReduceMotion ? undefined : { scale: 1.03, y: -2 }}
        whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
        aria-label={`${label} animated glass`}
        className={`relative ${dims.wrap} ${dims.radius} border-[3px] border-chiya-ink/85 bg-gradient-to-b from-white/75 via-sky-50/45 to-white/60 backdrop-blur-md overflow-hidden shadow-[inset_0_2px_10px_rgba(255,255,255,0.9),0_14px_28px_rgba(14,165,233,0.16)] cursor-pointer group`}
      >
        {/* Top glass rim reflection */}
        <div className="pointer-events-none absolute top-0 inset-x-0 h-2 bg-gradient-to-b from-white/90 to-transparent z-30" />

        {/* Left & Right crystal glass specular highlights */}
        <div className="pointer-events-none absolute top-3 bottom-4 left-2.5 w-2 rounded-full bg-gradient-to-b from-white/80 via-white/30 to-white/60 z-30" />
        <div className="pointer-events-none absolute top-5 bottom-6 right-2 w-1 rounded-full bg-white/45 z-30" />

        {/* Rising liquid level */}
        <motion.div
          animate={{ height: `${clampedFill}%` }}
          transition={shouldReduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 70, damping: 14 }}
          className="absolute bottom-0 inset-x-0 z-10"
          style={{ backgroundColor: liquidColor }}
        >
          {/* Back wave */}
          <div className="absolute -top-4 left-0 w-[200%] h-6 overflow-hidden pointer-events-none">
            <svg
              viewBox="0 0 240 24"
              preserveAspectRatio="none"
              className="w-full h-full water-wave-slow"
            >
              <path
                d="M0,12 Q30,2 60,12 T120,12 T180,12 T240,12 L240,24 L0,24 Z"
                fill={waveHighlight}
              />
            </svg>
          </div>

          {/* Front wave */}
          <div className="absolute -top-3 left-0 w-[200%] h-5 overflow-hidden pointer-events-none">
            <svg
              viewBox="0 0 240 24"
              preserveAspectRatio="none"
              className="w-full h-full water-wave-fast"
            >
              <path
                d="M0,12 Q30,22 60,12 T120,12 T180,12 T240,12 L240,24 L0,24 Z"
                fill={liquidColor}
              />
            </svg>
          </div>

          {/* Bottom caustic glow */}
          <div className="pointer-events-none absolute bottom-1 inset-x-3 h-4 rounded-full bg-white/25 blur-sm" />

          {/* Floating micro-bubbles */}
          {!shouldReduceMotion &&
            [18, 42, 66, 82].map((leftPct, i) => (
              <motion.span
                key={`${splashKey}-${i}`}
                initial={{ y: 18, opacity: 0, scale: 0.6 }}
                animate={{ y: -70, opacity: [0, 0.75, 0], scale: [0.6, 1.15, 0.8] }}
                transition={{
                  duration: 2.4 + i * 0.45,
                  repeat: Infinity,
                  delay: i * 0.4,
                  ease: 'easeOut',
                }}
                className="pointer-events-none absolute bottom-2 w-2 h-2 rounded-full bg-white/60 border border-white/80"
                style={{ left: `${leftPct}%` }}
              />
            ))}
        </motion.div>

        {/* Click splash burst */}
        <AnimatePresence>
          {splashKey > 0 && !shouldReduceMotion && (
            <motion.div
              key={splashKey}
              initial={{ scale: 0.4, opacity: 0.85 }}
              animate={{ scale: 1.9, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.6, ease: 'easeOut' }}
              className="pointer-events-none absolute inset-x-4 top-1/3 h-10 rounded-full border-2 border-white/80 z-30"
            />
          )}
        </AnimatePresence>
      </motion.button>

      {label && (
        <div className="mt-3 text-center">
          <p className="font-display font-black text-xs text-chiya-ink">{label}</p>
          {sublabel && <p className="text-[11px] font-sans text-chiya-ink/60">{sublabel}</p>}
        </div>
      )}
    </div>
  )
}
