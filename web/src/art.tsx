import { useId } from 'react'
import type { Circle } from './chain'
import { gnot, scheduleText } from './chain'

// Original card art. Each circle gets one design, chosen from its ID.
type Design = { bg: string; ink: string; accent: string; pattern: 'burst' | 'confetti' | 'gingham' | 'waves' | 'stamp' | 'gingham2' }
export const DESIGNS: Design[] = [
  { bg: '#ff4a2b', ink: '#fff4e0', accent: '#ffd23f', pattern: 'burst' },
  { bg: '#ff2f92', ink: '#ffffff', accent: '#ffe14d', pattern: 'confetti' },
  { bg: '#b9a3ff', ink: '#241447', accent: '#ffffff', pattern: 'gingham' },
  { bg: '#0e5a3a', ink: '#fff1d6', accent: '#7be0a4', pattern: 'waves' },
  { bg: '#10b5a5', ink: '#073b36', accent: '#fff1d6', pattern: 'stamp' },
  { bg: '#fff1d6', ink: '#d6341b', accent: '#ff8a3d', pattern: 'gingham2' },
]
export const designOf = (id: number) => DESIGNS[((id % DESIGNS.length) + DESIGNS.length) % DESIGNS.length]

const star = (cx: number, cy: number, R: number, r: number, n: number) =>
  Array.from({ length: n * 2 }, (_, i) => {
    const a = (Math.PI * i) / n - Math.PI / 2
    const rad = i % 2 ? r : R
    return `${(cx + rad * Math.cos(a)).toFixed(2)},${(cy + rad * Math.sin(a)).toFixed(2)}`
  }).join(' ')

const SQUIGGLES: [number, number, number][] = [[10, 25, 20], [30, 21, -30], [52, 27, 10], [70, 20, 40], [90, 25, -20], [14, 37, -50], [40, 33, 25], [64, 31, -10], [86, 38, 35], [22, 48, 15], [48, 46, -35], [76, 50, 5], [94, 46, -45], [6, 52, 30]]
const DOTS: [number, number][] = [[20, 22], [44, 19], [60, 30], [78, 22], [30, 40], [56, 50], [92, 32], [8, 44], [70, 44]]

