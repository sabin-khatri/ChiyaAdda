export function isNotificationSupported() {
  return typeof window !== 'undefined' && 'Notification' in window
}

export async function requestNotificationPermission() {
  if (!isNotificationSupported()) return 'unsupported'
  if (Notification.permission === 'granted') return 'granted'
  if (Notification.permission === 'denied') return 'denied'
  return Notification.requestPermission()
}

export async function showBrowserNotification(title, options = {}) {
  if (!isNotificationSupported() || Notification.permission !== 'granted') return false
  const payload = {
    icon: '/images/logo.png',
    badge: '/images/logo.png',
    ...options,
  }
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration()
      if (reg?.showNotification) {
        await reg.showNotification(title, payload)
        return true
      }
    }
    new Notification(title, payload)
    return true
  } catch {
    return false
  }
}
