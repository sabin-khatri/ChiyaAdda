import { useState, useMemo, useCallback, memo } from 'react'
import { m, AnimatePresence, useReducedMotion } from 'framer-motion'
import { X, Check, Minus, Plus, Sparkles } from 'lucide-react'
import {
  getCustomizationSchema,
  getDefaultOptions,
  calculateCustomizedPrice,
} from '../../data/customizationSchemas'
import useBodyScrollLock from '../../hooks/useBodyScrollLock'
import { getModalBackdrop, getModalSheet, getFadeUp } from '../../motion/variants'

const OptionRow = memo(function OptionRow({ group, value, onChange, index, shouldReduce }) {
  const fadeUp = getFadeUp(shouldReduce)

  return (
    <m.div
      custom={index}
      variants={fadeUp}
      initial="hidden"
      animate="visible"
      className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 py-2.5 border-b border-chiya-ink/10 last:border-0"
    >
      <div className="sm:w-24 shrink-0">
        <span className="text-[11px] font-display font-extrabold uppercase tracking-wider text-chiya-ink/60 leading-tight flex items-center gap-1">
          <span aria-hidden>{group.icon}</span>
          {group.shortLabel ?? group.label}
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5 flex-1" role="group" aria-label={group.label}>
        {group.choices.map((choice) => {
          const selected = value === choice.value
          return (
            <m.button
              key={choice.value}
              type="button"
              onClick={() => onChange(group.id, choice.value)}
              whileTap={shouldReduce ? undefined : { scale: 0.94 }}
              className={`relative px-3 py-1.5 rounded-full font-display font-bold text-xs leading-tight cursor-pointer min-h-[34px] transition-all ${
                selected
                  ? 'text-white shadow-[0_6px_16px_rgba(255,90,31,0.32),inset_0_1px_1px_rgba(255,255,255,0.6)] bg-gradient-to-r from-chiya-orange to-chiya-pink border border-white/60'
                  : 'liquid-glass-pill text-chiya-ink/80 hover:text-chiya-ink hover:scale-[1.02]'
              }`}
            >
              {choice.shortLabel ?? choice.label}
              {choice.priceModifier > 0 && (
                <span className={`ml-1 font-sans font-bold text-[11px] ${selected ? 'text-white/90' : 'text-chiya-orange'}`}>
                  +Rs.{choice.priceModifier}
                </span>
              )}
            </m.button>
          )
        })}
      </div>
    </m.div>
  )
})

