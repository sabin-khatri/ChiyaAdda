import { useEffect, useState } from 'react'
import { Calendar, CheckCircle2, MessageCircle, RefreshCw, Users, XCircle } from 'lucide-react'
import AnimatedPage from '../../components/layout/AnimatedPage'
import { getAdminBookings, updateAdminBooking } from '../../lib/api'
import { joinAdminSocketRoom } from '../../lib/socket'
import useAuthStore from '../../store/authStore'
import toast from 'react-hot-toast'

const USE_MOCK = import.meta.env.VITE_USE_MOCK_API !== 'false'

const getTodayDate = () => {
  const date = new Date()
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 10)
}

const BookingsManager = () => {
  const logout = useAuthStore((state) => state.logout)
  const [bookings, setBookings] = useState([])
  const [filter, setFilter] = useState('All')
  const [loading, setLoading] = useState(!USE_MOCK)

  const loadBookings = async () => {
    if (USE_MOCK) return
    setLoading(true)
    try {
      const data = await getAdminBookings()
      setBookings(data)
    } catch (error) {
      const msg = error.message || 'Could not load bookings.'
      toast.error(msg)
      if (msg.toLowerCase().includes('session expired')) logout()
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (USE_MOCK) return
    let active = true
    getAdminBookings()
      .then((data) => { if (active) setBookings(data) })
      .catch((error) => {
        if (!active) return
        const msg = error.message || 'Could not load bookings.'
        toast.error(msg)
        if (msg.toLowerCase().includes('session expired')) logout()
      })
      .finally(() => { if (active) setLoading(false) })

    const socket = joinAdminSocketRoom()
    const handleNewBooking = (booking) => {
      if (!active || !booking?.bookingRef) return
      setBookings((curr) => (curr.some((b) => b.bookingRef === booking.bookingRef) ? curr : [booking, ...curr]))
      toast.success(`New table booking: ${booking.selectedTable} (${booking.name})`, { icon: '🪑' })
    }
    socket?.on('booking:new', handleNewBooking)

    return () => {
      active = false
      socket?.off('booking:new', handleNewBooking)
    }
  }, [logout])

  const handleStatusChange = async (bookingRef, status) => {
    try {
      const updated = await updateAdminBooking(bookingRef, status)
      setBookings((curr) => curr.map((b) => (b.bookingRef === bookingRef ? updated : b)))
      toast.success(`Booking ${bookingRef} marked as ${status}.`)
    } catch (error) {
      toast.error(error.message || 'Could not update booking.')
    }
  }

  const today = getTodayDate()
  const filtered = bookings.filter((b) => {
    if (filter === 'Today') return b.date === today
    if (filter === 'Confirmed' || filter === 'Cancelled') return b.status === filter
    return true
  })

  return (
    <AnimatedPage className="space-y-6 p-1">
      <div className="flex flex-wrap justify-between items-center gap-4 border-b-2 border-chiya-ink/10 pb-6">
        <div>
          <h1 className="text-3xl font-display font-black text-chiya-ink">🪑 Table Bookings</h1>
          <p className="text-sm font-sans font-medium text-chiya-ink/65 mt-1">
            Manage table reservations for Chiya Ghar Belbari.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!USE_MOCK && (
            <button
              type="button"
              onClick={loadBookings}
              className="px-3.5 py-2 rounded-xl text-xs font-display font-black uppercase border-2 border-chiya-ink bg-chiya-cream hover:bg-chiya-yellow cursor-pointer inline-flex items-center gap-1.5"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Sync
            </button>
          )}
          {['All', 'Today', 'Confirmed', 'Cancelled'].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-4 py-2 rounded-xl text-xs font-display font-black uppercase border-2 border-chiya-ink cursor-pointer transition ${
                filter === tab ? 'bg-chiya-orange text-white shadow-pop' : 'bg-white text-chiya-ink hover:bg-chiya-cream'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {USE_MOCK ? (
        <div className="bg-white border-2 border-chiya-ink rounded-3xl p-8 text-center text-chiya-ink/65 font-semibold">
          Connect the live backend (`VITE_USE_MOCK_API=false`) to view and manage customer table bookings.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filtered.map((booking) => {
            const isConfirmed = booking.status === 'Confirmed'
            return (
              <div
                key={booking.bookingRef}
                className="bg-white border-2 border-chiya-ink rounded-[2rem] p-6 shadow-[6px_6px_0px_0px_var(--color-ink)] flex flex-col justify-between gap-4"
              >
                <div className="flex justify-between items-start gap-4">
                  <div>
                    <span className="font-mono text-xs font-black text-chiya-orange">{booking.bookingRef}</span>
                    <h3 className="text-lg font-display font-black text-chiya-ink mt-0.5">{booking.name}</h3>
                    <p className="text-xs font-bold text-chiya-ink/60">{booking.phone}</p>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-[10px] font-display font-black uppercase border-2 border-chiya-ink inline-flex items-center gap-1 ${
                    isConfirmed ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                  }`}>
                    {isConfirmed ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                    {booking.status}
                  </span>
                </div>

                <div className="bg-chiya-cream/60 rounded-2xl p-4 grid grid-cols-3 gap-2 text-xs font-bold text-chiya-ink">
                  <div>
                    <p className="text-[10px] uppercase text-chiya-ink/50">Date</p>
                    <p className="flex items-center gap-1 mt-0.5"><Calendar size={12} /> {booking.date}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-chiya-ink/50">Time Slot</p>
                    <p className="mt-0.5">{booking.timeSlot}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-chiya-ink/50">Table / Guests</p>
                    <p className="flex items-center gap-1 mt-0.5"><Users size={12} /> {booking.selectedTable} ({booking.guests})</p>
                  </div>
                </div>

                {booking.requests && (
                  <p className="text-xs text-chiya-ink/75 bg-chiya-yellow/20 px-3 py-2 rounded-xl border border-chiya-ink/15">
                    <span className="font-bold">Note:</span> {booking.requests}
                  </p>
                )}

                <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-chiya-ink/10">
                  {booking.phone && (
                    <a
                      href={`https://wa.me/977${String(booking.phone).replace(/\D/g, '')}?text=${encodeURIComponent(`Namaste ${booking.name}! Your Chiya Ghar Belbari reservation ${booking.bookingRef} for ${booking.selectedTable} (${booking.guests} guests) on ${booking.date} at ${booking.timeSlot} is ${booking.status}.`)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3.5 py-2 rounded-xl border-2 border-chiya-ink bg-green-50 text-green-700 hover:bg-green-500 hover:text-white text-xs font-display font-black uppercase transition cursor-pointer inline-flex items-center gap-1"
                    >
                      <MessageCircle size={13} /> WhatsApp
                    </a>
                  )}
                  {isConfirmed ? (
                    <button
                      type="button"
                      onClick={() => handleStatusChange(booking.bookingRef, 'Cancelled')}
                      className="px-4 py-2 rounded-xl border-2 border-chiya-ink bg-red-50 text-red-600 hover:bg-red-500 hover:text-white text-xs font-display font-black uppercase transition cursor-pointer"
                    >
                      Cancel Booking
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleStatusChange(booking.bookingRef, 'Confirmed')}
                      className="px-4 py-2 rounded-xl border-2 border-chiya-ink bg-green-50 text-green-700 hover:bg-green-500 hover:text-white text-xs font-display font-black uppercase transition cursor-pointer"
                    >
                      Re-Confirm
                    </button>
                  )}
                </div>
              </div>
            )
          })}

          {!loading && filtered.length === 0 && (
            <div className="col-span-full bg-white border-2 border-dashed border-chiya-ink rounded-3xl p-12 text-center text-chiya-ink/55 font-semibold">
              No table bookings found for this filter.
            </div>
          )}
        </div>
      )}
    </AnimatedPage>
  )
}

export default BookingsManager
