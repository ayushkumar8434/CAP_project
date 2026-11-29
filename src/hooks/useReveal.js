import { useCallback, useRef } from 'react'

// Fades an element in once it scrolls into view. Returns a callback ref, so it also works for
// sections that render later (for example after data loads). With reduced motion it shows at once.
export function useReveal() {
  const observerRef = useRef(null)

  return useCallback((el) => {
    observerRef.current?.disconnect()
    observerRef.current = null
    if (!el) return

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
      el.classList.add('is-in')
      return
    }

    // Failsafe: content must never stay hidden, even if the observer never fires.
    const failsafe = setTimeout(() => el.classList.add('is-in'), 4000)

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.classList.add('is-in')
          clearTimeout(failsafe)
          observer.disconnect()
        }
      },
      { threshold: 0.05 },
    )
    observer.observe(el)
    const stop = observer.disconnect.bind(observer)
    observer.disconnect = () => {
      clearTimeout(failsafe)
      stop()
    }
    observerRef.current = observer
  }, [])
}
