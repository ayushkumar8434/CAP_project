import { useEffect, useRef, useState } from 'react'

// Counts from the previous number to the new one. With reduced motion it just shows the new number.
export function useCountUp(target, duration = 800) {
  const [value, setValue] = useState(target)
  const from = useRef(target)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      from.current = target
      const t = setTimeout(() => setValue(target), 0)
      return () => clearTimeout(t)
    }
    const start = performance.now()
    const begin = from.current
    let frame
    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - p, 3)
      setValue(Math.round(begin + (target - begin) * eased))
      if (p < 1) frame = requestAnimationFrame(tick)
      else from.current = target
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, duration])

  return value
}
