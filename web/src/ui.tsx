import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import type { Contact } from './contacts'
import { displayName, resizePhoto } from './contacts'

const COLORS = ['#ffb3d9', '#b9e4ff', '#ffe29a', '#c8f2c2', '#ffc9a8', '#d9c2ff']
const colorOf = (addr: string) => COLORS[addr.charCodeAt(addr.length - 1) % COLORS.length]

export function Avatar({
  addr, contacts, me, size = 64, paid, crown,
}: {
  addr: string; contacts: Record<string, Contact>; me: string
  size?: number; paid?: boolean; crown?: boolean
}) {
  const c = contacts[addr]
  const name = displayName(addr, contacts, me)
  return (
    <div className="tile">
      <div className="avatar" style={{ width: size, height: size, background: colorOf(addr) }}>
        {c?.photo ? <img src={c.photo} alt="" /> : <span>{name.replace('Friend ', '').charAt(0)}</span>}
        {paid && <b className="badge tick" title="Paid">✓</b>}
        {crown && <b className="badge crown" title="Their turn">👑</b>}
      </div>
      <div className="tname">{name}</div>
    </div>
  )
}

export function Progress({ done, total }: { done: number; total: number }) {
  return (
    <div className="progress" aria-label={`${done} of ${total} paid`}>
      <div className="bar"><i style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
      <div className="plabel">{done} of {total} paid</div>
    </div>
  )
}

export function Qr({ text }: { text: string }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    QRCode.toDataURL(text, { margin: 1, width: 220, color: { dark: '#4b2e83', light: '#ffffff' } }).then(setSrc)
  }, [text])
  return src ? <img className="qr" src={src} alt="Invite code" /> : null
}

// Asked once per new person: add a name and photo?
export function ContactPrompt({
  addr, onSave, onSkip,
}: { addr: string; onSave: (c: Contact) => void; onSkip: () => void }) {
  const [name, setName] = useState('')
  const [photo, setPhoto] = useState<string | undefined>()
  return (
    <div className="overlay">
      <div className="sheet">
        <h2>Add a name and photo for this person?</h2>
        <Avatar addr={addr} contacts={{ [addr]: { photo } }} me="" size={96} />
        <input placeholder="Name" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} />
        <label className="btn ghost">
          Pick a photo
          <input
            type="file" accept="image/*" hidden
            onChange={async (e) => {
              const f = e.target.files?.[0]
              if (f) setPhoto(await resizePhoto(f))
            }}
          />
        </label>
        <p className="hint">Only saved on this phone.</p>
        <button className="btn" onClick={() => onSave({ name: name.trim() || undefined, photo, asked: true })}>Save</button>
        <button className="btn ghost" onClick={onSkip}>Not now</button>
      </div>
    </div>
  )
}

export function Guide({ onClose }: { onClose: () => void }) {
  const steps = [
    ['1', 'Join', 'Open the invite link from a friend.'],
    ['2', 'Pay', 'Pay your share each round.'],
    ['3', 'Get paid', 'When it is your turn, the whole pot comes to you.'],
  ]
  return (
    <section className="card guide">
      <h2>How it works</h2>
      <ol>
        {steps.map(([n, t, d]) => (
          <li key={n}><span className="num">{n}</span><div><b>{t}</b><br />{d}</div></li>
        ))}
      </ol>
      <button className="btn ghost small" onClick={onClose}>Got it</button>
    </section>
  )
}
