import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { API_BASE_URL } from '../../config'
import { usePageTitle } from '../../hooks/usePageTitle'
import { imageUrl, PLACEHOLDER_IMAGE } from '../../utils/images'
import { removeFromCompare } from '../../utils/compareStore'
import { Stars } from '../../components/Stars'
import './Compare.css'

const inr = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)
const CONDITION_RANK = { Excellent: 4, Good: 3, Fair: 2, Poor: 1 }
const STORAGE_RANK = { '64GB': 1, '128GB': 2, '256GB': 3, '512GB': 4, '1TB': 5 }

// Side by side: the best value in each row is marked, so the choice is easy.
function Compare() {
  usePageTitle('Compare phones')
  const [params, setParams] = useSearchParams()
  const ids = useMemo(() => (params.get('ids') || '').split(',').filter(Boolean).slice(0, 3), [params])
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (ids.length === 0) return undefined
    let cancelled = false
    Promise.all(
      ids.map(async (id) => {
        const res = await fetch(`${API_BASE_URL}/phones/${id}`)
        const data = await res.json().catch(() => ({}))
        if (!res.ok || !data.success) return null
        const [rev, ins] = await Promise.all([
          fetch(`${API_BASE_URL}/reviews/seller/${data.phone.seller?._id}`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
          fetch(`${API_BASE_URL}/phones/${id}/insights`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        ])
        return { phone: data.phone, reviews: rev, insight: ins?.insight ?? null }
      }),
    )
      .then((list) => {
        if (cancelled) return
        setRows(list.filter(Boolean))
        setError(list.some((x) => !x) ? 'One of the phones could not be loaded, so it was left out.' : '')
      })
      .catch(() => !cancelled && setError('Could not load the phones. Please try again.'))
    return () => {
      cancelled = true
    }
  }, [ids])

  const drop = (id) => {
    removeFromCompare(id)
    setParams({ ids: ids.filter((x) => x !== id).join(',') })
  }

  if (ids.length < 2) {
    return (
      <main className="cmpp-page">
        <div className="cmpp-inner cmpp-empty">
          <h1>Compare phones</h1>
          <p>Pick at least 2 phones with the compare button on a phone card, then come back here.</p>
          <Link to="/phones" className="np-button np-button--primary">Browse phones</Link>
        </div>
      </main>
    )
  }

  // The best value in a row gets a green mark. Ties mark everyone.
  const best = (pick, dir) => {
    if (!rows) return null
    const values = rows.map((r) => pick(r))
    const valid = values.filter((v) => v != null)
    return valid.length ? (dir === 'min' ? Math.min(...valid) : Math.max(...valid)) : null
  }
  const lines = rows
    ? [
        { label: 'Price', pick: (r) => r.phone.price, show: (r) => inr(r.phone.price), dir: 'min' },
        { label: 'Condition', pick: (r) => CONDITION_RANK[r.phone.condition], show: (r) => r.phone.condition, dir: 'max' },
        { label: 'Storage', pick: (r) => STORAGE_RANK[r.phone.storage], show: (r) => r.phone.storage, dir: 'max' },
        { label: 'Brand', pick: () => null, show: (r) => r.phone.brand },
        { label: 'Seller', pick: () => null, show: (r) => r.phone.seller?.name || '-' },
        {
          label: 'Seller rating',
          pick: (r) => r.reviews?.average ?? null,
          show: (r) => (r.reviews?.count ? <span className="cmpp-rating"><Stars value={r.reviews.average} size={14} /> {r.reviews.average.toFixed(1)} ({r.reviews.count})</span> : 'No reviews yet'),
          dir: 'max',
        },
        {
          label: 'Price check',
          pick: (r) => (typeof r.insight?.diffPercent === 'number' ? -r.insight.diffPercent : null),
          show: (r) => {
            const i = r.insight
            if (!i || typeof i.diffPercent !== 'number') return 'Not enough similar phones'
            if (i.verdict === 'great') return `${Math.abs(i.diffPercent)}% below typical`
            if (i.verdict === 'high') return `${Math.abs(i.diffPercent)}% above typical`
            return 'Close to typical'
          },
          dir: 'max',
        },
        { label: 'Status', pick: () => null, show: (r) => (r.phone.status === 'available' ? 'Available' : 'Sold') },
      ]
    : []

  return (
    <main className="cmpp-page">
      <div className="cmpp-inner">
        <Link to="/phones" className="cmpp-back">← Back to Browse</Link>
        <h1>Compare phones</h1>
        {error && <p className="cmpp-error" role="alert">{error}</p>}
        {!rows && !error && <p>Loading...</p>}
        {rows && (
          <div className="cmpp-scroll">
            <table className="cmpp-table" style={{ '--cols': rows.length }}>
              <thead>
                <tr>
                  <th />
                  {rows.map(({ phone }) => (
                    <th key={phone._id}>
                      <Link to={`/phones/${phone._id}`} className="cmpp-head">
                        <img src={imageUrl(phone.images?.[0])} alt="" onError={(e) => { e.currentTarget.src = PLACEHOLDER_IMAGE }} />
                        <strong>{phone.title}</strong>
                      </Link>
                      <button type="button" className="cmpp-remove" onClick={() => drop(phone._id)}>Remove</button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lines.map((line) => {
                  const top = line.dir ? best(line.pick, line.dir) : null
                  const allSame = line.dir && rows.every((r) => line.pick(r) === line.pick(rows[0]))
                  return (
                    <tr key={line.label}>
                      <th scope="row">{line.label}</th>
                      {rows.map((r) => {
                        const v = line.pick(r)
                        const isBest = line.dir && top != null && v === top && !allSame
                        return (
                          <td key={r.phone._id} className={isBest ? 'is-best' : ''}>
                            {line.show(r)}
                            {isBest && <small>Best</small>}
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  )
}

export default Compare
