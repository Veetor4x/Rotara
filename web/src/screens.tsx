import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { animate } from 'motion'
import type { BP } from './bits'
import { badge, dateText, endSeconds, everyText, friendlyError, gnot, leftText, listCircles, unitWord, type Circle } from './chain'
import { displayName, type Contact } from './contacts'
import { CircleCard, type CardData } from './art'
import { Avatar, Guide, Header, Icons, Progress, Qr, Sheet } from './ui'
import { BlurFade, canHover, flyCoin, NumberTicker, pulse, reducedMotion, shared, useBreakpoint, useNow, useWidth } from './bits'
import { connectAdena, connectDemo, hasAdena, type Wallet } from './wallet'
import { UGNOT } from './config'
import { DEMO_STEPS, startDemo } from './demo'
import { DemoLowError } from './wallet'
import { KNOWN } from './contacts'
import { ConfirmSeat, NextCircle, VotePanels } from './vote'

export const go = (h: string) => { location.hash = h }
type Common = { me: string; contacts: Record<string, Contact> }
type Act = (f: () => Promise<void>, ok?: string) => Promise<void>

const minis = (contacts: Record<string, Contact>, me: string) => (addr: string) =>
  <Avatar addr={addr} contacts={contacts} me={me} size={26} label={false} />

// ---------------- Home ----------------
export type View = 'stack' | 'list' | 'fan' | 'grid'
const VIEWS: { id: View; label: string }[] = [
  { id: 'stack', label: 'Stack' }, { id: 'list', label: 'List' }, { id: 'fan', label: 'Fan' }, { id: 'grid', label: 'Grid' },
]

function layout(view: View, n: number, W: number, H: number) {
  const pos: { x: number; y: number; r: number; s: number }[] = []
  let h = H
  for (let i = 0; i < n; i++) {
    if (view === 'stack') pos.push({ x: 0, y: i * Math.min(H * 0.46, 84), r: 0, s: 1 })
    else if (view === 'list') pos.push({ x: 0, y: i * (H + 14), r: 0, s: 1 })
    else if (view === 'fan') pos.push({ x: ((i * 5) % 7 - 3) * 6, y: 14 + i * H * 0.4, r: ((i * 7) % 5 - 2) * 3 + (i % 2 ? 2 : -2), s: 0.95 })
    else {
      const s = (W - 12) / 2 / W, cw = W * s, ch = H * s
      const gx = (i % 2) * (cw + 12), gy = Math.floor(i / 2) * (ch + 12)
      pos.push({ x: gx - (W - cw) / 2, y: gy - (H - ch) / 2, r: 0, s })
    }
  }
  if (n) {
    if (view === 'stack') h = (n - 1) * Math.min(H * 0.46, 84) + H
    else if (view === 'list') h = n * (H + 14) - 14
    else if (view === 'fan') h = (n - 1) * H * 0.4 + H + 28
    else { const s = (W - 12) / 2 / W; h = Math.ceil(n / 2) * (H * s + 12) - 12 }
  }
  return { pos, h }
}

// Wider screens: base card size is fixed (cw x ch) and every view positions/scales it.
function layoutWide(view: View, n: number, W: number, cw: number, ch: number, bp: BP) {
  const pos: { x: number; y: number; r: number; s: number }[] = []
  let h = ch
  const gap = 20
  if (view === 'stack') {
    const step = Math.min(ch * 0.4, 96)
    for (let i = 0; i < n; i++) pos.push({ x: (W - cw) / 2, y: i * step, r: 0, s: 1 })
    h = n ? (n - 1) * step + ch : ch
  } else if (view === 'list') {
    for (let i = 0; i < n; i++) pos.push({ x: (W - cw) / 2, y: i * (ch + gap), r: 0, s: 1 })
    h = n ? n * (ch + gap) - gap : ch
  } else if (view === 'fan') {
    const fw = Math.min(cw, W * 0.4), s = fw / cw, fh = ch * s
    const mid = (n - 1) / 2
    for (let i = 0; i < n; i++) {
      const t = n > 1 ? (i - mid) / mid : 0
      const cx = n > 1 ? fw / 2 + (i * (W - fw)) / (n - 1) : W / 2
      pos.push({ x: cx - cw / 2, y: 28 + t * t * 34 + (fh - ch) / 2, r: t * 7, s })
    }
    h = fh + 110
  } else {
    const cols = bp === 't' ? 2 : W >= 1050 ? 4 : 3
    const gw = (W - gap * (cols - 1)) / cols, s = gw / cw, gh = ch * s
    for (let i = 0; i < n; i++) {
      const col = i % cols, row = Math.floor(i / cols)
      pos.push({ x: col * (gw + gap) + gw / 2 - cw / 2, y: row * (gh + gap) + gh / 2 - ch / 2, r: 0, s })
    }
    h = n ? Math.ceil(n / cols) * (gh + gap) - gap : ch
  }
  return { pos, h }
}

