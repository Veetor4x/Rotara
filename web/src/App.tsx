import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { AnimatePresence, MotionConfig } from 'motion/react'
import { friendlyError, getBalanceStrict, gnot, isSlow, listCircles, SLOW_TEXT, subscribeSlow, type Circle } from './chain'
import { loadContacts, saveContact, displayName, KNOWN, type Contact } from './contacts'
import { CapError, connectDemo, DemoLowError, IpError, resetDemo, SlowError, topUpFromDemo, UsedError, type Wallet } from './wallet'
import { Balance, ContactPrompt, Icons } from './ui'
import { burst, flyCoin, pulse, installClickSpark, sleep } from './bits'
import { UGNOT, WELCOME_TEXT } from './config'
import { Intro } from './intro'
import { CircleScreen, go, Home, JoinScreen, NewScreen, PayScreen, PayoutMoment, Welcome, type View } from './screens'

const useHash = () => {
  const [h, setH] = useState(location.hash || '#/')
  useEffect(() => {
    const f = () => { setH(location.hash || '#/'); window.scrollTo(0, 0) }
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  return h
}

type Payout = { amount: number; addr: string; circleName: string }

export default function App() {
  const hash = useHash()
  const netSlow = useSyncExternalStore(subscribeSlow, isSlow)
  const [wallet, setWallet] = useState<Wallet | null>(null)
  const [circles, setCircles] = useState<Circle[]>([])
  const [loaded, setLoaded] = useState(false)
  const [contacts, setContacts] = useState(loadContacts)
  const [balance, setBalance] = useState(0)
  const [balReady, setBalReady] = useState(false)
  const [toast, setToast] = useState<{ text: string; bad?: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const [guideOff, setGuideOff] = useState(!!localStorage.getItem('rotara.guideDone'))
  const [view, setViewState] = useState<View>((localStorage.getItem('rotara.view') as View) || 'stack')
  const [payout, setPayout] = useState<Payout | null>(null)
  const seen = useRef<Record<number, { round: number; done: boolean; had: string[]; offers: Record<string, number> }> | null>(null)

  useEffect(() => installClickSpark(), [])
  const [intro, setIntro] = useState(!localStorage.getItem('rotara.introDone'))
  const closeIntro = () => { localStorage.setItem('rotara.introDone', '1'); setIntro(false) }
  const introEl = <AnimatePresence>{intro && <Intro key="intro" onClose={closeIntro} />}</AnimatePresence>
  const setView = (v: View) => { localStorage.setItem('rotara.view', v); setViewState(v) }

  useEffect(() => {
    if (localStorage.getItem('rotara.wallet') === 'demo') connectDemo().then(setWallet)
  }, [])

  const refresh = useCallback(async () => {
    try {
      setCircles(await listCircles())
      if (wallet) { setBalance(await getBalanceStrict(wallet.address)); setBalReady(true) }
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

  const me = wallet?.address ?? ''
  useEffect(() => { seen.current = null; setBalReady(false) }, [me])

  // A round just paid out in one of my circles: celebrate.
  useEffect(() => {
    if (!me || !loaded) return
    const prev = seen.current
    const next: Record<number, { round: number; done: boolean; had: string[]; offers: Record<string, number> }> = {}
    for (const c of circles) {
      next[c.id] = { round: c.round, done: c.done, had: c.members.filter((m) => m.hadTurn).map((m) => m.addr), offers: Object.fromEntries(c.members.map((m) => [m.addr, m.offer])) }
      const p = prev?.[c.id]
      if (p && c.members.some((m) => m.addr === me) && (c.round > p.round || (c.done && !p.done))) {
        const winner = c.members.find((m) => m.hadTurn && !p.had.includes(m.addr))?.addr
        if (winner) {
          const info = { amount: c.amount * c.size - (p.offers[winner] ?? 0), addr: winner, circleName: c.name }
          // The pot flies to the winner's face (if visible), then the celebration.
          const pot = document.querySelector('[data-pot]'), face = document.querySelector(`.members [data-addr="${winner}"]`)
          ;(pot && face ? flyCoin(pot, face, { text: gnot(info.amount), size: 34 }).then(() => { pulse(face); return sleep(150) }) : Promise.resolve())
            .then(() => { setPayout(info); burst() })
        }
      }
    }
    seen.current = next
  }, [circles, me, loaded])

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

  const route = hash.replace(/^#\/?/, '').split('/')
  const circle = circles.find((c) => c.id === Number(route[1]))

  const stranger = useMemo(() => {
    if (route[0] !== 'c' || !circle || !me) return undefined
    if (!circle.members.some((m) => m.addr === me)) return undefined
    return circle.members.find((m) => m.addr !== me && !KNOWN[m.addr] && !contacts[m.addr]?.asked)?.addr
  }, [circle, me, contacts, route])
  const updateContact = (addr: string, c: Contact) => setContacts(saveContact(addr, c))

  if (!wallet) return <MotionConfig reducedMotion="user"><Welcome onWallet={setWallet} />{introEl}</MotionConfig>

  const common = { me, contacts }
  let screen
  if (route[0] === 'new') screen = <NewScreen {...{ circles, me, busy, act, wallet }} />
  else if ((route[0] === 'c' || route[0] === 'pay' || route[0] === 'join') && !circle && !loaded) screen = <p className="center hint">Loading…</p>
  else if (route[0] === 'c' && circle) screen = <CircleScreen {...{ circle, next: circles.find((c) => c.from === circle.id), wallet, busy, act, ...common }} />
  else if (route[0] === 'pay' && circle) screen = <PayScreen {...{ circle, busy, act, wallet, ...common }} />
  else if (route[0] === 'join' && circle) screen = <JoinScreen {...{ circle, busy, act, wallet, ...common }} />
  else if (route[0] === 'c' || route[0] === 'pay' || route[0] === 'join')
    screen = <section className="panel center"><h2>We could not find that circle</h2><button className="btn" onClick={() => go('#/')}>Back to my circles</button></section>
  else screen = <Home {...{ circles, loaded, guideOff, view, setView, wallet, ...common }} onHelp={() => setIntro(true)} closeGuide={() => { localStorage.setItem('rotara.guideDone', '1'); setGuideOff(true) }} />

  const onNew = route[0] === 'new'
  const showDock = route[0] === '' || onNew || route[0] === 'c'
  return (
    <MotionConfig reducedMotion="user">
      <Balance.Provider value={balance}>
        <div className="shell">
        <aside className="side" aria-label="Main">
          <div className="logo">Rotara</div>
          <nav>
            <button className={!onNew && route[0] !== 'c' ? 'on' : route[0] === 'c' ? 'on' : ''} onClick={() => go('#/')}>{Icons.stack}Circles</button>
            <button className={onNew ? 'on' : ''} onClick={() => go('#/new')}>{Icons.plus}New circle</button>
            <button onClick={() => setIntro(true)}><span className="qmark">?</span>How it works</button>
          </nav>
          <button className="linkbtn side-reset" onClick={resetDemo}>Reset demo</button>
          <div className="side-bal"><span className="chip">{gnot(balance)} <small>test money</small></span></div>
        </aside>
        <main className="page">
          {netSlow && <div className="netslow" role="status">{SLOW_TEXT}</div>}
          {loaded && balReady && balance < UGNOT * (wallet.kind === 'demo' ? 0.3 : 0.6) && (
            <AddMoney address={wallet.address} kind={wallet.kind} onDone={refresh} onSent={() => say(`We sent you ${WELCOME_TEXT} test money to try Rotara.`)} />
          )}
          {screen}
        </main>
        </div>
        {showDock && (
          <nav className="dock" aria-label="Main">
            <button className={!onNew ? 'on' : ''} onClick={() => go('#/')}>{Icons.stack}Circles</button>
            <button className={onNew ? 'on' : ''} onClick={() => go('#/new')}>{Icons.plus}New circle</button>
          </nav>
        )}
        <AnimatePresence>
          {stranger && <ContactPrompt key={stranger} addr={stranger} onSkip={() => updateContact(stranger, { asked: true })} onSave={(c) => updateContact(stranger, c)} />}
          {payout && (
            <PayoutMoment key="payout" amount={payout.amount} circleName={payout.circleName} isMe={payout.addr === me}
              name={displayName(payout.addr, contacts, me)} onClose={() => setPayout(null)} />
          )}
        </AnimatePresence>
        {introEl}
        {toast && <div className={'toast' + (toast.bad ? ' bad' : '')} role="status">{toast.text}</div>}
      </Balance.Provider>
    </MotionConfig>
  )
}

function AddMoney({ address, kind, onDone, onSent }: { address: string; kind: 'adena' | 'demo'; onDone: () => void; onSent: () => void }) {
  const [state, setState] = useState<'working' | 'low' | 'used' | 'cap' | 'ip' | 'slow' | 'error'>('working')
  const [tries, setTries] = useState(0)
  useEffect(() => {
    let live = true
    setState('working')
    topUpFromDemo(address)
      .then(() => { onSent(); onDone() })
      .catch((e) => live && setState(e instanceof DemoLowError ? 'low' : e instanceof UsedError ? 'used' : e instanceof CapError ? 'cap' : e instanceof IpError ? 'ip' : e instanceof SlowError ? 'slow' : 'error'))
    return () => { live = false }
  }, [address, tries]) // eslint-disable-line react-hooks/exhaustive-deps
  const faucet = <>Get some yourself at faucet.gno.land using this address: <code>{address}</code> <button className="btn small ghost" onClick={() => navigator.clipboard?.writeText(address)}>Copy</button></>
  return (
    <section className="panel note">
      {state === 'working' && <b>Getting you some test money…</b>}
      {state === 'slow' && <><b>{SLOW_TEXT}</b><button className="btn small ghost" onClick={() => setTries(tries + 1)}>Try again</button></>}
      {state === 'error' && <><b>We could not add test money yet.</b><button className="btn small ghost" onClick={() => setTries(tries + 1)}>Try again</button></>}
      {state === 'low' && (
        <>
          <b>Our free test money is running low right now.</b>
          <p className="hint">Please try again later. {faucet}</p>
          <button className="btn small ghost" onClick={() => setTries(tries + 1)}>Try again</button>
        </>
      )}
      {state === 'used' && (
        <>
          <b>You have used your free test money.</b>
          <p className="hint">{kind === 'demo' ? 'Tap the ? button, then Reset demo, for a fresh test account.' : faucet}</p>
        </>
      )}
      {state === 'ip' && (
        <>
          <b>Too many test accounts were made from your network today.</b>
          <p className="hint">Please try again tomorrow. {faucet}</p>
        </>
      )}
      {state === 'cap' && (
        <>
          <b>This device has used up its free test money.</b>
          <p className="hint">{faucet}</p>
        </>
      )}
    </section>
  )
}
