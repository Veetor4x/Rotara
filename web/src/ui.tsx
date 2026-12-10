import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import QRCode from 'qrcode'
import { AnimatePresence, motion } from 'motion/react'
import type { Contact } from './contacts'
import { displayName, resizePhoto } from './contacts'
import { Blob } from './art'
import { gnot } from './chain'

export const Balance = createContext(0)

// ---- icons (simple, original) ----
const I = (p: { d: ReactNode; s?: number }) => (
  <svg width={p.s ?? 22} height={p.s ?? 22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{p.d}</svg>
)
export const Icons = {
  stack: <I d={<><rect x="4" y="13" width="16" height="6" rx="2" /><rect x="6" y="8" width="12" height="4" rx="1.5" /><rect x="8" y="4" width="8" height="3" rx="1" /></>} />,
  list: <I d={<><rect x="4" y="5" width="16" height="5" rx="2" /><rect x="4" y="14" width="16" height="5" rx="2" /></>} />,
  fan: <I d={<><rect x="7" y="6" width="9" height="13" rx="2" transform="rotate(-14 11 12)" /><rect x="9" y="5" width="9" height="13" rx="2" transform="rotate(10 13 11)" /></>} />,
  grid: <I d={<><rect x="4" y="4" width="7" height="7" rx="2" /><rect x="13" y="4" width="7" height="7" rx="2" /><rect x="4" y="13" width="7" height="7" rx="2" /><rect x="13" y="13" width="7" height="7" rx="2" /></>} />,
  back: <I d={<path d="M15 5l-7 7 7 7" />} />,
  coin: <I s={26} d={<><circle cx="12" cy="12" r="8" /><path d="M12 8v8M9.5 10.5c0-1 1-1.6 2.5-1.6s2.5.6 2.5 1.6-1 1.5-2.5 1.5-2.5.6-2.5 1.6 1 1.6 2.5 1.6 2.5-.6 2.5-1.6" /></>} />,
  invite: <I s={26} d={<><circle cx="10" cy="9" r="3.5" /><path d="M3.5 19c.8-3.2 3.2-5 6.5-5s5.7 1.8 6.5 5M18 6v6M15 9h6" /></>} />,
  crown: <I s={26} d={<path d="M4 17l-1-9 5 4 4-6 4 6 5-4-1 9zM5 20h14" />} />,
  plus: <I s={20} d={<path d="M12 5v14M5 12h14" />} />,
  rings: <I s={20} d={<><circle cx="9" cy="12" r="5" /><circle cx="15" cy="12" r="5" /></>} />,
}

// Tap a face to pop up its name (own implementation in the style of Aceternity's Animated Tooltip).
export function Avatar({ addr, contacts, me, size = 64, paid, crown, label = true, tip, rec }: {
  addr: string; contacts: Record<string, Contact>; me: string
  size?: number; paid?: boolean; crown?: boolean; label?: boolean; tip?: string; rec?: string
}) {
  const c = contacts[addr]
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    const t = setTimeout(() => setOpen(false), 2200)
    return () => clearTimeout(t)
  }, [open])
  return (
    <div className="tile">
      <div className="avatar" data-addr={addr} style={{ width: size, height: size, borderRadius: size * 0.34, cursor: tip ? 'pointer' : undefined }}
        onClick={tip ? () => setOpen(!open) : undefined}>
        <AnimatePresence>
          {open && (
            <motion.div className="tip" initial={{ opacity: 0, y: 8, scale: 0.7 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 6, scale: 0.8 }}
              transition={{ type: 'spring', stiffness: 380, damping: 22 }}>
              <b>{displayName(addr, contacts, me)}</b><span>{tip}</span>
            </motion.div>
          )}
        </AnimatePresence>
        {c?.photo ? <img src={c.photo} alt="" /> : <Blob addr={addr} />}
        {paid && <b className="badge tick" title="Paid">✓</b>}
        {crown && <b className="badge crown" title="Their turn">👑</b>}
      </div>
      {label && <div className="tname">{displayName(addr, contacts, me)}</div>}
      {label && rec && <div className={'tbadge' + (rec === 'New saver' ? ' new' : /[1-9] missed/.test(rec) ? ' bad' : '')}>{rec}</div>}
    </div>
  )
}

export function Progress({ done, total }: { done: number; total: number }) {
  return (
    <div className="progress" aria-label={`${done} of ${total} paid`}>
      <div className="plabel"><b>{done} of {total} paid</b></div>
      <div className="bar"><i style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
    </div>
  )
}

export function Qr({ text }: { text: string }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    QRCode.toDataURL(text, { margin: 1, width: 480, color: { dark: '#111111', light: '#ffffff' } }).then(setSrc)
  }, [text])
  return src ? <img className="qr" src={src} alt="Invite code" /> : null
}

export function Sheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <motion.div className="overlay" role="dialog" aria-modal="true" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div className="sheet" initial={{ y: 80 }} animate={{ y: 0 }} exit={{ y: 80 }} transition={{ type: 'spring', stiffness: 300, damping: 30 }} onClick={(e) => e.stopPropagation()}>
        {children}
      </motion.div>
    </motion.div>
  )
}

export function Header({ title, back, right }: { title?: string; back?: boolean; right?: ReactNode }) {
  const bal = useContext(Balance)
  const chip = <span className="chip" title="Test money, not real money">{gnot(bal)} <small>test money</small></span>
  if (!back) {
    return (
      <header className="head2">
        <h1>{title}</h1>
        <div className="head-row">{chip}<div className="head-r">{right}</div></div>
      </header>
    )
  }
  return (
    <header className="head">
      <a className="roundbtn" href="#/" aria-label="Back">{Icons.back}</a>
      <div className="head-r">{chip}{right}</div>
    </header>
  )
}

// Asked once per new person: add a name and photo?
export function ContactPrompt({ addr, onSave, onSkip }: { addr: string; onSave: (c: Contact) => void; onSkip: () => void }) {
  const [name, setName] = useState('')
  const [photo, setPhoto] = useState<string | undefined>()
  return (
    <Sheet onClose={onSkip}>
      <h2>Add a name and photo for this person?</h2>
      <div className="center"><Avatar addr={addr} contacts={{ [addr]: { photo } }} me="" size={96} label={false} /></div>
      <input placeholder="Name" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} />
      <label className="btn ghost">
        Pick a photo
        <input type="file" accept="image/*" hidden onChange={async (e) => {
          const f = e.target.files?.[0]
          if (f) setPhoto(await resizePhoto(f))
        }} />
      </label>
      <p className="hint center">Only saved on this phone.</p>
      <button className="btn" onClick={() => onSave({ name: name.trim() || undefined, photo, asked: true })}>Save</button>
      <button className="btn ghost" onClick={onSkip}>Not now</button>
    </Sheet>
  )
}

export function Guide({ onClose }: { onClose: () => void }) {
  const steps = [
    ['1', 'Join', 'Open the invite link from a friend.'],
    ['2', 'Pay', 'Pay your share each round.'],
    ['3', 'Get paid', 'When it is your turn, the whole pot comes to you.'],
  ]
  return (
    <section className="panel guide">
      <h2>How it works</h2>
      <ol>
        {steps.map(([n, t, d]) => (
          <li key={n}><span className="num">{n}</span><div><b>{t}</b><br /><span className="hint">{d}</span></div></li>
        ))}
      </ol>
      <button className="btn ghost small" onClick={onClose}>Got it</button>
    </section>
  )
}
