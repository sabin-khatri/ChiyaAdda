/* eslint-disable no-unused-vars */
import React, { useState } from 'react'
import { motion } from 'framer-motion'
import { MapPin, Phone, Clock, Send, MessageCircle } from 'lucide-react'
import AnimatedPage from '../components/layout/AnimatedPage'
import useStoreSettings from '../hooks/useStoreSettings'
import useDocumentTitle from '../hooks/useDocumentTitle'
import { getShopOpenStatus } from '../utils/shopHours'
import { submitContactMessage } from '../lib/api'
import toast from 'react-hot-toast'

const Contact = () => {
  useDocumentTitle('Contact Us')
  const settings = useStoreSettings()
  const [sending, setSending] = useState(false)
  const openStatus = getShopOpenStatus()

  const handleSubmit = async (event) => {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)
    const payload = {
      name: String(formData.get('name') || ''),
      email: String(formData.get('email') || ''),
      phone: String(formData.get('phone') || ''),
      subject: String(formData.get('subject') || ''),
      message: String(formData.get('message') || ''),
    }
    setSending(true)
    try {
      const res = await submitContactMessage(payload)
      toast.success(res.message || 'Message sent! We will get back to you soon.')
      form.reset()
    } catch (error) {
      toast.error(error.message || 'Could not send message. Please try again.')
    } finally {
      setSending(false)
    }
  }

  return (
    <AnimatedPage className="min-h-screen bg-chiya-cream py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="text-center mb-16">
          <motion.h1 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-4xl md:text-5xl font-display font-black text-chiya-ink mb-4"
          >
            Get in Touch
          </motion.h1>
          <p className="text-chiya-ink/70 max-w-2xl mx-auto">
            We'd love to hear from you. Whether you have a question about our menu, reservations, or anything else, our team is ready to answer all your questions.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
          
          {/* Contact Info */}
          <motion.div 
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            className="lg:col-span-1 space-y-5"
          >
            <div className="public-surface-card bg-white p-6 sm:p-7 rounded-card-lg border-2 border-chiya-ink shadow-pop hover:-translate-y-1 transition-transform">
              <div className="w-12 h-12 bg-chiya-yellow text-chiya-ink rounded-full flex items-center justify-center mb-5 border-2 border-chiya-ink">
                <MapPin size={24} />
              </div>
              <h3 className="text-xl font-display font-black mb-2">Visit Us</h3>
              <p className="text-chiya-ink/70">{settings.address}</p>
            </div>
            
            <div className="public-surface-card bg-white p-6 sm:p-7 rounded-card-lg border-2 border-chiya-ink shadow-pop hover:-translate-y-1 transition-transform">
              <div className="w-12 h-12 bg-chiya-pink text-white rounded-full flex items-center justify-center mb-5 border-2 border-chiya-ink">
                <Phone size={24} />
              </div>
              <h3 className="text-xl font-display font-black mb-2">Call Us</h3>
              <p className="text-chiya-ink/70"><a className="hover:text-chiya-orange" href={`tel:${settings.phone.replaceAll(' ', '')}`}>{settings.phone}</a><br/><a className="hover:text-chiya-orange" href={`tel:${(settings.phoneAlt || '').replaceAll(' ', '')}`}>{settings.phoneAlt}</a></p>
            </div>
            
            <div className="public-surface-card bg-white p-6 sm:p-7 rounded-card-lg border-2 border-chiya-ink shadow-pop hover:-translate-y-1 transition-transform">
              <div className="w-12 h-12 bg-chiya-teal text-chiya-ink rounded-full flex items-center justify-center mb-5 border-2 border-chiya-ink">
                <Clock size={24} />
              </div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <h3 className="text-xl font-display font-black">Opening Hours</h3>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-display font-black uppercase border border-chiya-ink ${
                  openStatus.isOpen ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                }`}>
                  {openStatus.isOpen ? 'Open Now' : 'Closed'}
                </span>
              </div>
              <p className="text-chiya-ink/70">{settings.hoursWeekday}<br/>{settings.hoursWeekend}</p>
              <a
                href={`https://wa.me/${String(settings.phone || '9779800000000').replace(/[^0-9]/g, '')}?text=${encodeURIComponent('Namaste Chiya-Ghar Belbari! I would like to inquire about an order/booking.')}`}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-500 text-white text-xs font-display font-black border-2 border-chiya-ink hover:brightness-105 transition"
              >
                <MessageCircle size={15} /> WhatsApp Quick Chat
              </a>
            </div>
          </motion.div>

          {/* Contact Form */}
          <motion.div 
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            className="lg:col-span-2"
          >
            <div className="public-surface-card bg-white rounded-card-lg border-2 border-chiya-ink shadow-pop p-6 sm:p-10 h-full">
              <h2 className="text-2xl font-display font-black mb-3">Send us a message</h2>
              <p className="text-sm text-chiya-ink/60 mb-7">Questions, table events, or catering in Belbari? Send us a direct message below.</p>
              <form className="space-y-6" onSubmit={handleSubmit}>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div>
                    <label htmlFor="contact-name" className="block text-sm font-bold text-chiya-ink mb-2">Your Name</label>
                    <input id="contact-name" name="name" type="text" autoComplete="name" required className="w-full px-4 py-3 rounded-xl border-2 border-chiya-ink/15 bg-chiya-cream/40 focus:ring-2 focus:ring-chiya-orange/30 focus:border-chiya-orange outline-none transition" placeholder="Your name" />
                  </div>
                  <div>
                    <label htmlFor="contact-email" className="block text-sm font-bold text-chiya-ink mb-2">Email Address</label>
                    <input id="contact-email" name="email" type="email" autoComplete="email" required className="w-full px-4 py-3 rounded-xl border-2 border-chiya-ink/15 bg-chiya-cream/40 focus:ring-2 focus:ring-chiya-orange/30 focus:border-chiya-orange outline-none transition" placeholder="you@example.com" />
                  </div>
                  <div>
                    <label htmlFor="contact-phone" className="block text-sm font-bold text-chiya-ink mb-2">Phone (Optional)</label>
                    <input id="contact-phone" name="phone" type="tel" autoComplete="tel" className="w-full px-4 py-3 rounded-xl border-2 border-chiya-ink/15 bg-chiya-cream/40 focus:ring-2 focus:ring-chiya-orange/30 focus:border-chiya-orange outline-none transition" placeholder="98XXXXXXXX" />
                  </div>
                </div>
                <div>
                  <label htmlFor="contact-subject" className="block text-sm font-bold text-chiya-ink mb-2">Subject</label>
                  <input id="contact-subject" name="subject" type="text" required className="w-full px-4 py-3 rounded-xl border-2 border-chiya-ink/15 bg-chiya-cream/40 focus:ring-2 focus:ring-chiya-orange/30 focus:border-chiya-orange outline-none transition" placeholder="How can we help?" />
                </div>
                <div>
                  <label htmlFor="contact-message" className="block text-sm font-bold text-chiya-ink mb-2">Message</label>
                  <textarea id="contact-message" name="message" rows="5" required className="w-full px-4 py-3 rounded-xl border-2 border-chiya-ink/15 bg-chiya-cream/40 focus:ring-2 focus:ring-chiya-orange/30 focus:border-chiya-orange outline-none transition resize-y" placeholder="Write your message..." />
                </div>
                <button disabled={sending} className="btn-primary flex items-center justify-center gap-2 py-3 px-8">
                  {sending ? 'Sending...' : 'Send Message'} <Send size={18} />
                </button>
              </form>
            </div>
          </motion.div>
          
        </div>

        {/* Belbari Location Map */}
        <div className="mt-12 bg-white rounded-card-lg border-2 border-chiya-ink shadow-pop overflow-hidden">
          <div className="px-6 py-4 border-b border-chiya-ink/10 flex flex-wrap items-center justify-between gap-2 bg-chiya-cream/60">
            <div>
              <h2 className="text-lg font-display font-black text-chiya-ink">📍 Find Us in Belbari</h2>
              <p className="text-xs text-chiya-ink/65">{settings.address}</p>
            </div>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.address || 'Belbari Chowk, Morang, Nepal')}`}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-display font-black text-chiya-orange hover:underline"
            >
              Open in Google Maps →
            </a>
          </div>
          <iframe
            title="Chiya-Ghar Belbari Location Map"
            src={`https://maps.google.com/maps?q=${encodeURIComponent(settings.address || 'Belbari, Morang, Nepal')}&t=&z=15&ie=UTF8&iwloc=&output=embed`}
            className="w-full h-72 border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      </div>
    </AnimatedPage>
  )
}

export default Contact
