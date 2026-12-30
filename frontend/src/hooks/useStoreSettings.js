import { useEffect, useState } from 'react'
import { siteContent } from '../data/siteContent'
import { getStoreSettings } from '../lib/api'

const defaultSettings = {
  ...siteContent.contact,
}

let cachedSettings = null
const listeners = new Set()

export function notifySettingsUpdated(nextSettings) {
  cachedSettings = { ...defaultSettings, ...nextSettings }
  listeners.forEach((fn) => fn(cachedSettings))
}

export default function useStoreSettings() {
  const [settings, setSettings] = useState(cachedSettings || defaultSettings)

  useEffect(() => {
    listeners.add(setSettings)
    if (!cachedSettings) {
      getStoreSettings()
        .then((remote) => {
          if (remote) notifySettingsUpdated(remote)
        })
        .catch(() => {})
    }
    return () => {
      listeners.delete(setSettings)
    }
  }, [])

  return settings
}
