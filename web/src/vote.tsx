import { useEffect, useRef, useState } from 'react'
import { badge, gnot, leftText, listCircles, reqState, type Circle } from './chain'
import { displayName, type Contact } from './contacts'
import { Avatar } from './ui'
import { useNow } from './bits'
import type { Wallet } from './wallet'

type Act = (f: () => Promise<void>, ok?: string) => Promise<void>
type P = { circle: Circle; me: string; contacts: Record<string, Contact>; wallet: Wallet; busy: boolean; act: Act }
const open = (h: string) => { location.hash = h }

// Members: "Let Dee in?" with her record, and Yes / No. Everyone already in must say yes.
// The person asking: "Waiting for 3 of 3 members to say yes", then "You're in!" or "Not approved this time."
export function VotePanels({ circle, me, contacts, wallet, busy, act }: P) {
  const now = useNow() / 1000
  const isMember = circle.members.some((m) => m.addr === me)
  const mineReqs = circle.requests.filter((r) => r.addr === me)
  const last = mineReqs[mineReqs.length - 1]
  const swept = useRef(false)
  const lastState = last ? reqState(last, now) : null
  const needsSweep = !!last && last.status === 'pending' && lastState === 'expired'
  useEffect(() => {
    // Time ran out: the person who asked gets their deposit back automatically.
    if (needsSweep && !swept.current) {
      swept.current = true
      act(async () => { await wallet.call('Sweep', [String(circle.id)]) })
    }
  }, [needsSweep]) // eslint-disable-line react-hooks/exhaustive-deps
  const [seenIn, setSeenIn] = useState(() => !!localStorage.getItem(`rotara.in.${me}.${circle.id}`))
  const openReqs = circle.requests.filter((r) => reqState(r, now) === 'pending')
  const toVote = isMember ? openReqs.filter((r) => !r.yes.includes(me) && !r.no.includes(me)) : []
  const waitingOn = (r: typeof openReqs[number]) => circle.members.filter((m) => !r.yes.includes(m.addr))
  return (
    <>
      {last && lastState === 'pending' && !isMember && (
        <section className="panel center vote o2b" role="status">
          <b>Waiting for {waitingOn(last).length} of {circle.members.length} members to say yes</b>
          <div className="members center-row">
            {circle.members.map((m) => <Avatar key={m.addr} addr={m.addr} contacts={contacts} me={me} size={52} paid={last.yes.includes(m.addr)} rec={badge(m)} />)}
          </div>
          <p className="hint">Everyone in the circle has to say yes. Your deposit of {gnot(last.deposit)} is held safely and comes back on its own if the answer is no. Vote ends in {leftText(last.deadline - now)}.</p>
          <button className="btn small ghost" disabled={busy} onClick={() => act(async () => { await wallet.call('CancelRequest', [String(circle.id)]) }, 'Request cancelled. Your deposit is back.')}>Cancel my request</button>
        </section>
      )}
      {last && !isMember && lastState === 'expired' && last.status === 'pending' && (
        <section className="panel center vote o2b" role="status"><b>Time is up.</b><p className="hint">Getting your deposit back…</p></section>
      )}
      {last && !isMember && last.status !== 'pending' && last.status !== 'admitted' && (
        <section className="panel center vote o2b" role="status">
          <h3>{last.status === 'closed' ? 'This circle filled up.' : last.status === 'cancelled' ? 'Request cancelled.' : 'Not approved this time.'}</h3>
          <p>Your deposit is back.</p>
          {!circle.full && !circle.done && <button className="btn small" disabled={busy} onClick={() => open(`#/join/${circle.id}`)}>Ask again</button>}
        </section>
      )}
      {last?.status === 'admitted' && isMember && !seenIn && (
        <section className="panel center vote o2b" role="status">
          <h3>You're in! 🎉</h3>
          <p className="hint">Everyone said yes.{circle.full ? ' The first round has started.' : ' The circle starts when every seat is taken.'}</p>
          <button className="btn small" onClick={() => { localStorage.setItem(`rotara.in.${me}.${circle.id}`, '1'); setSeenIn(true) }}>Great</button>
        </section>
      )}
      {toVote.map((r) => (
        <section key={r.addr} className="panel center vote o2b">
          <h3>Let {displayName(r.addr, contacts, me)} in?</h3>
          <div className="members center-row"><Avatar addr={r.addr} contacts={contacts} me={me} size={56} rec={badge({ done: r.done, onTime: 0, late: 0, missed: r.missed })} /></div>
          <p className="hint">{r.done === 0 && r.missed === 0 ? 'New saver' : `${r.done} circles done · ${r.missed} missed`}. Everyone in the circle must say yes. {waitingOn(r).length - 1 > 0 ? `${waitingOn(r).length - 1} more still to answer. ` : ''}Vote ends in {leftText(r.deadline - now)}.</p>
          <div className="row2">
            <button className="btn" disabled={busy} onClick={() => act(async () => { await wallet.call('Vote', [String(circle.id), r.addr, 'true']) }, 'You said yes.')}>Yes</button>
            <button className="btn ghost" disabled={busy} onClick={() => act(async () => { await wallet.call('Vote', [String(circle.id), r.addr, 'false']) }, 'You said no. Their deposit goes back.')}>No</button>
          </div>
        </section>
      ))}
      {isMember && openReqs.filter((r) => r.yes.includes(me)).map((r) => (
        <section key={r.addr} className="panel center vote o2b" role="status">
          <b>You said yes to {displayName(r.addr, contacts, me)}.</b>
          <p className="hint">Waiting for {waitingOn(r).length} more member{waitingOn(r).length === 1 ? '' : 's'}.</p>
        </section>
      ))}
    </>
  )
}