export function Home({ circles, me, contacts, loaded, guideOff, closeGuide, view, setView, onHelp, wallet }:
  { circles: Circle[]; loaded: boolean; guideOff: boolean; closeGuide: () => void; onHelp: () => void; wallet: Wallet; view: View; setView: (v: View) => void } & Common) {
  const mineAll = circles.filter((c) => c.members.some((m) => m.addr === me) || c.requests.some((r) => r.addr === me && r.status === 'pending'))
  // Swiping the front card sends it to the back of the pile (own implementation in the style of React Bits' Stack).
  const [spin, setSpin] = useState(0)
  const mine = useMemo(() => {
    const n = mineAll.length
    if (!n) return mineAll
    const k = ((spin % n) + n) % n
    return [...mineAll.slice(n - k), ...mineAll.slice(0, n - k)]
  }, [mineAll.map((c) => c.id).join(','), spin]) // eslint-disable-line react-hooks/exhaustive-deps
  const dragged = useRef(false)
  const [ref, W] = useWidth<HTMLDivElement>()
  const bp = useBreakpoint()
  // On phones the card is as wide as the screen; on wider screens it has a fixed comfortable size.
  const CW = bp === 'm' ? W : Math.min(W, bp === 'd' ? 520 : 460)
  const H = Math.round(CW * 0.56)
  const { pos, h } = useMemo(() => (bp === 'm' ? layout(view, mine.length, W, H) : layoutWide(view, mine.length, W, CW, H, bp)), [view, mine.length, W, H, CW, bp])
  const hover = useMemo(() => canHover(), [])
  const [demoStep, setDemoStep] = useState(-1)
  const [demoMsg, setDemoMsg] = useState('')
  const runDemo = async () => {
    setDemoMsg(''); setDemoStep(0)
    try {
      const id = await startDemo(wallet, setDemoStep)
      go(`#/c/${id}`)
    } catch (e) {
      setDemoMsg(e instanceof DemoLowError ? 'Our free test money is running low right now, so we cannot set up a demo. Please try again later.' : friendlyError(e))
    } finally { setDemoStep(-1) }
  }
  const [menu, setMenu] = useState(false)
  const mini = minis(contacts, me)
  return (
    <>
      <Header title="Circles" right={
        <div className="vs">
          <button className="roundbtn helpbtn" aria-label="What is Rotara?" onClick={onHelp} style={{ marginRight: 8 }}>?</button>
          <button className="roundbtn dark" aria-label="Change view" onClick={() => setMenu(!menu)}>{Icons[view]}</button>
          {menu && (<>
            <div className="vs-back" onClick={() => setMenu(false)} />
            <div className="vs-menu" role="menu">
              {VIEWS.map((v) => (
                <button key={v.id} role="menuitem" className={v.id === view ? 'on' : ''} onClick={() => { setView(v.id); setMenu(false) }}>{Icons[v.id]}{v.label}</button>
              ))}
            </div>
          </>)}
        </div>
      } />
      {!guideOff && (bp === 'd'
        ? <AnimatePresence><Sheet onClose={closeGuide}><Guide onClose={closeGuide} /></Sheet></AnimatePresence>
        : <Guide onClose={closeGuide} />)}
      {!loaded && <p className="center hint">Loading…</p>}
      {loaded && mine.length === 0 && (
        <section className="panel center">
          <h2>No circles yet</h2>
          <p className="hint">Start one, or open an invite link from a friend.</p>
          <button className="btn" onClick={() => go('#/new')}>New circle</button>
        </section>
      )}
      <motion.div className="cards" ref={ref} initial={false} animate={{ height: h }} transition={{ type: 'spring', stiffness: 260, damping: 30 }}>
        {mine.map((c, i) => (
          <motion.div key={c.id} className="slot" role="button" tabIndex={0} aria-label={`Open ${c.name}`}
            style={{ width: CW, height: H, zIndex: i }}
            initial={{ opacity: 0, filter: 'blur(6px)', x: pos[i].x, y: pos[i].y + 14, rotate: pos[i].r, scale: pos[i].s }}
            animate={{ opacity: 1, filter: 'blur(0px)', x: pos[i].x, y: pos[i].y, rotate: pos[i].r, scale: pos[i].s }}
            transition={{ type: 'spring', stiffness: 260, damping: 28, delay: 0 }}
            whileTap={{ scale: pos[i].s * 0.98 }}
            whileHover={hover && bp !== 'm' ? { y: pos[i].y - 10, rotate: pos[i].r + 1.5, scale: pos[i].s * 1.03 } : undefined}
            drag={view === 'stack' && i === mine.length - 1 && mine.length > 1 ? 'x' : false}
            dragSnapToOrigin dragElastic={0.6}
            onDragStart={() => { dragged.current = true }}
            onDragEnd={(_, info) => {
              if (Math.abs(info.offset.x) > 90 || Math.abs(info.velocity.x) > 600) setSpin((v) => v + 1)
              setTimeout(() => { dragged.current = false }, 60)
            }}
            onClick={(e) => { if (dragged.current) return; shared.rect = e.currentTarget.getBoundingClientRect(); go(`#/c/${c.id}`) }}
            onKeyDown={(e) => { if (e.key === 'Enter') go(`#/c/${c.id}`) }}>
            <CircleCard c={c} mini={mini} />
          </motion.div>
        ))}
      </motion.div>
      {wallet.kind === 'demo' && (
        <section className="panel demo-link">
          <b>See a demo circle</b>
          <p className="hint">We make a fresh circle with two helpers: <b>Good saver</b> (pays on time) and <b>Risky</b> (offers to take less, then skips paying). You ask to join and watch them vote yes. After 2 minutes, tap <b>Settle round</b> and watch Risky's deposit cover the missing share.</p>
          {demoStep >= 0 ? (
            <p className="demo-progress" role="status"><b>{DEMO_STEPS[demoStep]}…</b> <span className="hint">({demoStep + 1} of {DEMO_STEPS.length}, about 30 seconds)</span></p>
          ) : (
            <button className="btn" onClick={runDemo}>Open the demo circle</button>
          )}
          {demoMsg && <p className="error">{demoMsg}</p>}
        </section>
      )}
      {view === 'stack' && mine.length > 1 && <p className="hint center swipehint">Swipe the top card to see the next one</p>}
    </>
  )
}

