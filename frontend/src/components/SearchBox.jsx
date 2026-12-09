import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { API_BASE_URL } from '../config'

// The search box in the navbar, with suggestions as you type (brands first, then models people can buy now).
function SearchBox({ onNavigate }) {
  const navigate = useNavigate()
  const listId = useId()
  const [query, setQuery] = useState('')
  const [items, setItems] = useState([])
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const wrapRef = useRef(null)

  // Ask the server a moment after the last key press, and ignore answers that arrive late.
  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) return undefined
    let cancelled = false
    const timer = setTimeout(() => {
      fetch(`${API_BASE_URL}/phones/suggest?q=${encodeURIComponent(q)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (cancelled || !d?.success) return
          setItems(d.suggestions)
          setActive(-1)
        })
        .catch(() => {})
    }, 200)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [query])

  useEffect(() => {
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [])

  const visible = open && query.trim().length >= 2 ? items : []

  function go(item) {
    setOpen(false)
    onNavigate?.()
    if (item) {
      setQuery(item.label)
      navigate(item.type === 'brand' ? `/phones?brand=${encodeURIComponent(item.label)}` : `/phones?q=${encodeURIComponent(item.label)}`)
    } else {
      const q = query.trim()
      navigate(q ? `/phones?q=${encodeURIComponent(q)}` : '/phones')
    }
  }

  function onKeyDown(e) {
    if (e.key === 'ArrowDown' && visible.length) {
      e.preventDefault()
      setActive((i) => (i + 1) % visible.length)
    } else if (e.key === 'ArrowUp' && visible.length) {
      e.preventDefault()
      setActive((i) => (i <= 0 ? visible.length - 1 : i - 1))
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  return (
    <form
      className="nb-search"
      role="search"
      ref={wrapRef}
      onSubmit={(e) => {
        e.preventDefault()
        go(active >= 0 ? visible[active] : null)
      }}
    >
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input
        type="search"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder="Search phones, e.g. iPhone 13"
        aria-label="Search phones"
        role="combobox"
        aria-expanded={visible.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
      />
      {visible.length > 0 && (
        <ul className="nb-suggest" id={listId} role="listbox">
          {visible.map((s, i) => (
            <li
              key={`${s.type}-${s.label}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className={i === active ? 'is-active' : ''}
              onMouseDown={(e) => {
                e.preventDefault()
                go(s)
              }}
              onMouseEnter={() => setActive(i)}
            >
              <span>{s.label}</span>
              <small>{s.type === 'brand' ? 'Brand' : `${s.count} for sale`}</small>
            </li>
          ))}
        </ul>
      )}
    </form>
  )
}

export default SearchBox
