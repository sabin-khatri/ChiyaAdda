import { io } from 'socket.io-client'

const USE_MOCK = import.meta.env.VITE_USE_MOCK_API !== 'false'
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

let socketInstance = null

export function getSocket() {
  if (USE_MOCK) return null
  if (!socketInstance) {
    socketInstance = io(API_BASE_URL || undefined, {
      autoConnect: true,
      transports: ['websocket', 'polling'],
    })
  }
  return socketInstance
}

export function joinAdminSocketRoom() {
  const socket = getSocket()
  if (!socket) return null
  const token = sessionStorage.getItem('chiya_admin_token') || ''
  if (token) {
    socket.emit('join:admin', token)
  }
  return socket
}

export function joinOrderSocketRoom(orderRef) {
  const socket = getSocket()
  if (!socket || !orderRef) return null
  socket.emit('join:order', orderRef)
  return socket
}

export function joinTableSocketRoom(sessionCode) {
  const socket = getSocket()
  if (!socket || !sessionCode) return null
  socket.emit('join:table', sessionCode)
  return socket
}
