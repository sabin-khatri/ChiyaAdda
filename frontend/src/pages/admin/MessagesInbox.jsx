import { useEffect, useState } from 'react'
import { Check, Mail, Phone, RefreshCw } from 'lucide-react'
import AnimatedPage from '../../components/layout/AnimatedPage'
import { getAdminMessages, updateAdminMessage } from '../../lib/api'
import useAuthStore from '../../store/authStore'
import toast from 'react-hot-toast'

const USE_MOCK = import.meta.env.VITE_USE_MOCK_API !== 'false'

const MessagesInbox = () => {
  const logout = useAuthStore((state) => state.logout)
  const [messages, setMessages] = useState([])
  const [filter, setFilter] = useState('All')
  const [loading, setLoading] = useState(!USE_MOCK)

  const loadMessages = async () => {
    if (USE_MOCK) return
    setLoading(true)
    try {
      setMessages(await getAdminMessages())
    } catch (error) {
      const msg = error.message || 'Could not load customer messages.'
      toast.error(msg)
      if (msg.toLowerCase().includes('session expired')) logout()
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (USE_MOCK) return
    let active = true
    getAdminMessages()
      .then((data) => { if (active) setMessages(data) })
      .catch((error) => {
        if (!active) return
        const msg = error.message || 'Could not load customer messages.'
        toast.error(msg)
        if (msg.toLowerCase().includes('session expired')) logout()
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [logout])

  const handleToggleStatus = async (msg) => {
    const nextStatus = msg.status === 'Resolved' ? 'Unread' : 'Resolved'
    try {
      const updated = await updateAdminMessage(msg._id, nextStatus)
      setMessages((curr) => curr.map((item) => (item._id === msg._id ? updated : item)))
      toast.success(`Marked as ${nextStatus}`)
    } catch (error) {
      toast.error(error.message || 'Could not update message.')
    }
  }

  const filtered = messages.filter((m) => filter === 'All' || m.status === filter)

  return (
    <AnimatedPage className="space-y-6 p-1">
      <div className="flex flex-wrap justify-between items-center gap-4 border-b-2 border-chiya-ink/10 pb-6">
        <div>
          <h1 className="text-3xl font-display font-black text-chiya-ink">✉️ Customer Inbox</h1>
          <p className="text-sm font-sans font-medium text-chiya-ink/65 mt-1">
            Messages, feedback, and catering inquiries sent from the Contact page.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!USE_MOCK && (
            <button
              type="button"
              onClick={loadMessages}
              className="px-3.5 py-2 rounded-xl text-xs font-display font-black uppercase border-2 border-chiya-ink bg-chiya-cream hover:bg-chiya-yellow cursor-pointer inline-flex items-center gap-1.5"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Sync
            </button>
          )}
          {['All', 'Unread', 'Resolved'].map((tab) => (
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
          Connect the live backend (`VITE_USE_MOCK_API=false`) to view customer messages.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((msg) => {
            const isResolved = msg.status === 'Resolved'
            return (
              <div
                key={msg._id}
                className="bg-white border-2 border-chiya-ink rounded-[2rem] p-6 shadow-[6px_6px_0px_0px_var(--color-ink)] flex flex-col md:flex-row justify-between gap-4"
              >
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-display font-black uppercase border border-chiya-ink ${
                      isResolved ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-800'
                    }`}>
                      {msg.status}
                    </span>
                    <span className="text-xs text-chiya-ink/50 font-mono">
                      {new Date(msg.createdAt).toLocaleString('en-US')}
                    </span>
                  </div>
                  <h3 className="text-lg font-display font-black text-chiya-ink">{msg.subject}</h3>
                  <p className="text-sm text-chiya-ink/80 whitespace-pre-line">{msg.message}</p>
                  <div className="flex flex-wrap gap-4 pt-2 text-xs font-bold text-chiya-ink/70">
                    <span>From: {msg.name}</span>
                    <a href={`mailto:${msg.email}`} className="inline-flex items-center gap-1 hover:text-chiya-orange">
                      <Mail size={12} /> {msg.email}
                    </a>
                    {msg.phone && (
                      <a href={`tel:${msg.phone}`} className="inline-flex items-center gap-1 hover:text-chiya-orange">
                        <Phone size={12} /> {msg.phone}
                      </a>
                    )}
                  </div>
                </div>

                <div className="flex items-start">
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(msg)}
                    className={`px-4 py-2 rounded-xl border-2 border-chiya-ink text-xs font-display font-black uppercase cursor-pointer inline-flex items-center gap-1.5 transition ${
                      isResolved
                        ? 'bg-chiya-cream text-chiya-ink hover:bg-chiya-yellow'
                        : 'bg-green-50 text-green-700 hover:bg-green-500 hover:text-white'
                    }`}
                  >
                    <Check size={14} /> {isResolved ? 'Reopen' : 'Mark Resolved'}
                  </button>
                </div>
              </div>
            )
          })}

          {!loading && filtered.length === 0 && (
            <div className="bg-white border-2 border-dashed border-chiya-ink rounded-3xl p-12 text-center text-chiya-ink/55 font-semibold">
              No messages in your inbox.
            </div>
          )}
        </div>
      )}
    </AnimatedPage>
  )
}

export default MessagesInbox
