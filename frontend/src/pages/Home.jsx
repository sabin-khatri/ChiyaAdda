import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowDownRight, ArrowRight, CalendarDays, Check, Clock3, Coffee, Heart, MapPin, Plus, ShoppingBag, Sparkles, Star } from 'lucide-react'
import toast from 'react-hot-toast'
import AnimatedPage from '../components/layout/AnimatedPage'
import { menuItems } from '../data/mockMenu'
import useDocumentTitle from '../hooks/useDocumentTitle'
import useCartStore from '../store/cartStore'
import { getCombos, getMenu } from '../lib/api'
import { getShopOpenStatus } from '../utils/shopHours'

const USE_MOCK = import.meta.env.VITE_USE_MOCK_API !== 'false'
const categories = [
  { id: 'all', label: 'All favourites' },
  { id: 'tea', label: 'Chiya' },
  { id: 'snacks', label: 'Snacks' },
  { id: 'coffee', label: 'Coffee' },
]

function SectionHeading({ eyebrow, title, detail, light = false }) {
  return (
    <div className="mb-10 flex flex-col gap-4 sm:mb-14 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className={`mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.22em] ${light ? 'text-[#e9bd75]' : 'text-[#94744e]'}`}>
          <span className="h-px w-7 bg-current" />{eyebrow}
        </p>
        <h2 className={`max-w-2xl font-display text-3xl font-semibold leading-[1.08] tracking-[-.04em] sm:text-5xl ${light ? 'text-[#f7f0e5]' : 'text-[#30271d]'}`}>{title}</h2>
      </div>
      {detail && <p className={`max-w-sm text-sm leading-6 ${light ? 'text-white/60' : 'text-[#756b5e]'}`}>{detail}</p>}
    </div>
  )
}

