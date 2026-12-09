import { useSyncExternalStore } from 'react'
import './OfflineBanner.css'

const subscribe = (cb) => {
  window.addEventListener('online', cb)
  window.addEventListener('offline', cb)
  return () => {
    window.removeEventListener('online', cb)
    window.removeEventListener('offline', cb)
  }
}

// Shown only while the phone has no internet.
function OfflineBanner() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true)
  if (online) return null
  return (
    <div className="ob" role="status">
      You are offline. Your cart is saved on this phone. Prices and availability are checked again when you are back online.
    </div>
  )
}

export default OfflineBanner
