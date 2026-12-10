import { useEffect, useRef, useState, type RefObject } from 'react'
import { animate } from 'motion'
import confetti from 'canvas-confetti'

export const reducedMotion = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

// Where a tapped card was, so the circle page can grow out of it.
export const shared: { rect: DOMRect | null } = { rect: null }

export function useWidth<T extends HTMLElement>(): [RefObject<T | null>, number] {
  const ref = useRef<T>(null)
  const [w, setW] = useState(358)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setW(el.clientWidth || 358))
    ro.observe(el)
    setW(el.clientWidth || 358)
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

// Counts up from 0 to value.
export function NumberTicker({ value, decimals = 0, duration = 1.3 }: { value: number; decimals?: number; duration?: number }) {
  const [v, setV] = useState(reducedMotion() ? value : 0)
  useEffect(() => {
    if (reducedMotion()) { setV(value); return }
    const c = animate(0, value, { duration, ease: 'easeOut', onUpdate: setV })
    return () => c.stop()
  }, [value, duration])
  return <span>{v.toFixed(decimals)}</span>
}

const COLORS = ['#ff4a2b', '#ff2f92', '#b9a3ff', '#10b5a5', '#ffd23f', '#0e5a3a']
export function burst() {
  if (reducedMotion()) return
  confetti({ particleCount: 80, spread: 75, startVelocity: 45, origin: { x: 0.15, y: 0.75 }, colors: COLORS, disableForReducedMotion: true })
  confetti({ particleCount: 80, spread: 75, startVelocity: 45, origin: { x: 0.85, y: 0.75 }, colors: COLORS, disableForReducedMotion: true })
}
