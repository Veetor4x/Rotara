import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Blob } from './art'
import { useBreakpoint } from './bits'

const FRIENDS = [['Ana', 'xxxxa'], ['Ben', 'xxxxb'], ['Cy', 'xxxxc'], ['Dee', 'xxxxd'], ['Eli', 'xxxxe']]

function Example() {
  const [w, setW] = useState(0) // 0 = week 1 (Ana), 1 = week 2 (Ben)
  const [phase, setPhase] = useState<'in' | 'out'>('in')
  useEffect(() => {
    const t = setInterval(() => setPhase((p) => { if (p === 'in') return 'out'; setW((x) => (x + 1) % 2); return 'in' }), 1500)
    return () => clearInterval(t)
  }, [])
  return (
    <div className="ex">
      <div className="ex-row">
        {FRIENDS.map(([n, a], i) => (
          <div key={n} className="ex-p">
            <div className="ex-pop">
              <AnimatePresence>
                {phase === 'in' && <motion.i key="c" className="ex-coin" initial={{ opacity: 0, y: 8, scale: 0.5 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -14 }} transition={{ delay: i * 0.08 }}>$10</motion.i>}
                {phase === 'out' && i === w && <motion.i key="p" className="ex-coin big" initial={{ opacity: 0, y: 10, scale: 0.4 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }}>$50</motion.i>}
              </AnimatePresence>
            </div>
            <motion.div className="ex-av" animate={{ scale: phase === 'out' && i === w ? 1.25 : 1, y: phase === 'in' ? [0, -4, 0] : 0 }} transition={{ type: 'spring', stiffness: 300, damping: 14, delay: phase === 'in' ? i * 0.08 : 0 }}>
              <Blob addr={a} />
              {phase === 'out' && i === w && <b className="badge crown">👑</b>}
            </motion.div>
            <span>{n}</span>
          </div>
        ))}
      </div>
      <p className="ex-sub">5 friends · $10 each, every week</p>
      <ol className="ex-weeks">
        <li className={w === 0 ? 'on' : ''}>Week 1 → everyone puts in $10 → Ana gets $50</li>
        <li className={w === 1 ? 'on' : ''}>Week 2 → everyone puts in $10 → Ben gets $50</li>
      </ol>
      <p className="ex-dots">…until everyone has had a turn.</p>
    </div>
  )
}

import { resetDemo } from './wallet'

export function Intro({ onClose }: { onClose: () => void }) {
  const [i, setI] = useState(0)
  const last = 2
  const wide = useBreakpoint() === 'd'
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [onClose])
  const cards = [
    <><h2>Save together. Get paid in turns.</h2><p className="big">A group puts in the same amount on a set schedule. Each time, one person takes the whole pot.</p></>,
    <><h2>Example</h2><Example /><p className="ex-note">In this demo, test coins are used, not real money.</p></>,
    <><h2>Why it helps</h2>
      <ul className="why">
        <li><b>Early turn:</b> a big sum now. No bank, no interest.</li>
        <li><b>Later turn:</b> saving made easy, because your group counts on you.</li>
        <li>Nobody holds the money. Everyone sees who paid. The pot goes out on its own.</li>
        <li>Waiting pays: people who need money early can take a little less, and the rest goes to everyone else.</li>
        <li>Everyone locks a small deposit, and you can see each member's record before you join.</li>
      </ul></>,
  ]
  if (wide) {
    return (
      <motion.div className="intro-wrap" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
        <div className="intro wide" role="dialog" aria-modal="true" aria-label="What is Rotara?" onClick={(e) => e.stopPropagation()}>
          <div className="intro-top"><b>What is Rotara?</b><button className="roundbtn" aria-label="Close" onClick={onClose}>✕</button></div>
          <div className="intro-cols">{cards.map((c, k) => <section key={k} className="intro-card boxed">{c}</section>)}</div>
          <div className="intro-foot"><button className="btn big" autoFocus onClick={onClose}>Try it</button><button className="linkbtn" onClick={resetDemo}>Reset demo</button></div>
        </div>
      </motion.div>
    )
  }
  return (
    <motion.div className="intro" role="dialog" aria-label="What is Rotara?" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="intro-top"><b>What is Rotara?</b><button className="roundbtn" aria-label="Close" onClick={onClose}>✕</button></div>
      <motion.div className="intro-body" drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.3}
        onDragEnd={(_, info) => {
          if (info.offset.x < -50 && i < last) setI(i + 1)
          else if (info.offset.x > 50 && i > 0) setI(i - 1)
        }}>
        <AnimatePresence mode="wait">
          <motion.section key={i} className="intro-card" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.22 }}>
            {cards[i]}
          </motion.section>
        </AnimatePresence>
      </motion.div>
      <div className="intro-foot">
        <div className="dots">{cards.map((_, k) => <i key={k} className={k === i ? 'on' : ''} onClick={() => setI(k)} />)}</div>
        {i < last
          ? <button className="btn big" onClick={() => setI(i + 1)}>Next</button>
          : <button className="btn big" onClick={onClose}>Try it</button>}
        <button className="linkbtn" onClick={resetDemo}>Reset demo</button>
      </div>
    </motion.div>
  )
}
