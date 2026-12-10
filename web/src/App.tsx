import { useCallback, useEffect, useMemo, useState } from 'react'
import { friendlyError, getBalance, gnot, listCircles, type Circle } from './chain'
import { loadContacts, saveContact, displayName, type Contact } from './contacts'
import { connectAdena, connectDemo, DemoLowError, hasAdena, topUpFromDemo, type Wallet } from './wallet'
import { Avatar, ContactPrompt, Guide, Progress, Qr } from './ui'
import { UGNOT } from './config'

const useHash = () => {
  const [h, setH] = useState(location.hash || '#/')
  useEffect(() => {
    const f = () => setH(location.hash || '#/')
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  return h
}
const go = (h: string) => { location.hash = h }
const inviteLink = (id: number) => `${location.origin}${location.pathname}#/join/${id}`

export default function App() {
  const hash = useHash()
  const [wallet, setWallet] = useState<Wallet | null>(null)
  const [circles, setCircles] = useState<Circle[]>([])
  const [loaded, setLoaded] = useState(false)
  const [contacts, setContacts] = useState(loadContacts)
  const [balance, setBalance] = useState(0)
  const [toast, setToast] = useState<{ text: string; bad?: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const [guideOff, setGuideOff] = useState(!!localStorage.getItem('rotara.guideDone'))

  useEffect(() => {
    if (localStorage.getItem('rotara.wallet') === 'demo') connectDemo().then(setWallet)
  }, [])

  const refresh = useCallback(async () => {
    try {
      setCircles(await listCircles())
      if (wallet) setBalance(await getBalance(wallet.address))
    } catch {
      /* keep what we have; try again next time */
    } finally {
      setLoaded(true)
    }
  }, [wallet])
  useEffect(() => {
    refresh()
    const t = setInterval(refresh, 4000)
    return () => clearInterval(t)
  }, [refresh])

  const say = (text: string, bad = false) => {
    setToast({ text, bad })
    setTimeout(() => setToast(null), 4500)
  }
  const act = async (f: () => Promise<void>, ok?: string) => {
    setBusy(true)
    try {
      await f()
      if (ok) say(ok)
      await refresh()
    } catch (e) {
      say(friendlyError(e), true)
    } finally {
      setBusy(false)
    }
  }

  const me = wallet?.address ?? ''
  const route = hash.replace(/^#\/?/, '').split('/')
  const circleId = Number(route[1])
  const circle = circles.find((c) => c.id === circleId)

  // Ask once about each new person in the circle being viewed.
  const stranger = useMemo(() => {
    if (route[0] !== 'c' || !circle || !me) return undefined
    return circle.members.find((m) => m.addr !== me && !contacts[m.addr]?.asked)?.addr
  }, [circle, me, contacts, route])
  const updateContact = (addr: string, c: Contact) => setContacts(saveContact(addr, c))

  if (!wallet) return <Welcome onWallet={setWallet} />

  let screen
  if (route[0] === 'c' && circle) screen = <CircleScreen {...{ circle, me, contacts }} />
  else if (route[0] === 'pay' && circle) screen = <PayScreen {...{ circle, me, contacts, busy, act, wallet }} />
  else if (route[0] === 'join' && (circle || !loaded)) screen = circle ? <JoinScreen {...{ circle, me, busy, act, wallet }} /> : <p className="center">Loading…</p>
  else if (route[0] === 'c' || route[0] === 'pay' || route[0] === 'join')
    screen = <div className="card center"><h2>We could not find that circle</h2><button className="btn" onClick={() => go('#/')}>Back to my circles</button></div>
  else
    screen = <Home {...{ circles, me, contacts, loaded, busy, act, wallet, guideOff }} closeGuide={() => { localStorage.setItem('rotara.guideDone', '1'); setGuideOff(true) }} />

  return (
    <div className="app">
      <header>
        <a href="#/" className="logo">Rotara</a>
        <span className="wallet">{gnot(balance)}</span>
      </header>
      {wallet.kind === 'demo' && loaded && balance < UGNOT * 2 && <AddMoney address={wallet.address} onDone={refresh} />}
      <main>{screen}</main>
      {stranger && (
        <ContactPrompt addr={stranger} onSkip={() => updateContact(stranger, { asked: true })} onSave={(c) => updateContact(stranger, c)} />
      )}
      {toast && <div className={'toast' + (toast.bad ? ' bad' : '')} role="status">{toast.text}</div>}
    </div>
  )
}

function Welcome({ onWallet }: { onWallet: (w: Wallet) => void }) {
  const [err, setErr] = useState('')
  return (
    <div className="app welcome">
      <h1>Rotara</h1>
      <p className="lead">Save together with friends. Everyone pays a little each round, and one person takes the whole pot, until everyone has had a turn.</p>
      {hasAdena() && (
        <button className="btn big" onClick={async () => {
          try { const w = await connectAdena(); localStorage.setItem('rotara.wallet', 'adena'); onWallet(w) } catch (e) { setErr(friendlyError(e)) }
        }}>Connect my wallet</button>
      )}
      <button className={'btn big' + (hasAdena() ? ' ghost' : '')} onClick={async () => {
        localStorage.setItem('rotara.wallet', 'demo'); onWallet(await connectDemo())
      }}>Try with a test account</button>
      <p className="hint">A test account uses play money only.</p>
      {err && <p className="error">{err}</p>}
    </div>
  )
}

function AddMoney({ address, onDone }: { address: string; onDone: () => void }) {
  const [state, setState] = useState<'working' | 'low' | 'error'>('working')
  const [tries, setTries] = useState(0)
  useEffect(() => {
    let live = true
    setState('working')
    topUpFromDemo(address)
      .then(onDone)
      .catch((e) => live && setState(e instanceof DemoLowError ? 'low' : 'error'))
    return () => { live = false }
  }, [address, tries]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className="card note">
      {state === 'working' && <b>Getting you some play money…</b>}
      {state === 'error' && <><b>We could not add play money yet.</b><button className="btn small ghost" onClick={() => setTries(tries + 1)}>Try again</button></>}
      {state === 'low' && (
        <>
          <b>Our free play money is running low right now.</b>
          <p className="hint">Please try again later, or get some yourself at faucet.gno.land using this address:</p>
          <code>{address}</code>
          <button className="btn small ghost" onClick={() => navigator.clipboard?.writeText(address)}>Copy</button>
          <button className="btn small ghost" onClick={() => setTries(tries + 1)}>Try again</button>
        </>
      )}
    </section>
  )
}

type Common = { me: string; contacts: Record<string, Contact> }
type Act = (f: () => Promise<void>, ok?: string) => Promise<void>

function Home({ circles, me, contacts, loaded, busy, act, wallet, guideOff, closeGuide }:
  { circles: Circle[]; loaded: boolean; busy: boolean; act: Act; wallet: Wallet; guideOff: boolean; closeGuide: () => void } & Common) {
  const mine = circles.filter((c) => c.members.some((m) => m.addr === me))
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('1')
  const [size, setSize] = useState(3)
  const [open, setOpen] = useState(false)
  return (
    <>
      {!guideOff && <Guide onClose={closeGuide} />}
      <h2>My circles</h2>
      {!loaded && <p className="center">Loading…</p>}
      {loaded && mine.length === 0 && <p className="card center">You are not in a circle yet. Start one, or open an invite link from a friend.</p>}
      {mine.map((c) => (
        <a key={c.id} className="card row" href={`#/c/${c.id}`}>
          <div>
            <b>{c.name}</b>
            <div className="hint">{c.done ? 'Finished' : c.full ? `Round ${c.round + 1} of ${c.size}` : `${c.members.length} of ${c.size} joined`} · {gnot(c.amount)} each</div>
          </div>
          <div className="avatars">{c.members.slice(0, 4).map((m) => <Avatar key={m.addr} addr={m.addr} contacts={contacts} me={me} size={36} />)}</div>
        </a>
      ))}
      {!open ? (
        <button className="btn big" onClick={() => setOpen(true)}>Start a circle</button>
      ) : (
        <form className="card" onSubmit={(e) => {
          e.preventDefault()
          const ug = Math.round(parseFloat(amount) * UGNOT)
          act(async () => {
            await wallet.call('CreateCircle', [name, String(ug), String(size)])
            const all = await listCircles()
            const mineNew = all.filter((c) => c.members[0]?.addr === me).pop()
            if (mineNew) go(`#/c/${mineNew.id}`)
          })
        }}>
          <label>Circle name<input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="Friends" required /></label>
          <label>Each person pays (GNOT)<input type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required /></label>
          <label>How many people<input type="number" min="2" max="20" value={size} onChange={(e) => setSize(Number(e.target.value))} required /></label>
          <button className="btn big" disabled={busy}>{busy ? 'Please wait…' : 'Create circle'}</button>
        </form>
      )}
    </>
  )
}

function JoinScreen({ circle, me, busy, act, wallet }: { circle: Circle; busy: boolean; act: Act; wallet: Wallet } & { me: string }) {
  const already = circle.members.some((m) => m.addr === me)
  return (
    <div className="card center">
      <h2>Join “{circle.name}”?</h2>
      <p>{circle.size} people · {gnot(circle.amount)} each round · the pot is {gnot(circle.amount * circle.size)}</p>
      {already ? (
        <button className="btn big" onClick={() => go(`#/c/${circle.id}`)}>You are in — open circle</button>
      ) : circle.members.length >= circle.size ? (
        <p className="error">This circle is full.</p>
      ) : (
        <button className="btn big" disabled={busy} onClick={() => act(async () => { await wallet.call('Join', [String(circle.id)]); go(`#/c/${circle.id}`) })}>
          {busy ? 'Please wait…' : 'Join this circle'}
        </button>
      )}
    </div>
  )
}

function CircleScreen({ circle, me, contacts }: { circle: Circle } & Common) {
  const mine = circle.members.find((m) => m.addr === me)
  const link = inviteLink(circle.id)
  const free = circle.size - circle.members.length
  const slots = [...circle.members, ...Array.from({ length: free }, () => null)]
  return (
    <>
      <a href="#/" className="back">← My circles</a>
      <section className="card hero">
        <h2>{circle.name}</h2>
        <div className="pot">Pot <b>{gnot(circle.amount * circle.size)}</b></div>
        {circle.full && !circle.done && <Progress done={circle.paidCount} total={circle.size} />}
        <div className="hint">
          {circle.done ? 'This circle has finished 🎉' : circle.full ? `Round ${circle.round + 1} of ${circle.size}` : `Waiting for people: ${circle.members.length} of ${circle.size} joined`}
        </div>
        {circle.full && !circle.done && <div className="turn">Whose turn: <b>{displayName(circle.turn, contacts, me)}</b> 👑</div>}
      </section>
      <div className="tiles">
        {slots.map((m, i) => m
          ? <Avatar key={m.addr} addr={m.addr} contacts={contacts} me={me} paid={circle.full && m.paid} crown={circle.full && !circle.done && circle.turn === m.addr} />
          : <div key={'e' + i} className="tile"><div className="avatar empty" style={{ width: 64, height: 64 }}>?</div><div className="tname">Waiting</div></div>)}
      </div>
      {circle.full && !circle.done && mine && !mine.paid && <button className="btn big" onClick={() => go(`#/pay/${circle.id}`)}>Pay my share</button>}
      {circle.full && !circle.done && mine?.paid && <p className="card center">✓ You paid this round. Waiting for the others.</p>}
      {free > 0 && (
        <section className="card center">
          <h3>Invite friends</h3>
          <Qr text={link} />
          <code className="link">{link}</code>
          <button className="btn ghost small" onClick={() => (navigator.share ? navigator.share({ title: circle.name, url: link }) : navigator.clipboard?.writeText(link))}>Share invite</button>
        </section>
      )}
    </>
  )
}

function PayScreen({ circle, me, contacts, busy, act, wallet }: { circle: Circle; busy: boolean; act: Act; wallet: Wallet } & Common) {
  const mine = circle.members.find((m) => m.addr === me)
  const [done, setDone] = useState<string | null>(null)
  if (done) return (
    <div className="card center">
      <h2>{done}</h2>
      <button className="btn big" onClick={() => go(`#/c/${circle.id}`)}>Back to circle</button>
    </div>
  )
  const youWin = circle.turn === me
  return (
    <div className="card center">
      <a href={`#/c/${circle.id}`} className="back">← {circle.name}</a>
      <p>Round {circle.round + 1} of {circle.size}</p>
      <p>{circle.paidCount} of {circle.size} have paid. {circle.turn && <>The pot goes to <b>{displayName(circle.turn, contacts, me)}</b>.</>}</p>
      <button className="btn huge" disabled={busy || !mine || mine.paid}
        onClick={() => act(async () => {
          await wallet.call('Pay', [String(circle.id)], circle.amount)
          setDone(circle.paidCount + 1 === circle.size && youWin ? `You paid ${gnot(circle.amount)} — and the whole pot is yours! 🎉` : `You paid ${gnot(circle.amount)}. Thank you!`)
        })}>
        {busy ? 'Please wait…' : mine?.paid ? 'You already paid' : `Pay my share · ${gnot(circle.amount)}`}
      </button>
      {!mine && <p className="error">You are not in this circle.</p>}
    </div>
  )
}