const Home = () => {
  useDocumentTitle('Chiya, stories & Belbari')
  const addItem = useCartStore((state) => state.addItem)
  const reduceMotion = useReducedMotion()
  const [items, setItems] = useState(USE_MOCK ? menuItems : [])
  const [combos, setCombos] = useState([])
  const [category, setCategory] = useState('all')
  const openStatus = getShopOpenStatus()

  useEffect(() => {
    let active = true
    getCombos().then((data) => { if (active) setCombos(data) }).catch(() => {})
    if (!USE_MOCK) getMenu().then((data) => { if (active) setItems(data) }).catch(() => {})
    return () => { active = false }
  }, [])

  const favourites = useMemo(() => {
    const popular = items.filter((item) => item.popular)
    const visible = category === 'all' ? popular : popular.filter((item) => item.categoryId === category)
    return visible.slice(0, 4)
  }, [category, items])

  const addFavourite = (item) => {
    addItem(item, 1)
    toast.success(`${item.name} added to your bag`, { icon: '☕' })
  }

  const addCombo = (combo) => {
    addItem({ comboId: combo._id, id: combo._id, name: combo.title, price: combo.comboPrice, image: combo.image, options: { Bundle: combo.itemsText } }, 1)
    toast.success(`${combo.title} added to your bag`, { icon: '☕' })
  }

  const fade = reduceMotion ? {} : { initial: { opacity: 0, y: 18 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, amount: 0.16 }, transition: { duration: 0.55 } }

  return (
    <AnimatedPage>
      <div className="-mt-24 overflow-hidden bg-[#f6f2e9] text-[#30271d] sm:-mt-[6.5rem]">
        {/* Editorial hero */}
        <section className="relative min-h-[690px] bg-[#26251e] text-[#f7f0e5] sm:min-h-[760px]">
          <div className="absolute inset-0">
            <img src="/images/chiya_hero.jpg" alt="Freshly brewed Nepali chiya, served warm at Chiya Ghar" className="h-full w-full object-cover object-center opacity-55" fetchPriority="high" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#171914]/95 via-[#171914]/70 to-[#171914]/15" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#171914]/60 via-transparent to-[#171914]/25" />
          </div>
          <div className="relative mx-auto flex min-h-[690px] max-w-7xl items-center px-5 pb-16 pt-28 sm:min-h-[760px] sm:px-8 lg:px-12">
            <div className="max-w-3xl">
              <motion.div {...fade} className="mb-7 inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/15 px-4 py-2 text-[10px] font-bold uppercase tracking-[.2em] backdrop-blur-sm sm:text-xs">
                <span className={`h-2 w-2 rounded-full ${openStatus.isOpen ? 'bg-emerald-400' : 'bg-[#e9bd75]'}`} />
                Belbari, Morang <span className="text-white/35">/</span> {openStatus.isOpen ? 'Brewing now' : 'See you soon'}
              </motion.div>
              <motion.h1 initial={reduceMotion ? false : { opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .7, delay: .08 }} className="max-w-3xl font-display text-5xl font-semibold leading-[.98] tracking-[-.055em] sm:text-7xl lg:text-[88px]">
                A little warmth.<br /><span className="font-serif font-normal italic text-[#e9bd75]">A lot of belonging.</span>
              </motion.h1>
              <motion.p initial={reduceMotion ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .6, delay: .22 }} className="mt-7 max-w-lg text-sm leading-7 text-white/75 sm:text-base">
                Ilam ko chiya, local flavours, and the kind of conversations that make you stay for one more cup. Your neighbourhood adda in Belbari.
              </motion.p>
              <motion.div initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: .38 }} className="mt-9 flex flex-wrap items-center gap-3">
                <Link to="/menu" className="group inline-flex items-center gap-3 rounded-full bg-[#e9bd75] px-6 py-3.5 text-sm font-bold text-[#282319] transition hover:bg-[#f5d493]">
                  Find your cup <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" />
                </Link>
                <Link to="/booking" className="inline-flex items-center gap-2 rounded-full border border-white/40 px-6 py-3.5 text-sm font-semibold text-white transition hover:border-white hover:bg-white/10">
                  <CalendarDays size={16} /> Save a seat
                </Link>
              </motion.div>
              <div className="mt-14 flex flex-wrap items-center gap-x-7 gap-y-3 border-t border-white/20 pt-5 text-xs text-white/70 sm:mt-20">
                <span className="flex items-center gap-2"><MapPin size={14} className="text-[#e9bd75]" /> Belbari Chowk, Morang</span>
                <span className="flex items-center gap-2"><Clock3 size={14} className="text-[#e9bd75]" /> Freshly brewed every day</span>
              </div>
            </div>
            <a href="#favourites" className="absolute bottom-9 right-7 hidden items-center gap-3 text-[10px] font-bold uppercase tracking-[.2em] text-white/60 transition hover:text-white md:flex lg:right-12">
              Scroll to explore <ArrowDownRight size={17} />
            </a>
          </div>
          <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-[#f6f2e9] to-transparent" />
        </section>

        {/* Brand promise */}
        <section className="relative z-10 mx-auto -mt-1 max-w-7xl px-5 py-12 sm:px-8 lg:px-12">
          <div className="grid gap-7 border-b border-[#30271d]/15 pb-12 sm:grid-cols-3 sm:gap-10">
            {[
              { icon: Coffee, title: 'From Ilam, with care', text: 'Orthodox leaves, slow brewed the way a good cup deserves.' },
              { icon: Heart, title: 'Made for your adda', text: 'A familiar table for friends, family, and the stories in between.' },
              { icon: Sparkles, title: 'Fresh, every day', text: 'Local ingredients and snacks made to meet your next cup.' },
            ].map(({ icon: Icon, title, text }, index) => (
              <motion.div key={title} {...fade} transition={{ ...fade.transition, delay: index * .08 }} className="flex gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#30271d]/15 text-[#94744e]"><Icon size={19} strokeWidth={1.6} /></span>
                <div><h3 className="font-display text-base font-semibold">{title}</h3><p className="mt-1.5 max-w-xs text-xs leading-5 text-[#756b5e]">{text}</p></div>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Favourites */}
        <section id="favourites" className="mx-auto max-w-7xl scroll-mt-24 px-5 py-14 sm:px-8 sm:py-20 lg:px-12">
          <SectionHeading eyebrow="A good place to start" title="Belbari favourites." detail="The cups and bites our regulars come back for. Pick your mood, then make it yours." />
          <div className="mb-7 flex flex-wrap gap-2" role="group" aria-label="Filter favourites by category">
            {categories.map((option) => (
              <button key={option.id} type="button" onClick={() => setCategory(option.id)} aria-pressed={category === option.id} className={`rounded-full px-4 py-2 text-xs font-semibold transition ${category === option.id ? 'bg-[#30271d] text-[#f7f0e5]' : 'border border-[#30271d]/15 text-[#756b5e] hover:border-[#30271d]/40 hover:text-[#30271d]'}`}>
                {option.label}
              </button>
            ))}
          </div>
          {favourites.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {favourites.map((item, index) => (
              <motion.article key={item.id} {...fade} transition={{ ...fade.transition, delay: index * .06 }} className="group overflow-hidden rounded-2xl bg-[#fffdf8]">
                <Link to={`/menu?category=${item.categoryId}`} className="relative block aspect-[4/3] overflow-hidden bg-[#e4dccd]">
                  <img src={item.image} alt={item.name} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.045]" />
                  <span className="absolute left-3 top-3 rounded-full bg-[#fffdf0]/90 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#493b2b] backdrop-blur">{item.tags?.[0] || 'House favourite'}</span>
                </Link>
                <div className="p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3"><div><h3 className="font-display text-base font-semibold leading-snug">{item.name}</h3><p className="mt-2 line-clamp-2 text-xs leading-5 text-[#756b5e]">{item.description}</p></div></div>
                  <div className="mt-5 flex items-center justify-between border-t border-[#30271d]/10 pt-3.5">
                    <span className="text-sm font-bold">Rs. {item.price}</span>
                    <button type="button" onClick={() => addFavourite(item)} aria-label={`Add ${item.name} to bag`} className="flex h-9 w-9 items-center justify-center rounded-full bg-[#30271d] text-white transition hover:bg-[#94744e] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#94744e]"><Plus size={17} /></button>
                  </div>
                </div>
              </motion.article>
            ))}
          </div> : <div className="rounded-2xl border border-dashed border-[#30271d]/20 py-12 text-center text-sm text-[#756b5e]">More favourites are brewing. <Link to="/menu" className="font-semibold text-[#94744e]">Explore the full menu <ArrowRight className="inline" size={14} /></Link></div>}
          <div className="mt-8 flex justify-center"><Link to="/menu" className="inline-flex items-center gap-2 border-b border-[#30271d]/35 pb-1 text-sm font-semibold transition hover:border-[#30271d]">Explore everything on the menu <ArrowRight size={15} /></Link></div>
        </section>

        {/* Story interlude */}
        <section className="bg-[#e9e4d8]">
          <div className="mx-auto grid max-w-7xl items-center gap-9 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[1.1fr_.9fr] lg:gap-20 lg:px-12">
            <motion.div {...fade} className="relative overflow-hidden rounded-2xl">
              <img src="/images/about1.jpg" alt="A welcoming corner of Chiya Ghar in Belbari" loading="lazy" className="aspect-[5/4] w-full object-cover" />
              <div className="absolute bottom-4 left-4 flex items-center gap-2 rounded-full bg-[#f6f2e9]/95 px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-[#493b2b]"><MapPin size={13} className="text-[#94744e]" /> Belbari, Koshi Province</div>
            </motion.div>
            <motion.div {...fade} transition={{ ...fade.transition, delay: .1 }}>
              <p className="mb-4 text-[11px] font-bold uppercase tracking-[.22em] text-[#94744e]">Not just a cup</p>
              <h2 className="font-display text-4xl font-semibold leading-[1.07] tracking-[-.04em] sm:text-5xl">The best conversations start with <span className="font-serif font-normal italic text-[#94744e]">“bas, euta chiya.”</span></h2>
              <p className="mt-5 max-w-lg text-sm leading-7 text-[#756b5e]">Chiya Ghar is our little corner of Belbari for slowing down. We bring the taste of the hills to your table, with the easy warmth of a place that already feels like yours.</p>
              <Link to="/about" className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-[#493b2b] transition hover:gap-3">A little more about us <ArrowRight size={16} /></Link>
              <div className="mt-9 flex items-center gap-3 border-t border-[#30271d]/15 pt-5"><div className="flex gap-0.5 text-[#a78144]">{Array.from({ length: 5 }, (_, index) => <Star key={index} size={13} fill="currentColor" />)}</div><span className="text-xs text-[#756b5e]">Good tea. Good people. Every day.</span></div>
            </motion.div>
          </div>
        </section>

        {/* Special / combos */}
        {combos.length > 0 && <section className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-20 lg:px-12">
          <SectionHeading eyebrow="A lovely little deal" title="Make it a combo." detail="Your favourite cup, paired with something lovely from our kitchen." />
          <div className="grid gap-4 md:grid-cols-2">
            {combos.slice(0, 2).map((combo) => <article key={combo._id} className="grid overflow-hidden rounded-2xl bg-[#30271d] text-[#f7f0e5] sm:grid-cols-[.85fr_1fr]">
              <div className="min-h-48 overflow-hidden"><img src={combo.image} alt={combo.title} loading="lazy" className="h-full w-full object-cover" /></div>
              <div className="flex flex-col justify-center p-5 sm:p-7"><p className="mb-2 text-[10px] font-bold uppercase tracking-[.2em] text-[#e9bd75]">{combo.isTodaysSpecial ? "Today's special" : (combo.badge || 'Combo for two')}</p><h3 className="font-display text-xl font-semibold">{combo.title}</h3><p className="mt-2 text-xs leading-5 text-white/65">{combo.itemsText}</p><div className="mt-5 flex items-center justify-between gap-3"><span className="font-semibold">Rs. {combo.comboPrice} {combo.originalPrice > combo.comboPrice && <del className="ml-1 text-xs font-normal text-white/45">Rs. {combo.originalPrice}</del>}</span><button type="button" onClick={() => addCombo(combo)} className="inline-flex items-center gap-2 rounded-full bg-[#e9bd75] px-4 py-2 text-xs font-bold text-[#282319] transition hover:bg-[#f5d493]"><ShoppingBag size={14} /> Add combo</button></div></div>
            </article>)}
          </div>
        </section>}

        {/* Intentional CTA */}
        <section className="px-5 pb-14 sm:px-8 sm:pb-20 lg:px-12">
          <div className="relative mx-auto max-w-7xl overflow-hidden rounded-2xl bg-[#30271d] px-6 py-10 text-center text-[#f7f0e5] sm:px-12 sm:py-14">
            <div className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full border border-white/10" /><div className="pointer-events-none absolute -right-2 -top-10 h-44 w-44 rounded-full border border-white/10" />
            <p className="mb-3 text-[10px] font-bold uppercase tracking-[.22em] text-[#e9bd75]">Your table is waiting</p>
            <h2 className="font-display text-3xl font-semibold tracking-[-.035em] sm:text-4xl">Chiya tastes better together.</h2>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-white/65">Drop in when the kettle is on, or save your favourite spot for the whole gang.</p>
            <div className="mt-7 flex flex-wrap justify-center gap-3"><Link to="/booking" className="inline-flex items-center gap-2 rounded-full bg-[#e9bd75] px-5 py-3 text-sm font-bold text-[#282319] transition hover:bg-[#f5d493]"><CalendarDays size={16} /> Book a table</Link><Link to="/contact" className="inline-flex items-center gap-2 rounded-full border border-white/30 px-5 py-3 text-sm font-semibold transition hover:bg-white/10"><Check size={15} /> Find us in Belbari</Link></div>
          </div>
        </section>
      </div>
    </AnimatedPage>
  )
}

export default Home
