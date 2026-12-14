import { useSyncExternalStore } from 'react'

const STEAM_COUNT = 5

const getSteamEnabled = () => (
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
  !window.matchMedia('(pointer: coarse)').matches
)

const subscribeToMotionPreferences = (callback) => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const coarsePointer = window.matchMedia('(pointer: coarse)')
  reduceMotion.addEventListener('change', callback)
  coarsePointer.addEventListener('change', callback)
  return () => {
    reduceMotion.removeEventListener('change', callback)
    coarsePointer.removeEventListener('change', callback)
  }
}

const FloatingSteam = () => {
  const enabled = useSyncExternalStore(subscribeToMotionPreferences, getSteamEnabled, () => false)

  if (!enabled) return null

  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden" aria-hidden>
      {Array.from({ length: STEAM_COUNT }).map((_, i) => (
        <span
          key={i}
          className="steam-particle absolute bottom-0 rounded-full bg-white/15 blur-xl"
          style={{
            left: `${12 + i * 18}%`,
            width: `${36 + i * 8}px`,
            height: `${54 + i * 10}px`,
            animationDelay: `${i * 2.5}s`,
            animationDuration: `${14 + i * 2}s`,
          }}
        />
      ))}
    </div>
  )
}

export default FloatingSteam
