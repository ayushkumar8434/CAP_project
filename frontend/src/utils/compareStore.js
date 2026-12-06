import { useSyncExternalStore } from 'react'

// Up to 3 phones the user wants to compare. Kept in localStorage so it survives a refresh.
export const MAX_COMPARE = 3
const KEY = 'compare'
let cachedRaw = null
let cachedList = []

function read() {
  const raw = localStorage.getItem(KEY) || '[]'
  // useSyncExternalStore needs the same array back until something really changes.
  if (raw !== cachedRaw) {
    cachedRaw = raw
    try {
      cachedList = JSON.parse(raw)
    } catch {
      cachedList = []
    }
  }
  return cachedList
}

function write(list) {
  localStorage.setItem(KEY, JSON.stringify(list))
  window.dispatchEvent(new Event('compare-changed'))
}

function subscribe(cb) {
  window.addEventListener('compare-changed', cb)
  window.addEventListener('storage', cb)
  return () => {
    window.removeEventListener('compare-changed', cb)
    window.removeEventListener('storage', cb)
  }
}

export const useCompareList = () => useSyncExternalStore(subscribe, read, () => [])

/** Adds or removes a phone. Returns 'added', 'removed' or 'full'. */
export function toggleCompare(phone) {
  const list = read()
  if (list.some((p) => p._id === phone._id)) {
    write(list.filter((p) => p._id !== phone._id))
    return 'removed'
  }
  if (list.length >= MAX_COMPARE) return 'full'
  write([...list, { _id: phone._id, title: phone.title, image: phone.images?.[0] ?? null, price: phone.price }])
  return 'added'
}

export const clearCompare = () => write([])
export const removeFromCompare = (id) => write(read().filter((p) => p._id !== id))