// After a circle ends: start the next one. The same members carry over (each confirms their seat); newcomers are voted in.
export function NextCircle({ circle, next, me, wallet, busy, act }: Omit<P, 'contacts'> & { next?: Circle }) {
  const [form, setForm] = useState(false)
  const [name, setName] = useState(circle.name.replace(/ \d+$/, '') + ' 2')
  const [size, setSize] = useState(circle.size)
  const inNext = !!next?.members.some((m) => m.addr === me)
  const canConfirm = !!next && !inNext && next.carry.includes(me) && !next.full && !next.done
  if (!circle.members.some((m) => m.addr === me)) return null
  if (next) {
    return (
      <section className="panel center o5">
        <b>The next circle is ready</b>
        <p className="hint">{inNext ? 'You are in it.' : canConfirm ? `Confirm your seat by locking the deposit of ${gnot(next.deposit)}.` : 'It has already started.'}</p>
        {canConfirm && <button className="btn big" disabled={busy} onClick={() => act(async () => { await wallet.call('Join', [String(next.id)], next.deposit); open(`#/c/${next.id}`) })}>Confirm my seat · lock {gnot(next.deposit)}</button>}
        <button className="btn ghost" onClick={() => open(`#/c/${next.id}`)}>Open next circle</button>
      </section>
    )
  }
  return (
    <section className="panel center o5">
      <b>Keep saving together?</b>
      <p className="hint">The same people carry over, and each one confirms their seat. New people are voted in by everyone. The circle can grow.</p>
      {!form ? <button className="btn big" onClick={() => setForm(true)}>Start next circle</button> : (
        <form onSubmit={(e) => {
          e.preventDefault()
          act(async () => {
            await wallet.call('NextCircle', [String(circle.id), name, String(size)], circle.deposit)
            const made = (await listCircles()).filter((c) => c.from === circle.id && c.members[0]?.addr === me).pop()
            if (made) open(`#/c/${made.id}`)
          })
        }}>
          <label>Name<input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} required /></label>
          <label>How many people?<input type="number" min={circle.size} max={20} value={size} onChange={(e) => setSize(Number(e.target.value))} required />
            <small className="hint">At least {circle.size}. Extra seats are for new people.</small></label>
          <button className="btn big" disabled={busy}>{busy ? 'Please wait…' : `Start · lock ${gnot(circle.deposit)}`}</button>
        </form>
      )}
    </section>
  )
}

// On the next circle's page: a returning member confirms their seat.
export function ConfirmSeat({ circle, me, wallet, busy, act }: Omit<P, 'contacts'>) {
  const can = circle.from >= 0 && circle.carry.includes(me) && !circle.members.some((m) => m.addr === me) && !circle.full && !circle.done
  if (!can) return null
  return (
    <section className="panel center o2b">
      <h3>Confirm your seat</h3>
      <p className="hint">You were in the last circle, so your seat is kept for you. Lock the deposit of {gnot(circle.deposit)} to confirm. No vote needed.</p>
      <button className="btn big" disabled={busy} onClick={() => act(async () => { await wallet.call('Join', [String(circle.id)], circle.deposit) }, 'Your seat is confirmed.')}>Confirm my seat · lock {gnot(circle.deposit)}</button>
    </section>
  )
}

export { displayName }
