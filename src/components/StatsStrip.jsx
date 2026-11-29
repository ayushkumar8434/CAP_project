import { useEffect, useState } from 'react'
import { API_BASE_URL } from '../config'
import { useReveal } from '../hooks/useReveal'
import './StatsStrip.css'

// Counts up to a number once it appears on screen.
function Count({ to }) {
  const [n, setN] = useState(0)

  useEffect(() => {
    if (!to) return undefined
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const t = setTimeout(() => setN(to), 0)
      return () => clearTimeout(t)
    }
    let frame
    const start = performance.now()
    const tick = (now) => {
      const p = Math.min(1, (now - start) / 1100)
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))))
      if (p < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [to])

  return <>{n.toLocaleString('en-IN')}</>
}

// Real numbers only: they come straight from the API.
function StatsStrip() {
  const reveal = useReveal()
  const [stats, setStats] = useState(null)

  useEffect(() => {
    Promise.all([
      fetch(`${API_BASE_URL}/phones?limit=50`).then((r) => r.json()),
      fetch(`${API_BASE_URL}/quotes/catalog`).then((r) => r.json()),
    ])
      .then(([phones, catalog]) => {
        if (!phones.success || !catalog.success) return
        setStats({
          phones: phones.totalPhones,
          brands: new Set(phones.phones.map((p) => p.brand)).size,
          models: Object.values(catalog.brands).reduce((sum, list) => sum + list.length, 0),
        })
      })
      .catch(() => {})
  }, [])

  if (!stats) return null
  const items = [
    [stats.phones, 'phones available to buy'],
    [stats.brands, 'brands in stock'],
    [stats.models, 'models we can price instantly'],
  ]
  return (
    <section ref={reveal} className="np-container stats reveal" aria-label="PocketPhone in numbers">
      {items.map(([value, label]) => (
        <div key={label}>
          <strong><Count to={value} /></strong>
          <span>{label}</span>
        </div>
      ))}
    </section>
  )
}

export default StatsStrip
