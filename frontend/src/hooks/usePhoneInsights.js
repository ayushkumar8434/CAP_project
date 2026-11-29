import { useEffect, useState } from 'react'
import { API_BASE_URL } from '../config'

// One request for a whole grid of cards: { [phoneId]: { verdict, diffPercent } }
export function usePhoneInsights(phones) {
  const [insights, setInsights] = useState({})
  const key = phones.map((p) => p._id).join(',')

  useEffect(() => {
    if (!key) return undefined
    let cancelled = false
    fetch(`${API_BASE_URL}/phones/insights?ids=${key}`)
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled && d.success) setInsights(d.insights)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [key])

  return insights
}
