import { useCallback, useMemo, useRef, useState } from 'react'
import { ToastContext } from './toastContext'
import './Toast.css'

// Small messages that appear for a moment ("Added to cart") and a nicer replacement for window.confirm.
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const [ask, setAsk] = useState(null)
  const nextId = useRef(1)

  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), [])

  const toast = useCallback(
    (message, { type = 'success', action, actions } = {}) => {
      const id = nextId.current++
      const buttons = actions ?? (action ? [action] : [])
      setToasts((list) => [...list.slice(-2), { id, message, type, buttons }])
      setTimeout(() => dismiss(id), buttons.length ? 7000 : 3500)
    },
    [dismiss],
  )

  // Returns a promise that resolves true or false, like confirm() but styled.
  const confirm = useCallback(
    ({ title, message, confirmText = 'Yes', danger = false }) =>
      new Promise((resolve) => setAsk({ title, message, confirmText, danger, resolve })),
    [],
  )

  const answer = (value) => {
    ask?.resolve(value)
    setAsk(null)
  }

  const value = useMemo(() => ({ toast, confirm }), [toast, confirm])

  return (
    <ToastContext.Provider value={value}>
      {children}

      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast--${t.type}`} role="status">
            <span className="toast-icon" aria-hidden="true">{t.type === 'error' ? '!' : '✓'}</span>
            <span className="toast-text">{t.message}</span>
            {t.buttons.map((b) => (
              <button key={b.label} type="button" className="toast-action" onClick={() => { b.onClick(); dismiss(t.id) }}>
                {b.label}
              </button>
            ))}
            <button type="button" className="toast-close" aria-label="Dismiss" onClick={() => dismiss(t.id)}>×</button>
          </div>
        ))}
      </div>

      {ask && (
        <div className="ask-backdrop" onClick={() => answer(false)}>
          <div className="ask" role="alertdialog" aria-modal="true" aria-labelledby="ask-title" onClick={(e) => e.stopPropagation()}>
            <h2 id="ask-title">{ask.title}</h2>
            {ask.message && <p>{ask.message}</p>}
            <div className="ask-actions">
              <button type="button" className="ask-cancel" onClick={() => answer(false)}>Not now</button>
              <button type="button" autoFocus className={`ask-ok${ask.danger ? ' is-danger' : ''}`} onClick={() => answer(true)}>
                {ask.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  )
}
