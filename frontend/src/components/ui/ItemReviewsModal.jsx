import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Star, X, MessageSquare } from 'lucide-react'
import useBodyScrollLock from '../../hooks/useBodyScrollLock'
import { getMenuReviews, submitMenuReview } from '../../lib/api'
import toast from 'react-hot-toast'

const ItemReviewsModal = ({ item, onClose, onReviewAdded }) => {
  useBodyScrollLock(Boolean(item))
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({ customerName: '', rating: 5, comment: '' })

  useEffect(() => {
    if (!item) return
    let active = true
    getMenuReviews(item.id)
      .then((list) => { if (active) setReviews(list) })
      .catch(() => { if (active) setReviews([]) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [item])

  if (!item) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.customerName.trim()) {
      toast.error('Please enter your name.')
      return
    }
    setSubmitting(true)
    try {
      const res = await submitMenuReview(item.id, form)
      setReviews((curr) => [res.review, ...curr])
      setForm({ customerName: '', rating: 5, comment: '' })
      onReviewAdded?.(item.id, res.ratingAvg, res.ratingCount)
      toast.success('Thanks for reviewing!')
    } catch (err) {
      toast.error(err.message || 'Could not submit review.')
    } finally {
      setSubmitting(false)
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 backdrop-blur-sm p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white border-2 border-chiya-ink rounded-3xl shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 bg-chiya-cream border-b-2 border-chiya-ink/10">
          <div className="flex items-center gap-3 min-w-0">
            <img src={item.image} alt={item.name} className="w-11 h-11 rounded-xl object-cover border border-chiya-ink/20" />
            <div className="min-w-0">
              <h3 className="font-display font-black text-base text-chiya-ink truncate">{item.name}</h3>
              <p className="text-xs font-bold text-chiya-orange flex items-center gap-1">
                <Star size={12} fill="currentColor" />
                {item.ratingCount ? `${item.ratingAvg} (${item.ratingCount} reviews)` : 'Be the first to review'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-full hover:bg-black/5 cursor-pointer">
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          <form onSubmit={handleSubmit} className="bg-chiya-cream/60 border border-chiya-ink/15 rounded-2xl p-4 space-y-3">
            <p className="text-xs font-display font-black uppercase text-chiya-ink/70">Leave a Rating</p>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, rating: star }))}
                  className="p-1 cursor-pointer transition-transform hover:scale-110"
                >
                  <Star
                    size={22}
                    className={star <= form.rating ? 'text-chiya-yellow' : 'text-chiya-ink/20'}
                    fill={star <= form.rating ? 'currentColor' : 'none'}
                  />
                </button>
              ))}
              <span className="ml-2 text-xs font-bold text-chiya-ink/70">{form.rating}/5</span>
            </div>
            <input
              type="text"
              required
              placeholder="Your Name"
              value={form.customerName}
              onChange={(e) => setForm((f) => ({ ...f, customerName: e.target.value }))}
              className="w-full px-3.5 py-2 rounded-xl border border-chiya-ink/20 bg-white text-sm font-semibold"
            />
            <textarea
              rows="2"
              placeholder="How did it taste? (Optional)"
              value={form.comment}
              onChange={(e) => setForm((f) => ({ ...f, comment: e.target.value }))}
              className="w-full px-3.5 py-2 rounded-xl border border-chiya-ink/20 bg-white text-sm resize-none"
            />
            <button type="submit" disabled={submitting} className="btn-primary py-2 px-4 text-xs">
              {submitting ? 'Submitting...' : 'Post Review'}
            </button>
          </form>

          <div className="space-y-3">
            <p className="text-xs font-display font-black uppercase text-chiya-ink/60 flex items-center gap-1.5">
              <MessageSquare size={13} /> Guest Reviews
            </p>
            {loading ? (
              <p className="text-xs text-chiya-ink/55">Loading reviews...</p>
            ) : reviews.length === 0 ? (
              <p className="text-xs text-chiya-ink/55">No reviews yet. Share your experience above!</p>
            ) : (
              reviews.map((rev) => (
                <div key={rev._id} className="p-3.5 rounded-2xl border border-chiya-ink/10 bg-white space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-display font-black text-xs text-chiya-ink">{rev.customerName}</span>
                    <span className="text-xs font-bold text-chiya-orange">{'★'.repeat(rev.rating)}</span>
                  </div>
                  {rev.comment && <p className="text-xs text-chiya-ink/75">{rev.comment}</p>}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}

export default ItemReviewsModal
