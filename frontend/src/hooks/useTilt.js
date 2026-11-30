import { useCallback } from 'react'

// Tilts an element toward the pointer, with a shine that follows it.
// Only for mouse users who have not asked for reduced motion.
export function useTilt(max = 7) {
  const canTilt = () =>
    window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const onPointerMove = useCallback(
    (e) => {
      if (!canTilt()) return
      const el = e.currentTarget
      const r = el.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width
      const y = (e.clientY - r.top) / r.height
      el.style.setProperty('--rx', `${((0.5 - y) * max).toFixed(2)}deg`)
      el.style.setProperty('--ry', `${((x - 0.5) * max).toFixed(2)}deg`)
      el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`)
      el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`)
    },
    [max],
  )

  const onPointerLeave = useCallback((e) => {
    const el = e.currentTarget
    el.style.setProperty('--rx', '0deg')
    el.style.setProperty('--ry', '0deg')
  }, [])

  return { onPointerMove, onPointerLeave }
}
