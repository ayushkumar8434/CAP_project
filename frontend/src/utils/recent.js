// The last phones the user opened, newest first. Kept in the browser only.
const KEY = 'recentlyViewed'
const MAX = 8

export function getRecent() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

export function trackViewed(phone) {
  if (!phone?._id) return
  const entry = { _id: phone._id, title: phone.title, price: phone.price, image: phone.images?.[0] ?? null, condition: phone.condition }
  const list = [entry, ...getRecent().filter((p) => p._id !== phone._id)].slice(0, MAX)
  localStorage.setItem(KEY, JSON.stringify(list))
}