function Pattern({ d }: { d: Design }) {
  const uid = useId().replace(/:/g, '')
  const a = d.accent
  let body
  switch (d.pattern) {
    case 'burst':
      body = (<>
        <polygon points={star(84, 44, 28, 16, 14)} fill={a} opacity=".95" />
        <polygon points={star(84, 44, 19, 10, 14)} fill={d.bg} opacity=".35" />
        <polygon points={star(8, 50, 9, 5, 8)} fill={a} opacity=".9" />
        <polygon points={star(58, 52, 5, 3, 6)} fill={d.ink} opacity=".5" />
      </>)
      break
    case 'confetti':
      body = (<>
        {SQUIGGLES.map(([x, y, r], i) => (
          <path key={i} transform={`translate(${x} ${y}) rotate(${r})`} d="M-5 0 q2.5 -5 5 0 t5 0 t5 0" fill="none" stroke={i % 3 === 0 ? d.ink : a} strokeWidth="1.6" strokeLinecap="round" />
        ))}
        {DOTS.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.3" fill={i % 2 ? a : d.ink} />)}
      </>)
      break
    case 'gingham':
    case 'gingham2':
      body = (<>
        <defs>
          <pattern id={uid} width="12" height="12" patternUnits="userSpaceOnUse">
            <rect width="6" height="12" fill={a} opacity=".55" />
            <rect width="12" height="6" fill={a} opacity=".55" />
          </pattern>
        </defs>
        <rect x="0" y={d.pattern === 'gingham' ? 26 : 30} width="100" height="30" fill={`url(#${uid})`} />
        {d.pattern === 'gingham2' && <circle cx="88" cy="38" r="9" fill={a} />}
      </>)
      break
    case 'waves':
      body = (<>
        {[0, 1, 2, 3].map((k) => (
          <path key={k} d={`M0 ${30 + k * 7} ${'q3.125 -4 6.25 0 t6.25 0 '.repeat(8)}`} fill="none" stroke={a} strokeWidth="1.6" strokeLinecap="round" opacity={0.9 - k * 0.15} />
        ))}
      </>)
      break
    default:
      body = (<>
        <rect x="3" y="3" width="94" height="50" rx="6" fill="none" stroke={d.ink} strokeOpacity=".55" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="0.1 2.3" />
        <circle cx="84" cy="38" r="11" fill="none" stroke={d.ink} strokeOpacity=".6" strokeWidth="1" />
        <polygon points={star(84, 38, 6, 2.6, 5)} fill={d.ink} opacity=".6" />
      </>)
  }
  return <svg className="pat" viewBox="0 0 100 56" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{body}</svg>
}

// ---- Friendly default avatars ----
const FACE = '#1b1b1b'
function Eyes({ y = 30, dx = 7, r = 3.2 }: { y?: number; dx?: number; r?: number }) {
  return (<>
    <circle cx={32 - dx} cy={y} r={r} fill={FACE} /><circle cx={32 + dx} cy={y} r={r} fill={FACE} />
    <circle cx={32 - dx + 1} cy={y - 1} r={r / 3} fill="#fff" /><circle cx={32 + dx + 1} cy={y - 1} r={r / 3} fill="#fff" />
  </>)
}
export function Blob({ addr }: { addr: string }) {
  const k = addr.charCodeAt(addr.length - 1) % 3
  return (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      {k === 0 && (<>
        <polygon points={star(32, 32, 31, 22, 12)} fill="#38d67a" />
        <Eyes /><path d="M24 40 q8 8 16 0" fill="none" stroke={FACE} strokeWidth="2.6" strokeLinecap="round" />
      </>)}
      {k === 1 && (<>
        <path d="M10 56 V30 a22 22 0 0 1 44 0 V56 l-7.3 -5.5 l-7.3 5.5 l-7.3 -5.5 l-7.3 5.5 l-7.3 -5.5 z" fill="#66bfff" />
        <Eyes y={29} /><ellipse cx="32" cy="40" rx="3.2" ry="4" fill={FACE} />
        <circle cx="19" cy="38" r="3" fill="#ff9ec9" opacity=".8" /><circle cx="45" cy="38" r="3" fill="#ff9ec9" opacity=".8" />
      </>)}
      {k === 2 && (<>
        <path d="M32 5 C49 3 61 18 59 34 C57 51 44 61 30 59 C14 57 3 45 5 30 C7 15 18 7 32 5Z" fill="#ff9340" />
        <circle cx="23" cy="28" r="7.5" fill="#fff" /><circle cx="41" cy="28" r="7.5" fill="#fff" />
        <circle cx="24.5" cy="29.5" r="3.6" fill={FACE} /><circle cx="42.5" cy="29.5" r="3.6" fill={FACE} />
        <path d="M24 43 q8 7 16 0" fill="none" stroke={FACE} strokeWidth="2.6" strokeLinecap="round" />
      </>)}
    </svg>
  )
}

// The poster card itself. Everything inside scales with the card width.
export type CardData = Pick<Circle, 'id' | 'name' | 'amount' | 'size' | 'full' | 'done' | 'paidCount'> & Partial<Pick<Circle, 'period' | 'deadline' | 'round'>> & { members: { addr: string; paid: boolean }[] }
export function CircleCard({ c, mini }: { c: CardData; mini?: (addr: string) => React.ReactNode }) {
  const d = designOf(c.id)
  const status = c.done ? 'Finished' : c.full ? `${c.paidCount} of ${c.size} paid` : `${c.members.length} of ${c.size} joined`
  return (
    <div className="poster" style={{ background: d.bg, color: d.ink }}>
      <Pattern d={d} />
      <div className="p-top">
        <div className="p-namebox"><h3 className="p-name">{c.name}</h3>
          {c.period ? <div className="p-sched">{scheduleText({ full: c.full, done: c.done, size: c.size, round: c.round ?? 0, deadline: c.deadline ?? 0, period: c.period })}</div> : null}</div>
        <div className="p-pot">{gnot(c.amount * c.size)}</div>
      </div>
      <div className="p-bottom">
        <span className="p-pill" style={{ background: d.ink, color: d.bg }}>{status}</span>
        <div className="p-avs">{mini && c.members.slice(0, 5).map((m) => <span key={m.addr} className="mini">{mini(m.addr)}</span>)}</div>
      </div>
    </div>
  )
}