// ---------------- New circle ----------------
export function NewScreen({ circles, me, busy, act, wallet }: { circles: Circle[]; busy: boolean; act: Act; wallet: Wallet; me: string }) {
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('0.5')
  const [deposit, setDeposit] = useState('')
  const [period, setPeriod] = useState(wallet.kind === 'demo' ? 120 : 604800)
  const [clean, setClean] = useState(false)
  const [voteSecs, setVoteSecs] = useState(wallet.kind === 'demo' ? 120 : 86400)
  const [size, setSize] = useState(3)
  const nextId = circles.length
  const preview: CardData = { id: nextId, name: name || 'Your circle', amount: Math.round((parseFloat(amount) || 0) * UGNOT), size, full: false, done: false, paidCount: 0, period, deadline: 0, round: 0, members: [{ addr: me, paid: false }] }
  const amt = parseFloat(amount) || 0
  const nowS = Date.now() / 1000
  const endS = endSeconds({ full: false, done: false, size, round: 0, deadline: 0, period }, nowS)
  const money = (v: number) => '$' + (Number.isInteger(v) ? v : v.toFixed(2).replace(/\.?0+$/, ''))
  return (
    <>
      <Header title="New circle" />
      <div className="newgrid">
      <div className="newside">
        <div className="hero"><CircleCard c={preview} /></div>
        <p className="sum side-sum"><b>{size} people × {money(amt)} {everyText(period).toLowerCase()} = {money(amt * size)} pot each {unitWord(period)}</b> · ends {dateText(endS, nowS)}<br /><small className="hint">Test money, not real money.</small></p>
      </div>
      <form className="panel newform" onSubmit={(e) => {
        e.preventDefault()
        const ug = Math.round(parseFloat(amount) * UGNOT)
        const dep = Math.round(parseFloat(deposit === '' ? amount : deposit) * UGNOT)
        act(async () => {
          await wallet.call('CreateCircle', [name, String(ug), String(size), String(dep), String(period), String(voteSecs), String(clean)], dep)
          const all = await listCircles()
          const created = all.filter((c) => c.members[0]?.addr === me).pop()
          if (created) go(`#/c/${created.id}`)
        })
      }}>
        <label>Circle name<input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="Friends" required /></label>
        <label>How much does each person put in? ($)<input type="number" inputMode="decimal" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required /></label>
        <label>How often?
          <select value={period} onChange={(e) => setPeriod(Number(e.target.value))}>
            <option value={86400}>Every day</option>
            <option value={604800}>Every week</option>
            <option value={2592000}>Every month</option>
            <option value={120}>Every 2 minutes (demo)</option>
          </select></label>
        <label>How many people?<input type="number" inputMode="numeric" min="2" max="20" value={size} onChange={(e) => setSize(Number(e.target.value))} required /></label>
        <p className="sum inline-sum"><b>{size} people × {money(amt)} {everyText(period).toLowerCase()} = {money(amt * size)} pot each {unitWord(period)}</b> · ends {dateText(endS, nowS)}<br /><small className="hint">Test money, not real money.</small></p>
        <label>Deposit to join ($)<input type="number" min="0" step="0.01" value={deposit === '' ? amount : deposit} onChange={(e) => setDeposit(e.target.value)} />
          <small className="hint">Locked for the whole circle. Used if someone misses a payment, and returned at the end.</small></label>
        <label>How long do members have to vote on newcomers?
          <select value={voteSecs} onChange={(e) => setVoteSecs(Number(e.target.value))}>
            <option value={3600}>1 hour</option>
            <option value={86400}>1 day</option>
            <option value={259200}>3 days</option>
            <option value={120}>2 minutes (demo)</option>
          </select>
          <small className="hint">New people ask to join and every member must say yes. No answer in time means no, and their deposit goes back.</small></label>
        <label className="check"><input type="checkbox" checked={clean} onChange={(e) => setClean(e.target.checked)} /> Only savers with no missed payments</label>
        <button className="btn big" disabled={busy}>{busy ? 'Please wait…' : 'Create circle'}</button>
      </form>
      </div>
    </>
  )
}

