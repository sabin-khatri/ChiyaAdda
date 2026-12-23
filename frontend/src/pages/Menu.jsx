import { useState, useEffect, memo, useCallback, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { m, AnimatePresence, useReducedMotion } from 'framer-motion'
import { Plus, QrCode, ShoppingBag, SlidersHorizontal, ArrowRight, Search, Star, Sparkles, Heart } from 'lucide-react'
import AnimatedPage from '../components/layout/AnimatedPage'
import { menuCategories, menuItems } from '../data/mockMenu'
import { getCustomizationSchema, getDefaultOptions } from '../data/customizationSchemas'
import useCartStore from '../store/cartStore'
import { useT } from '../data/translations'
import ItemCustomizerModal from '../components/ui/ItemCustomizerModal'
import ItemReviewsModal from '../components/ui/ItemReviewsModal'
import useDocumentTitle from '../hooks/useDocumentTitle'
import { getFadeUp, getStaggerContainer, getCardHover } from '../motion/variants'
import toast from 'react-hot-toast'
import { getCombos, getMenu } from '../lib/api'

const USE_MOCK = import.meta.env.VITE_USE_MOCK_API !== 'false'

const moodFilters = [
  { id: 'all', label: 'All Moods' },
  { id: 'hot', label: '🔥 Hot / Classic' },
  { id: 'iced', label: '🧊 Chilled / Iced' },
  { id: 'spicy', label: '🌶️ Spicy' },
  { id: 'vegan', label: '🌱 Vegan / Healthy' },
]

const MenuCard = memo(function MenuCard({ item, index, onSelect, onQuickAdd, onOpenReviews, isFavorite, onToggleFavorite, shouldReduce, t }) {
  const fadeUp = getFadeUp(shouldReduce)
  const cardHover = getCardHover(shouldReduce)
  const dietaryNotes = (item.tags || []).filter((tag) => /^(vegan|vegetarian|dairy-free)$/i.test(tag.trim()))

  return (
    <m.article
      layout
      custom={index}
      variants={fadeUp}
      initial="hidden"
      animate="visible"
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.15 } }}
      whileHover={cardHover}
      className="liquid-glass-panel water-glass-sheen rounded-3xl ring-1 ring-chiya-ink/10 overflow-hidden group flex flex-col justify-between will-change-transform"
    >
      <div>
        <div className="h-44 sm:h-48 overflow-hidden relative border-b border-white/60 bg-white/40">
          <img
            src={item.image}
            alt={item.name}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
          {/* Floating Liquid Glass Price Pill */}
          <span className="absolute bottom-2.5 right-2.5 liquid-glass-pill px-3 py-1 rounded-full font-display font-black text-chiya-orange text-xs sm:text-sm">
            Rs. {item.price}
          </span>
          {item.popular && (
            <m.span
              initial={{ scale: 0, rotate: -8 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 500, damping: 18, delay: index * 0.05 + 0.2 }}
              className="absolute top-2.5 right-12 text-[9px] font-display font-extrabold uppercase px-2.5 py-0.5 bg-chiya-pink/90 backdrop-blur-md text-white border border-white/70 rounded-full shadow-sm"
            >
              Popular
            </m.span>
          )}
          <button
            type="button"
            onClick={() => onToggleFavorite(item.id)}
            aria-label={isFavorite ? `Remove ${item.name} from favorites` : `Add ${item.name} to favorites`}
            aria-pressed={isFavorite}
            title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            className="absolute top-2.5 right-2.5 z-10 p-2 rounded-full liquid-glass-pill text-chiya-pink hover:scale-110 transition cursor-pointer"
          >
            <Heart size={16} fill={isFavorite ? 'currentColor' : 'none'} />
          </button>
          {item.tags?.length > 0 && (
            <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1">
              {item.tags.slice(0, 2).map((tag) => (
                <span
                  key={tag}
                  className="text-[9px] font-display font-extrabold uppercase px-2 py-0.5 liquid-glass-pill rounded-full text-chiya-ink"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="p-4 sm:p-5">
          <div className="flex items-start justify-between gap-2 mb-1.5">
            <h3 className="text-base sm:text-lg font-display font-black text-chiya-ink leading-snug">{item.name}</h3>
            <button
              type="button"
              onClick={() => onOpenReviews(item)}
              className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-chiya-yellow/40 hover:bg-chiya-yellow border border-chiya-ink/15 text-[10px] font-display font-black text-chiya-ink cursor-pointer transition"
              title="View or write reviews"
            >
              <Star size={11} className="text-chiya-orange" fill="currentColor" />
              {item.ratingCount ? `${item.ratingAvg} (${item.ratingCount})` : t.menu.reviews}
            </button>
          </div>
          <p className="text-xs sm:text-sm font-sans font-medium text-chiya-ink/65 leading-relaxed line-clamp-2">{item.description}</p>
          {dietaryNotes.length > 0 && (
            <p className="mt-2 text-[11px] font-bold text-emerald-800" aria-label={`Dietary notes: ${dietaryNotes.join(', ')}`}>
              Dietary: {dietaryNotes.join(' · ')}
            </p>
          )}
        </div>
      </div>
      <div className="px-4 pb-4 sm:px-5 sm:pb-5 pt-0 flex items-center gap-2">
        <m.button
          type="button"
          whileTap={shouldReduce ? undefined : { scale: 0.96 }}
          onClick={() => onSelect(item)}
          className="flex-1 liquid-glass-pill py-2.5 px-3 rounded-full text-xs sm:text-sm font-display font-bold text-chiya-ink hover:bg-white/85 flex items-center justify-center gap-1.5 cursor-pointer transition"
        >
          <SlidersHorizontal size={14} /> {t.menu.customize}
        </m.button>
        <m.button
          type="button"
          whileTap={shouldReduce ? undefined : { scale: 0.93 }}
          onClick={() => onQuickAdd(item)}
          aria-label={`Quick add ${item.name} to cart`}
          className="liquid-glass-btn water-glass-sheen py-2.5 px-4 rounded-full text-xs sm:text-sm font-display font-black text-white flex items-center justify-center gap-1 cursor-pointer shrink-0"
        >
          <Plus size={15} /> {t.menu.add}
        </m.button>
      </div>
    </m.article>
  )
})

const Menu = () => {
  useDocumentTitle('Our Menu')
  const t = useT()
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedCategory = searchParams.get('category')
  const requestedTable = searchParams.get('table')
  const activeCategory = menuCategories.some((category) => category.id === requestedCategory)
    ? requestedCategory
    : 'all'
  const [selectedItem, setSelectedItem] = useState(null)
  const [reviewItem, setReviewItem] = useState(null)
  const [items, setItems] = useState(USE_MOCK ? menuItems : [])
  const [combos, setCombos] = useState([])
  const [searchQuery, setSearchQuery] = useState('')
  const [moodFilter, setMoodFilter] = useState('all')
  const [sortBy, setSortBy] = useState('popular')
  const [favoriteIds, setFavoriteIds] = useState(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('chiya_favorite_items') || '[]')
      return Array.isArray(stored) ? stored : []
    } catch { return [] }
  })
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [loading, setLoading] = useState(!USE_MOCK)
  const [loadError, setLoadError] = useState('')
  const addItemToCart = useCartStore((state) => state.addItem)
  const cartCount = useCartStore((state) => state.items.reduce((sum, it) => sum + it.quantity, 0))
  const cartSubtotal = useCartStore((state) => state.items.reduce((sum, it) => sum + it.price * it.quantity, 0))
  const tableNumber = useCartStore((state) => state.tableNumber)
  const setTableNumber = useCartStore((state) => state.setTableNumber)
  const shouldReduce = useReducedMotion()
  const stagger = getStaggerContainer(shouldReduce)

  useEffect(() => {
    if (requestedTable) {
      setTableNumber(requestedTable.toUpperCase())
    }
  }, [requestedTable, setTableNumber])

  useEffect(() => {
    let active = true
    getCombos().then((c) => { if (active) setCombos(c) }).catch(() => {})
    if (!USE_MOCK) {
      getMenu()
        .then((menu) => { if (active) setItems(menu) })
        .catch((error) => { if (active) setLoadError(error.message || 'Could not load menu from the backend.') })
        .finally(() => { if (active) setLoading(false) })
    }
    return () => { active = false }
  }, [])

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const list = items.filter((item) => {
      if (activeCategory !== 'all' && item.categoryId !== activeCategory) return false
      if (favoritesOnly && !favoriteIds.includes(item.id)) return false
      if (q) {
        const hay = `${item.name} ${item.description} ${(item.tags || []).join(' ')}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      if (moodFilter !== 'all') {
        const tagsStr = `${item.name} ${(item.tags || []).join(' ')} ${item.description}`.toLowerCase()
        if (moodFilter === 'iced' && !tagsStr.includes('iced') && !tagsStr.includes('chilled') && !tagsStr.includes('cooling')) return false
        if (moodFilter === 'spicy' && !tagsStr.includes('spicy') && !tagsStr.includes('ginger') && !tagsStr.includes('masala')) return false
        if (moodFilter === 'vegan' && !tagsStr.includes('vegan') && !tagsStr.includes('healthy') && !tagsStr.includes('organic') && !tagsStr.includes('dairy-free')) return false
        if (moodFilter === 'hot' && (tagsStr.includes('iced') || tagsStr.includes('chilled'))) return false
      }
      return true
    })

    if (sortBy === 'price-asc') return [...list].sort((a, b) => a.price - b.price)
    if (sortBy === 'price-desc') return [...list].sort((a, b) => b.price - a.price)
    return [...list].sort((a, b) => Number(Boolean(b.popular)) - Number(Boolean(a.popular)))
  }, [items, activeCategory, searchQuery, moodFilter, sortBy, favoritesOnly, favoriteIds])

  const toggleFavorite = useCallback((id) => {
    setFavoriteIds((current) => {
      const next = current.includes(id) ? current.filter((itemId) => itemId !== id) : [...current, id]
      localStorage.setItem('chiya_favorite_items', JSON.stringify(next))
      return next
    })
  }, [])

  const handleReviewAdded = useCallback((legacyId, ratingAvg, ratingCount) => {
    setItems((curr) => curr.map((it) => (it.id === legacyId ? { ...it, ratingAvg, ratingCount } : it)))
    setReviewItem((curr) => (curr?.id === legacyId ? { ...curr, ratingAvg, ratingCount } : curr))
  }, [])

  const handleSelectItem = useCallback((item) => setSelectedItem(item), [])
  const handleCloseModal = useCallback(() => setSelectedItem(null), [])

  const handleAddToCart = useCallback((itemWithOptions, quantity = 1) => {
    addItemToCart(itemWithOptions, quantity)
    const qtyLabel = quantity > 1 ? `${quantity}× ` : ''
    toast.success(`${qtyLabel}${itemWithOptions.name} added!`, {
      icon: '🍵',
      duration: 2000,
      style: {
        borderRadius: '999px',
        background: 'rgba(26, 21, 35, 0.88)',
        backdropFilter: 'blur(12px)',
        color: '#FFF6ED',
        border: '1px solid rgba(255, 255, 255, 0.25)',
        fontWeight: 'bold',
        fontSize: '13px',
      },
    })
  }, [addItemToCart])

  const handleQuickAdd = useCallback((item) => {
    const schema = getCustomizationSchema(item)
    const defaultOptions = schema ? getDefaultOptions(schema) : {}
    handleAddToCart({
      ...item,
      options: defaultOptions,
      customizationId: item.customizationId ?? schema?.label,
    }, 1)
  }, [handleAddToCart])

  const categories = [{ id: 'all', name: 'All Items' }, ...menuCategories]

  return (
    <AnimatedPage className="min-h-screen bg-chiya-cream pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <m.header
          initial={{ opacity: 0, y: shouldReduce ? 0 : -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 380, damping: 28 }}
          className="text-center mb-8 sm:mb-10"
        >
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-display font-black text-chiya-ink mb-3">
            {t.menu.title}
          </h1>
          <m.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ delay: 0.15, duration: 0.4, ease: 'easeOut' }}
            className="w-20 h-1 bg-chiya-orange mx-auto rounded-full border border-chiya-ink mb-4 origin-center"
          />
          <p className="text-chiya-ink/75 max-w-2xl mx-auto font-sans font-medium text-sm sm:text-base">
            Authentic Himalayan teas, local coffees & homemade snacks.
          </p>
          {tableNumber && (
            <div className="mt-4 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-chiya-yellow border-2 border-chiya-ink text-xs font-display font-black text-chiya-ink shadow-pop">
              <QrCode size={14} />
              <span>Dine-In Mode: Table {tableNumber}</span>
              <button
                type="button"
                onClick={() => setTableNumber('')}
                className="ml-1 underline text-chiya-pink cursor-pointer"
              >
                Switch
              </button>
            </div>
          )}
        </m.header>

        <div className="mb-6 sm:mb-10 -mx-4 px-4 sm:mx-0 sm:px-0">
          <div className="flex gap-2 sm:gap-3 sm:flex-wrap sm:justify-center overflow-x-auto pb-1 scrollbar-hide">
            {categories.map((cat) => {
              const active = activeCategory === cat.id
              return (
                <m.button
                  key={cat.id}
                  layout
                  onClick={() => {
                    setSearchParams(cat.id === 'all' ? {} : { category: cat.id }, { replace: true })
                  }}
                  whileTap={shouldReduce ? undefined : { scale: 0.95 }}
                  className={`relative isolate shrink-0 px-4 py-2 rounded-full font-display font-bold text-xs sm:text-sm border-2 border-chiya-ink cursor-pointer transition-colors ${
                    active ? 'text-white shadow-pop' : 'bg-white text-chiya-ink hover:bg-chiya-cream'
                  }`}
                >
                  {active && (
                    <m.span
                      layoutId="menu-category-pill"
                      className="absolute inset-0 z-0 bg-gradient-to-r from-chiya-orange to-chiya-pink rounded-full"
                      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    />
                  )}
                  <span className="relative z-10 drop-shadow-sm">{cat.name}</span>
                </m.button>
              )
            })}
          </div>
        </div>

        {/* Search, Mood Filters & Sort */}
        <div className="mb-6 space-y-3 max-w-4xl mx-auto">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-chiya-ink/45" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.menu.searchPlaceholder}
                className="w-full pl-11 pr-4 py-2.5 rounded-full border-2 border-chiya-ink bg-white text-sm font-semibold focus:outline-none focus:ring-4 focus:ring-chiya-orange/20"
              />
            </div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="px-4 py-2.5 rounded-full border-2 border-chiya-ink bg-white text-xs sm:text-sm font-display font-bold text-chiya-ink cursor-pointer"
            >
              <option value="popular">{t.menu.sortPopular}</option>
              <option value="price-asc">{t.menu.sortLowHigh}</option>
              <option value="price-desc">{t.menu.sortHighLow}</option>
            </select>
          </div>
          <div className="flex flex-wrap gap-2 justify-center">
            <button
              type="button"
              onClick={() => setFavoritesOnly((value) => !value)}
              aria-pressed={favoritesOnly}
              className={`px-3 py-1 rounded-full text-xs font-display font-bold border cursor-pointer transition inline-flex items-center gap-1 ${favoritesOnly ? 'bg-chiya-pink text-white border-chiya-pink' : 'bg-white/75 text-chiya-ink/75 border-chiya-ink/20 hover:border-chiya-ink'}`}
            >
              <Heart size={12} fill={favoritesOnly ? 'currentColor' : 'none'} /> Favorites ({favoriteIds.length})
            </button>
            {moodFilters.map((mf) => (
              <button
                key={mf.id}
                type="button"
                onClick={() => setMoodFilter(mf.id)}
                className={`px-3 py-1 rounded-full text-xs font-display font-bold border cursor-pointer transition ${
                  moodFilter === mf.id
                    ? 'bg-chiya-ink text-white border-chiya-ink'
                    : 'bg-white/75 text-chiya-ink/75 border-chiya-ink/20 hover:border-chiya-ink'
                }`}
              >
                {mf.label}
              </button>
            ))}
          </div>
        </div>

        {/* Combo Deals Banner */}
        {combos.length > 0 && activeCategory === 'all' && !searchQuery && moodFilter === 'all' && (
          <div className="mb-8 bg-gradient-to-r from-chiya-orange/15 via-chiya-yellow/25 to-chiya-pink/15 border-2 border-chiya-ink rounded-3xl p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-sm sm:text-base font-display font-black text-chiya-ink flex items-center gap-1.5">
                <Sparkles size={16} className="text-chiya-pink" /> {t.menu.combosTitle}
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {combos.map((combo) => (
                <div key={combo._id} className="bg-white/90 border border-chiya-ink/20 rounded-2xl p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img src={combo.image} alt={combo.title} className="w-12 h-12 rounded-xl object-cover border border-chiya-ink/15 shrink-0" />
                    <div className="min-w-0">
                      <p className="font-display font-black text-xs text-chiya-ink truncate">{combo.title}</p>
                      <p className="text-[11px] text-chiya-ink/65 truncate">{combo.itemsText}</p>
                      <p className="text-xs font-display font-black text-chiya-orange mt-0.5">
                        Rs. {combo.comboPrice}
                        {combo.originalPrice > combo.comboPrice && (
                          <span className="ml-1.5 line-through text-[10px] text-chiya-ink/40">Rs. {combo.originalPrice}</span>
                        )}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAddToCart({
                      comboId: combo._id,
                      id: combo._id,
                      name: combo.title,
                      price: combo.comboPrice,
                      image: combo.image,
                      options: { Bundle: combo.itemsText },
                    }, 1)}
                    className="liquid-glass-btn px-3 py-1.5 rounded-full text-xs font-display font-black text-white shrink-0 cursor-pointer"
                  >
                    + {t.menu.add}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {loading && <p role="status" className="mb-6 text-center font-semibold text-chiya-ink/65">Loading menu…</p>}
        {loadError && <p role="alert" className="mb-6 rounded-xl bg-red-50 p-4 text-center font-semibold text-red-700">{loadError}</p>}
        {!loading && !loadError && filteredItems.length === 0 && (
          <p className="mb-6 rounded-xl bg-white p-8 text-center font-semibold text-chiya-ink/65">{t.menu.noResults}</p>
        )}

        <m.div
          layout
          variants={stagger}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6"
        >
          <AnimatePresence mode="popLayout">
            {filteredItems.map((item, index) => (
              <MenuCard
                key={item.id}
                item={item}
                index={index}
                onSelect={handleSelectItem}
                onQuickAdd={handleQuickAdd}
                onOpenReviews={setReviewItem}
                isFavorite={favoriteIds.includes(item.id)}
                onToggleFavorite={toggleFavorite}
                shouldReduce={shouldReduce}
                t={t}
              />
            ))}
          </AnimatePresence>
        </m.div>
      </div>

      {/* Floating Liquid Glass Mini-Cart Pill */}
      <AnimatePresence>
        {cartCount > 0 && (
          <m.div
            initial={{ y: 40, opacity: 0, scale: 0.95 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 40, opacity: 0, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 w-[min(92vw,420px)] safe-bottom"
          >
            <Link
              to="/cart"
              className="liquid-glass-panel water-glass-sheen rounded-full px-4 py-2.5 flex items-center justify-between gap-3 ring-1 ring-chiya-ink/15 hover:scale-[1.01] transition-transform"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-full liquid-glass-btn text-white flex items-center justify-center shrink-0">
                  <ShoppingBag size={16} />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-display font-black text-chiya-ink truncate">
                    {cartCount} {cartCount === 1 ? 'item' : 'items'} in Cart
                  </p>
                  <p className="text-[11px] font-display font-bold text-chiya-orange">
                    Subtotal Rs. {cartSubtotal}
                  </p>
                </div>
              </div>
              <span className="liquid-glass-btn px-4 py-2 rounded-full text-xs font-display font-black text-white inline-flex items-center gap-1 shrink-0">
                View Cart <ArrowRight size={14} />
              </span>
            </Link>
          </m.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedItem && (
          <ItemCustomizerModal
            isOpen={!!selectedItem}
            item={selectedItem}
            onClose={handleCloseModal}
            onAddToCart={handleAddToCart}
          />
        )}
      </AnimatePresence>
      {reviewItem && (
        <ItemReviewsModal
          item={reviewItem}
          onClose={() => setReviewItem(null)}
          onReviewAdded={handleReviewAdded}
        />
      )}
    </AnimatedPage>
  )
}

export default Menu