const ItemCustomizerModal = ({ isOpen, onClose, item, onAddToCart }) => {
  const shouldReduce = useReducedMotion()
  const schema = useMemo(() => getCustomizationSchema(item), [item])
  const backdrop = getModalBackdrop(shouldReduce)
  const sheet = getModalSheet(shouldReduce)

  const [options, setOptions] = useState(() => (schema ? getDefaultOptions(schema) : {}))
  const [quantity, setQuantity] = useState(1)
  const [isAdded, setIsAdded] = useState(false)

  useBodyScrollLock(isOpen)

  const handleOptionChange = useCallback((groupId, value) => {
    setOptions((prev) => ({ ...prev, [groupId]: value }))
  }, [])

  if (!item || !schema) return null

  const unitPrice = calculateCustomizedPrice(item.price, options, schema)
  const totalPrice = unitPrice * quantity

  const handleAdd = () => {
    onAddToCart(
      {
        ...item,
        price: unitPrice,
        options,
        customizationId: item.customizationId ?? schema.label,
      },
      quantity
    )

    setIsAdded(true)
    setTimeout(() => {
      setIsAdded(false)
      onClose()
    }, 750)
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <m.div
            variants={backdrop}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={onClose}
            className="absolute inset-0 bg-chiya-ink/45 backdrop-blur-md"
          />

          <m.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="customizer-title"
            variants={sheet}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="relative z-10 w-full sm:max-w-xl liquid-glass-panel ring-1 ring-chiya-ink/15 flex flex-col overflow-hidden safe-bottom rounded-t-[2rem] sm:rounded-[2rem]"
            style={{ maxHeight: 'min(95dvh, 660px)' }}
          >
            {/* Ambient caustic refraction blobs inside glass */}
            <div className="pointer-events-none absolute -top-16 -right-12 w-44 h-44 rounded-full bg-chiya-orange/15 blur-2xl" />
            <div className="pointer-events-none absolute -bottom-14 -left-10 w-44 h-44 rounded-full bg-sky-300/20 blur-2xl" />

            {/* Liquid Glass Header */}
            <div className="relative z-10 flex items-center gap-3.5 p-4 sm:p-5 border-b border-white/60 bg-white/40 backdrop-blur-xl shrink-0">
              <m.div
                initial={shouldReduce ? false : { scale: 0.85, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl p-0.5 bg-white/80 border border-white shadow-[0_6px_16px_rgba(0,0,0,0.1)] shrink-0 overflow-hidden"
              >
                <img
                  src={item.image}
                  alt=""
                  className="w-full h-full rounded-[14px] object-cover"
                  loading="eager"
                  decoding="async"
                />
              </m.div>
              <div className="flex-1 min-w-0 pr-9">
                <span className="inline-flex items-center gap-1 text-[10px] font-display font-black uppercase tracking-wider text-chiya-orange mb-0.5">
                  <Sparkles size={10} /> Customize Your Order
                </span>
                <h3 id="customizer-title" className="font-display font-black text-chiya-ink text-base sm:text-lg leading-tight truncate">
                  {item.name}
                </h3>
                <p className="text-xs text-chiya-ink/65 font-sans mt-0.5 flex items-center gap-2">
                  <span>Base Rs. {item.price}</span>
                  <span className="text-chiya-ink/25">•</span>
                  <m.span
                    key={totalPrice}
                    initial={shouldReduce ? false : { scale: 1.12 }}
                    animate={{ scale: 1 }}
                    className="text-chiya-orange font-display font-black"
                  >
                    Total Rs. {totalPrice}
                  </m.span>
                </p>
              </div>
              <button
                onClick={onClose}
                type="button"
                aria-label="Close"
                className="absolute top-4 right-4 p-2 rounded-full liquid-glass-pill text-chiya-ink hover:scale-105 transition cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Scrollable Options */}
            <div className="relative z-10 px-4 sm:px-5 py-2 overflow-y-auto flex-1">
              {schema.groups.map((group, index) => (
                <OptionRow
                  key={group.id}
                  group={group}
                  value={options[group.id]}
                  onChange={handleOptionChange}
                  index={index}
                  shouldReduce={shouldReduce}
                />
              ))}

              {/* Quantity Capsule */}
              <m.div
                custom={schema.groups.length}
                variants={getFadeUp(shouldReduce)}
                initial="hidden"
                animate="visible"
                className="flex items-center justify-between py-3"
              >
                <span className="text-[11px] font-display font-extrabold uppercase tracking-wider text-chiya-ink/60">
                  Quantity
                </span>
                <div className="flex items-center gap-3">
                  {quantity > 1 && (
                    <span className="text-xs font-sans font-semibold text-chiya-ink/55">Rs. {unitPrice} each</span>
                  )}
                  <div className="flex items-center rounded-full liquid-glass-pill p-1">
                    <m.button
                      type="button"
                      whileTap={shouldReduce ? undefined : { scale: 0.88 }}
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      disabled={quantity <= 1}
                      aria-label="Decrease quantity"
                      className="w-8 h-8 rounded-full flex items-center justify-center text-chiya-ink hover:bg-white/70 transition cursor-pointer disabled:opacity-35"
                    >
                      <Minus size={14} />
                    </m.button>
                    <m.span
                      key={quantity}
                      initial={shouldReduce ? false : { y: -6, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      className="px-3.5 font-display font-black text-sm text-chiya-ink min-w-[2.2rem] text-center"
                    >
                      {quantity}
                    </m.span>
                    <m.button
                      type="button"
                      whileTap={shouldReduce ? undefined : { scale: 0.88 }}
                      onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                      aria-label="Increase quantity"
                      className="w-8 h-8 rounded-full flex items-center justify-center text-chiya-ink hover:bg-white/70 transition cursor-pointer"
                    >
                      <Plus size={14} />
                    </m.button>
                  </div>
                </div>
              </m.div>
            </div>

            {/* Liquid Glass Footer CTA */}
            <div className="relative z-10 p-4 sm:p-5 border-t border-white/60 bg-white/40 backdrop-blur-xl shrink-0">
              <m.button
                onClick={handleAdd}
                type="button"
                whileHover={shouldReduce ? undefined : { y: -1 }}
                whileTap={shouldReduce ? undefined : { scale: 0.98 }}
                animate={isAdded ? { scale: [1, 1.03, 1] } : { scale: 1 }}
                className={`w-full py-3.5 rounded-full font-display font-black flex items-center justify-center gap-2 cursor-pointer min-h-[48px] text-sm sm:text-base transition-all ${
                  isAdded
                    ? 'bg-emerald-500 text-white border border-white/70 shadow-[0_10px_24px_rgba(16,185,129,0.35)]'
                    : 'liquid-glass-btn text-white water-glass-sheen'
                }`}
              >
                <AnimatePresence mode="wait">
                  {isAdded ? (
                    <m.span
                      key="added"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex items-center gap-2"
                    >
                      <Check size={18} /> Added to Cart!
                    </m.span>
                  ) : (
                    <m.span
                      key="add"
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex items-center gap-2"
                    >
                      <Plus size={18} /> Add to Cart • Rs. {totalPrice}
                    </m.span>
                  )}
                </AnimatePresence>
              </m.button>
            </div>
          </m.div>
        </div>
      )}
    </AnimatePresence>
  )
}

export default memo(ItemCustomizerModal)