// ---------------- Circle page ----------------
function Hero({ circle, contacts, me, cls }: { circle: Circle; cls?: string } & Common) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const r = shared.rect, el = ref.current
    const t = setTimeout(() => { shared.rect = null }, 700)
    if (!r || !el || reducedMotion()) return () => clearTimeout(t)
    const f = el.getBoundingClientRect()
    if (!f.width) return () => clearTimeout(t)
    const s = r.width / f.width
    const dx = r.left + r.width / 2 - (f.left + f.width / 2)
    const dy = r.top + r.height / 2 - (f.top + f.height / 2)
    const a = animate(el, { x: [dx, 0], y: [dy, 0], scale: [s, 1] }, { type: 'spring', stiffness: 240, damping: 28 })
    return () => { a.stop(); clearTimeout(t) }
  }, [])
  return <div ref={ref} className={'hero ' + (cls ?? '')}><CircleCard c={circle} mini={minis(contacts, me)} /></div>
}

function Act3({ icon, label, onClick, disabled }: { icon: React.ReactNode; label: string; onClick?: () => void; disabled?: boolean }) {
  return <button className={"act" + (label === "Pay my share" ? " shimmer" : "")} disabled={disabled} onClick={onClick}>{icon}<span>{label}</span></button>
}

export function CircleScreen({ circle, next, me, contacts, wallet, busy, act }: { circle: Circle; next?: Circle; wallet: Wallet; busy: boolean; act: Act } & Common) {
  const mine = circle.members.find((m) => m.addr === me)
  const link = `${location.origin}${location.pathname}#/join/${circle.id}`
  const live = circle.full && !circle.done
  const [sheet, setSheet] = useState<'invite' | 'turn' | null>(null)
  const bp = useBreakpoint()
  const [copied, setCopied] = useState(false)
  const now = useNow()
  const left = circle.deadline - now / 1000
  const due = live && left <= 0
  const pot = circle.amount * circle.size
  const STEP = 50_000
  const maxOffer = Math.floor(pot / 2 / STEP) * STEP
  const [bid, setBid] = useState<number | null>(null)
  const myOffer = mine?.offer ?? 0
  const bidVal = bid ?? myOffer
  const canBid = !!mine && live && !mine.hadTurn
  const offers = circle.members.filter((m) => m.offer > 0).sort((a, b) => b.offer - a.offer)
  const turnName = circle.turn ? displayName(circle.turn, contacts, me) : '—'
  const sub = circle.done ? 'Finished' : live ? `Round ${circle.round + 1} of ${circle.size}` : 'Waiting for people'
  const free = circle.size - circle.members.length
  const paidKey = circle.members.filter((m) => m.paid).map((m) => m.addr).join(',')
  const prevPaid = useRef<{ id: number; set: Set<string> } | null>(null)
  useEffect(() => {
    const set = new Set(paidKey ? paidKey.split(',') : [])
    const prev = prevPaid.current
    prevPaid.current = { id: circle.id, set }
    const fly = (addr: string) => {
      const from = document.querySelector(`.members [data-addr="${addr}"]`)
      flyCoin(from, document.querySelector('[data-pot]'), { size: 28 }).then(() => pulse(document.querySelector('[data-pot]')))
    }
    if (shared.pendingPay === circle.id) {
      shared.pendingPay = null
      if (mine && set.has(me)) setTimeout(() => fly(me), 350)
    } else if (prev && prev.id === circle.id) {
      set.forEach((a) => { if (!prev.set.has(a)) fly(a) })
    }
  }, [paidKey, circle.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const slots: (typeof circle.members[number] | null)[] = [...circle.members, ...Array.from({ length: free }, () => null)]
  return (
    <>
      <Header back />
      <div className="cgrid">
      <div className="ccol cleft">
      <Hero {...{ circle, contacts, me }} cls="o1" />
      <BlurFade className="o2" delay={0.05}><h2 className="ctitle">{circle.name}</h2>
      <p className="csub">{sub} · Pot <b data-pot>{gnot(circle.amount * circle.size)}</b></p></BlurFade>
      {live && <BlurFade className="o4" delay={0.15}><Progress done={circle.paidCount} total={circle.size} />
        <p className="deadline">{due ? 'Time is up for this round.' : `Round ends in ${leftText(left)}`}</p></BlurFade>}
      <div className="members o6">
        {slots.map((m, i) => m
          ? <BlurFade key={m.addr} delay={0.18 + i * 0.05}><Avatar addr={m.addr} contacts={contacts} me={me} paid={live && m.paid} crown={live && circle.turn === m.addr} rec={badge(m)}
              tip={!live ? 'In the circle' : circle.turn === m.addr ? 'Gets the pot this round' : m.paid ? 'Has paid' : 'Has not paid yet'} /></BlurFade>
          : <div key={'e' + i} className="tile"><div className="avatar empty" style={{ width: 64, height: 64, borderRadius: 22 }}>?</div><div className="tname">Waiting</div></div>)}
      </div>
      </div>
      <div className="ccol cright">
      <VotePanels {...{ circle, me, contacts, wallet, busy, act }} />
      <ConfirmSeat {...{ circle, me, wallet, busy, act }} />
      {circle.done && <NextCircle {...{ circle, next, me, wallet, busy, act }} />}
      {mine && circle.members.some((m) => KNOWN[m.addr] === 'Risky') && circle.members.some((m) => KNOWN[m.addr] === 'Good saver') && !circle.done && (
        <section className="panel demo-tip o2b">
          <b>Demo steps</b>
          <ol>
            <li>Good saver paid. Risky offered to take less and will <b>not</b> pay.</li>
            <li>Pay your own share if you like, or skip it too.</li>
            <li>When the timer reaches 0:00, tap <b>Settle round</b>. Deposits cover the missing shares, Risky gets a “missed”, and the pot goes out.</li>
          </ol>
        </section>
      )}
      <BlurFade className="o3" delay={0.1}><div className="acts">
        {!mine
          ? <Act3 icon={Icons.rings} label="Ask to join" disabled={free <= 0 || circle.full || circle.done || circle.requests.some((r) => r.addr === me && r.status === 'pending')} onClick={() => go(`#/join/${circle.id}`)} />
          : <Act3 icon={Icons.coin} label={mine.paid && live ? 'Paid ✓' : 'Pay my share'} disabled={!live || mine.paid} onClick={() => go(`#/pay/${circle.id}`)} />}
        <Act3 icon={Icons.invite} label="Invite" onClick={() => setSheet('invite')} />
        <Act3 icon={Icons.crown} label="Whose turn" onClick={() => setSheet('turn')} />
      </div></BlurFade>
      {due && (
        <section className="panel center o5">
          <b>Anyone can close this round now.</b>
          <p className="hint">Anyone who did not pay is covered by their deposit and gets a “missed” on their record. The pot then goes out.</p>
          <button className="btn big" disabled={busy} onClick={() => act(async () => {
            // the chain clock can trail real time by a few seconds: retry quietly
            for (let i = 0; ; i++) {
              try { await wallet.call('Settle', [String(circle.id)]); return } catch (e) {
                if (i >= 6 || !String((e as Error)?.message ?? e).toLowerCase().includes('deadline has not passed')) throw e
                await new Promise((r) => setTimeout(r, 5000))
              }
            }
          })}>{busy ? 'Please wait…' : 'Settle round'}</button>
        </section>
      )}
      {(offers.length > 0 || (mine && mine.earned > 0)) && (
        <section className="panel offers o7">
          {offers.map((m, i) => (
            <p key={m.addr}>{i === 0 && live ? '👑 ' : ''}<b>{displayName(m.addr, contacts, me)}</b> offered to take {gnot(pot - m.offer)} instead of {gnot(pot)}</p>
          ))}
          {mine && mine.earned > 0 && <p className="earned">You earned {gnot(mine.earned)} from waiting.</p>}
        </section>
      )}
      {canBid && (
        <section className="panel bid o8">
          <b>Need it sooner? Offer to take less</b>
          <p className="hint">The highest offer gets the pot first. What you give up is shared with everyone else right away.</p>
          <input type="range" min={0} max={maxOffer} step={STEP} value={bidVal} onChange={(e) => setBid(Number(e.target.value))} aria-label="How much less" />
          <p className="bidtxt">{bidVal > 0 ? <>I'll take <b>{gnot(pot - bidVal)}</b> instead of {gnot(pot)}</> : 'No offer. You wait for your normal turn.'}</p>
          <button className="btn" disabled={busy || bidVal === myOffer} onClick={() => act(async () => { await wallet.call('Offer', [String(circle.id), String(bidVal)]); setBid(null) }, bidVal ? 'Offer sent' : 'Offer withdrawn')}>
            {bidVal === 0 && myOffer > 0 ? 'Withdraw my offer' : myOffer > 0 ? 'Change my offer' : 'Offer'}
          </button>
        </section>
      )}
      <BlurFade className="o9" delay={0.3}><section className="info">
        <div><span>Your share</span><b>{gnot(circle.amount)}</b></div>
        <div><span>Pot</span><b>{gnot(circle.amount * circle.size)}</b></div>
        <div><span>Deposit locked</span><b>{mine ? gnot(mine.deposit) : gnot(circle.deposit)}</b></div>
        <div><span>Next payout to</span><b>{live ? turnName : '—'}</b></div>
        <div><span>Rounds left</span><b>{circle.done ? 0 : circle.size - circle.round}</b></div>
      </section></BlurFade>
      </div>
      </div>
      <AnimatePresence>
        {sheet === 'invite' && (
          <Sheet onClose={() => setSheet(null)}>
            <h2 className="center">Invite friends</h2>
            <div className="invite-grid">
              <div className="center"><Qr text={link} /></div>
              <div className="center">
                <p className="hint wide-only">Scan the code with your phone, or send this link.</p>
                <p className="hint">Friends who open it can <b>ask to join</b>. Every member votes, and everyone has to say yes.</p>
                <code className="link">{link}</code>
                <button className="btn" onClick={() => (bp === 'm' && typeof navigator.share === 'function' ? navigator.share({ title: circle.name, url: link }) : navigator.clipboard?.writeText(link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800) }))}>{copied ? 'Link copied ✓' : bp === 'm' && typeof navigator.share === 'function' ? 'Share invite' : 'Copy link'}</button>
              </div>
            </div>
          </Sheet>
        )}
        {sheet === 'turn' && (
          <Sheet onClose={() => setSheet(null)}>
            <h2 className="center">Whose turn</h2>
            {live ? (
              <div className="center">
                <Avatar addr={circle.turn} contacts={contacts} me={me} size={96} crown />
                <p>{circle.turn === me ? 'It is your turn!' : `It is ${turnName}'s turn.`} When everyone has paid, they get the pot of <b>{gnot(circle.amount * circle.size)}</b>.</p>
              </div>
            ) : <p className="center hint">{circle.done ? 'Everyone has had a turn.' : 'The first turn starts when the circle is full.'}</p>}
            <button className="btn ghost" onClick={() => setSheet(null)}>Close</button>
          </Sheet>
        )}
      </AnimatePresence>
    </>
  )
}

// ---------------- Pay / Join ----------------
export function PayScreen({ circle, me, contacts, busy, act, wallet }: { circle: Circle; busy: boolean; act: Act; wallet: Wallet } & Common) {
  const mine = circle.members.find((m) => m.addr === me)
  const [done, setDone] = useState<string | null>(null)
  const youWin = circle.turn === me
  return (
    <>
      <Header back />
      <div className="hero"><CircleCard c={circle} mini={minis(contacts, me)} /></div>
      {done ? (
        <section className="panel center">
          <h2>{done}</h2>
          <button className="btn big" onClick={() => go(`#/c/${circle.id}`)}>Back to circle</button>
        </section>
      ) : (
        <section className="panel center">
          <p>Round {circle.round + 1} of {circle.size}. {circle.paidCount} of {circle.size} have paid.{circle.turn && <> The pot goes to <b>{displayName(circle.turn, contacts, me)}</b>.</>}</p>
          <button className="btn huge shimmer" disabled={busy || !mine || mine.paid || !circle.full || circle.done}
            onClick={() => act(async () => {
              await wallet.call('Pay', [String(circle.id)], circle.amount)
              shared.pendingPay = circle.id
              setDone(circle.paidCount + 1 === circle.size && youWin ? `You paid ${gnot(circle.amount)} and the whole pot is yours!` : `You paid ${gnot(circle.amount)}. Thank you!`)
              setTimeout(() => go(`#/c/${circle.id}`), 900)
            })}>
            {busy ? 'Please wait…' : mine?.paid ? 'You already paid' : `Pay my share · ${gnot(circle.amount)}`}
          </button>
          {!mine && <p className="error">You are not in this circle.</p>}
        </section>
      )}
    </>
  )
}

export function JoinScreen({ circle, me, contacts, busy, act, wallet }: { circle: Circle; busy: boolean; act: Act; wallet: Wallet } & Common) {
  const already = circle.members.some((m) => m.addr === me)
  const asked = circle.requests.some((r) => r.addr === me && r.status === 'pending')
  const started = circle.full || circle.done
  const direct = circle.from >= 0 && circle.carry.includes(me)
  return (
    <>
      <Header back />
      <div className="hero"><CircleCard c={circle} mini={minis(contacts, me)} /></div>
      <section className="panel center">
        <h2>Ask to join “{circle.name}”?</h2>
        <p>{circle.size} people · {gnot(circle.amount)} each round · the pot is {gnot(circle.amount * circle.size)}</p>
        <p className="hint">The people in the circle vote, and <b>everyone has to say yes</b>. You lock a deposit of <b>{gnot(circle.deposit)}</b> now. It is held safely and comes back on its own if you are not approved. If you get in, it covers you if you miss a payment and comes back when the circle ends.{circle.cleanOnly && ' Only savers with no missed payments can join.'}</p>
        <div className="members center-row">
          {circle.members.map((m) => <Avatar key={m.addr} addr={m.addr} contacts={contacts} me={me} size={52} rec={badge(m)} />)}
        </div>
        {already ? (
          <button className="btn big" onClick={() => go(`#/c/${circle.id}`)}>You are in. Open circle</button>
        ) : asked ? (
          <button className="btn big" onClick={() => go(`#/c/${circle.id}`)}>You asked. See the vote</button>
        ) : started ? (
          <p className="error">This circle has already started, so no one else can join.</p>
        ) : direct ? (
          <button className="btn big" disabled={busy} onClick={() => act(async () => { await wallet.call('Join', [String(circle.id)], circle.deposit); go(`#/c/${circle.id}`) })}>
            {busy ? 'Please wait…' : `Confirm my seat · lock ${gnot(circle.deposit)}`}
          </button>
        ) : (
          <button className="btn big" disabled={busy} onClick={() => act(async () => { await wallet.call('AskToJoin', [String(circle.id)], circle.deposit); go(`#/c/${circle.id}`) })}>
            {busy ? 'Please wait…' : `Ask to join · lock ${gnot(circle.deposit)}`}
          </button>
        )}
      </section>
    </>
  )
}

// ---------------- Payout moment ----------------
export function PayoutMoment({ amount, name, isMe, circleName, onClose }: { amount: number; name: string; isMe: boolean; circleName: string; onClose: () => void }) {
  const v = amount / UGNOT
  return (
    <Sheet onClose={onClose}>
      <div className="center payout">
        <p className="hint">{circleName}</p>
        <h2>{isMe ? 'The pot is yours!' : `${name} gets the pot!`}</h2>
        <div className="bignum">$<NumberTicker value={v} decimals={Number.isInteger(v) ? 0 : 2} /> <small>test money</small></div>
        <button className="btn big" onClick={onClose}>Nice!</button>
      </div>
    </Sheet>
  )
}

// ---------------- Welcome / money note ----------------
const DEMO_CARDS: CardData[] = [
  { id: 0, name: 'Family', amount: 1_000_000, size: 5, full: true, done: false, paidCount: 3, members: [] },
  { id: 3, name: 'Trip fund', amount: 2_000_000, size: 4, full: true, done: false, paidCount: 1, members: [] },
  { id: 1, name: 'Friends', amount: 1_000_000, size: 3, full: true, done: false, paidCount: 2, members: [] },
]
export function Welcome({ onWallet }: { onWallet: (w: Wallet) => void }) {
  const [err, setErr] = useState('')
  const rot = [-7, 5, -2], y = [0, 46, 94]
  return (
    <div className="page welcome">
      <h1 className="big">Rotara</h1>
      <p className="lead">Save together with friends. Everyone pays a little each round, and one person takes the whole pot, until everyone has had a turn.</p>
      <div className="demo-fan">
        {DEMO_CARDS.map((c, i) => (
          <div key={c.id} className="demo-card" style={{ transform: `translateY(${y[i]}px) rotate(${rot[i]}deg)`, zIndex: i }}><CircleCard c={c} /></div>
        ))}
      </div>
      {hasAdena() && (
        <button className="btn big" onClick={async () => {
          try { const w = await connectAdena(); localStorage.setItem('rotara.wallet', 'adena'); onWallet(w) } catch (e) { setErr(friendlyError(e)) }
        }}>Connect my wallet</button>
      )}
      <button className={'btn big' + (hasAdena() ? ' ghost' : '')} onClick={async () => {
        localStorage.setItem('rotara.wallet', 'demo'); onWallet(await connectDemo())
      }}>Try with a test account</button>
      <p className="hint center">A test account uses play money only.</p>
      {err && <p className="error center">{err}</p>}
    </div>
  )
}
