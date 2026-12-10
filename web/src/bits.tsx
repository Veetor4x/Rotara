import { useEffect, useRef, useState, type RefObject } from 'react'
import { animate } from 'motion'
import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import confetti from 'canvas-confetti'

export const reducedMotion = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

// Where a tapped card was, so the circle page can grow out of it.
export const shared: { rect: DOMRect | null; pendingPay: number | null } = { rect: null, pendingPay: null }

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

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

// Blur Fade: adapted from Magic UI (MIT, (c) Magic UI) https://magicui.design/docs/components/blur-fade
export function BlurFade({ children, className, delay = 0, duration = 0.4, offset = 6, blur = '5px' }: {
  children: ReactNode; className?: string; delay?: number; duration?: number; offset?: number; blur?: string
}) {
  return (
    <motion.div className={className}
      initial={{ y: -offset, opacity: 0, filter: `blur(${blur})` }}
      animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }}
      transition={{ delay: 0.04 + delay, duration, ease: 'easeOut' }}>
      {children}
    </motion.div>
  )
}

// A coin flies along a curved path from one element to another and leaves a short trail
// (in the spirit of Magic UI's Animated Beam; own implementation).
export async function flyCoin(from: Element | null, to: Element | null, o: { size?: number; text?: string } = {}) {
  if (!from || !to || reducedMotion()) return
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect()
  const ax = a.left + a.width / 2, ay = a.top + a.height / 2
  const bx = b.left + b.width / 2, by = b.top + b.height / 2
  const cx = (ax + bx) / 2, cy = Math.min(ay, by) - Math.max(90, Math.abs(bx - ax) * 0.35)
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('class', 'flow-svg')
  const path = document.createElementNS(ns, 'path')
  path.setAttribute('d', `M${ax},${ay} Q${cx},${cy} ${bx},${by}`)
  path.setAttribute('pathLength', '1')
  path.setAttribute('fill', 'none')
  path.setAttribute('stroke', '#ffb800')
  path.setAttribute('stroke-width', '5')
  path.setAttribute('stroke-linecap', 'round')
  path.setAttribute('stroke-dasharray', '0.25 1')
  path.setAttribute('stroke-dashoffset', '0.25')
  svg.appendChild(path)
  const size = o.size ?? 30
  const coin = document.createElement('div')
  coin.className = 'flow-coin'
  coin.style.cssText = `width:${o.text ? 'auto' : size + 'px'};height:${size}px;min-width:${size}px;margin:${-size / 2}px 0 0 ${-size / 2}px;font-size:${size * 0.42}px`
  coin.textContent = o.text ?? 'G'
  document.body.append(svg, coin)
  await animate(0, 1, {
    duration: 0.9, ease: [0.25, 0.7, 0.25, 1],
    onUpdate: (t) => {
      const x = (1 - t) ** 2 * ax + 2 * (1 - t) * t * cx + t * t * bx
      const y = (1 - t) ** 2 * ay + 2 * (1 - t) * t * cy + t * t * by
      coin.style.transform = `translate(${x}px,${y}px) scale(${1 + Math.sin(t * Math.PI) * 0.4}) rotate(${t * 360}deg)`
      path.setAttribute('stroke-dashoffset', String(0.25 - t * 1.25))
    },
  })
  coin.remove()
  await svg.animate({ opacity: [1, 0] }, { duration: 250 }).finished
  svg.remove()
}

export function pulse(el: Element | null) {
  if (el && !reducedMotion()) animate(el, { scale: [1, 1.22, 1] }, { duration: 0.4 })
}

// Tiny sparks where a main button is tapped (in the spirit of React Bits' Click Spark; own implementation).
export function installClickSpark() {
  const h = (e: PointerEvent) => {
    if (reducedMotion()) return
    const t = (e.target as Element | null)?.closest?.('.btn,.act,.dock button,.roundbtn,.vs-menu button') as HTMLButtonElement | null
    if (!t || t.disabled) return
    for (let i = 0; i < 8; i++) {
      const s = document.createElement('i')
      s.className = 'spark'
      s.style.left = e.clientX + 'px'
      s.style.top = e.clientY + 'px'
      s.style.background = COLORS[i % COLORS.length]
      document.body.appendChild(s)
      const ang = (Math.PI * 2 * i) / 8 + Math.random() * 0.4
      const d = 24 + Math.random() * 14
      const rot = ang + Math.PI / 2
      s.animate([
        { transform: `translate(-50%,-50%) rotate(${rot}rad)`, opacity: 1 },
        { transform: `translate(calc(-50% + ${Math.cos(ang) * d}px),calc(-50% + ${Math.sin(ang) * d}px)) rotate(${rot}rad) scaleY(.3)`, opacity: 0 },
      ], { duration: 450, easing: 'ease-out' }).finished.then(() => s.remove(), () => s.remove())
    }
  }
  document.addEventListener('pointerdown', h, { passive: true })
  return () => document.removeEventListener('pointerdown', h)
}

// Seconds since the page opened a clock tick: re-renders once a second.
export function useNow(): number {
  const [n, setN] = useState(() => Date.now())
  useEffect(() => { const t = setInterval(() => setN(Date.now()), 1000); return () => clearInterval(t) }, [])
  return n
}

// 'm' under 768px, 't' (tablet) 768-1023px, 'd' (desktop) 1024px and up.
export type BP = 'm' | 't' | 'd'
const bpNow = (): BP => (window.matchMedia('(min-width:1024px)').matches ? 'd' : window.matchMedia('(min-width:768px)').matches ? 't' : 'm')
export function useBreakpoint(): BP {
  const [bp, setBp] = useState<BP>(bpNow)
  useEffect(() => {
    const qs = [window.matchMedia('(min-width:768px)'), window.matchMedia('(min-width:1024px)')]
    const f = () => setBp(bpNow())
    qs.forEach((q) => q.addEventListener('change', f))
    return () => qs.forEach((q) => q.removeEventListener('change', f))
  }, [])
  return bp
}
export const canHover = () => window.matchMedia('(hover:hover)').matches
