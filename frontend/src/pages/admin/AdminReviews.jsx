import { useCallback, useEffect, useState } from 'react'
import { API_BASE_URL } from '../../config'
import { Stars } from '../../components/Stars'

const headers = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('authToken')}` })

// Reviews that people reported. The admin can hide a review (it then leaves the seller's average) or bring it back.
function AdminReviews() {
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    fetch(`${API_BASE_URL}/admin/reviews/reported`, { headers: headers() })
      .then(async (res) => {
        const d = await res.json().catch(() => ({}))
        if (!res.ok || !d.success) throw new Error(d.message || 'Could not load reported reviews.')
        setRows(d.reviews)
      })
      .catch((err) => setError(err.message))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function setHidden(id, hidden) {
    const res = await fetch(`${API_BASE_URL}/admin/reviews/${id}`, { method: 'PATCH', headers: headers(), body: JSON.stringify({ hidden }) })
    if (res.ok) load()
    else setError((await res.json().catch(() => ({}))).message || 'Could not update the review.')
  }

  if (error) return <p className="adm-error" role="alert">{error}</p>
  if (!rows) return <p>Loading...</p>
  return (
    <div className="adm-table-wrap">
      <table className="adm-table">
        <thead>
          <tr><th>Review</th><th>Buyer to seller</th><th>Reports</th><th>Action</th></tr>
        </thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan="4" className="adm-empty">Nothing reported. Good.</td></tr>}
          {rows.map((r) => (
            <tr key={r._id}>
              <td>
                <Stars value={r.rating} size={13} />
                <div>{r.comment || <em>No comment</em>}</div>
                <small>{r.phoneTitle}{r.hidden ? ' · HIDDEN' : ''}</small>
              </td>
              <td>{r.buyer?.name}<small>to {r.seller?.name}</small></td>
              <td>{r.reportCount}<small>{[...new Set(r.reports.map((x) => x.reason))].join(', ')}</small></td>
              <td>
                <button type="button" className="np-button np-button--secondary" onClick={() => setHidden(r._id, !r.hidden)}>
                  {r.hidden ? 'Show again' : 'Hide review'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default AdminReviews
