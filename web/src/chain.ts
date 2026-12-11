import { GnoJSONRPCProvider } from '@gnolang/gno-js-client'
import { REALM_PATH, RPC_URLS, UGNOT } from './config'
import { registerMembers } from './contacts'

export type Member = {
  addr: string; paid: boolean
  deposit: number; offer: number; earned: number; hadTurn: boolean
  missedHere: number; defaultedHere: boolean
  done: number; onTime: number; late: number; missed: number; defaulted: number
}
export type Req = {
  addr: string; deposit: number; deadline: number
  status: 'pending' | 'admitted' | 'rejected' | 'expired' | 'cancelled' | 'closed'
  yes: string[]; no: string[]; done: number; missed: number
}
// A request whose vote time is over counts as expired even before the refund has been sent.
export const reqState = (r: Req, nowSec: number): Req['status'] => (r.status === 'pending' && nowSec > r.deadline ? 'expired' : r.status)
export type Circle = {
  id: number
  name: string
  amount: number // ugnot
  size: number
  deposit: number // ugnot each person locks
  period: number // seconds per round
  deadline: number // unix seconds
  cleanOnly: boolean
  round: number
  done: boolean
  full: boolean
  paidCount: number
  turn: string
  members: Member[]
  voteWindow: number // seconds a request to join stays open
  carryUntil: number // seats are held for returning members until then
  from: number // earlier circle this one continues, or -1
  carry: string[] // members of the earlier circle
  requests: Req[]
}

// The public nodes sometimes stall a request. Every read gets ~8 s; then the next official endpoint is tried
// (same chain, different address). Sending a transaction is never repeated on another node.
const withTimeout = <T,>(p: Promise<T>, ms: number) =>
  new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms)
    p.then((v) => { clearTimeout(t); resolve(v) }, (e) => { clearTimeout(t); reject(e) })
  })
const NETWORK_DOWN = /timeout|network|econn|fetch|socket|abort|50\d|failed to connect/i
export const isNetworkError = (e: unknown) => NETWORK_DOWN.test(e instanceof Error ? e.message : String(e))

// "The test network is slow" flag, shown as a calm banner.
let slow = false
const slowSubs = new Set<() => void>()
const setSlow = (v: boolean) => { if (slow !== v) { slow = v; slowSubs.forEach((f) => f()) } }
export const subscribeSlow = (f: () => void) => { slowSubs.add(f); return () => { slowSubs.delete(f) } }
export const isSlow = () => slow

const made: Promise<GnoJSONRPCProvider>[] = []
const providerAt = (i: number) => (made[i] ||= GnoJSONRPCProvider.create(RPC_URLS[i]))
let active = 0
async function viaProvider(prop: string, args: unknown[]): Promise<unknown> {
  const send = /^(send|broadcast)/i.test(prop)
  const order = send ? [active] : [active, ...RPC_URLS.map((_, i) => i).filter((i) => i !== active)]
  let last: unknown
  for (const i of order) {
    try {
      const p = (await providerAt(i)) as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>
      const r = await withTimeout(p[prop](...args), send ? 45000 : 8000)
      active = i; setSlow(false)
      return r
    } catch (e) {
      last = e
      if (!isNetworkError(e)) { setSlow(false); throw e } // the node answered: a real answer, not a slow network
      setSlow(true)
    }
  }
  throw last
}
// One provider that quietly switches between the official endpoints.
const resilient = new Proxy({} as GnoJSONRPCProvider, {
  get: (_t, prop) => (typeof prop === 'string' && prop !== 'then' ? (...args: unknown[]) => viaProvider(prop, args) : undefined),
})
export const providerP: Promise<GnoJSONRPCProvider> = Promise.resolve(resilient)

export async function listCircles(): Promise<Circle[]> {
  const out = await (await providerP).getRenderOutput(REALM_PATH, 'data')
  const all = JSON.parse(out) as Circle[]
  all.forEach((c) => registerMembers([...c.members.map((m) => m.addr), ...c.requests.map((r) => r.addr)]))
  return all
}

export async function getCircle(id: number): Promise<Circle | null> {
  const out = await (await providerP).getRenderOutput(REALM_PATH, `data/${id}`)
  return JSON.parse(out) as Circle | null
}

export async function getBalance(addr: string): Promise<number> {
  try {
    return await (await providerP).getBalance(addr, 'ugnot')
  } catch (e) {
    console.error('balance', e)
    return 0
  }
}

// Like getBalance, but a failed lookup throws instead of looking like "no money".
// An address the chain has never seen has no coins (the lookup errors), so only a dead connection counts as a real failure.
export async function getBalanceStrict(addr: string): Promise<number> {
  const p = await providerP
  try {
    return await p.getBalance(addr, 'ugnot')
  } catch (e) {
    await p.getBlockNumber() // throws if the connection is down
    return 0
  }
}

export function gnot(ugnot: number): string {
  const v = ugnot / UGNOT
  return `$${Number.isInteger(v) ? v : v.toFixed(2).replace(/\.?0+$/, '')}`
}

// Turn chain messages into everyday sentences.
const FRIENDLY: [string, string][] = [
  ['you already paid this round', 'You already paid this round.'],
  ['you are not in this circle', 'You are not in this circle.'],
  ['you already joined this circle', 'You already joined this circle.'],
  ['this circle is full', 'This circle is full.'],
  ['waiting for more people to join', 'Waiting for more people to join.'],
  ['this circle has finished', 'This circle has finished.'],
  ['wrong amount for this circle', 'That is not the right amount for this circle.'],
  ['circle not found', 'We could not find that circle.'],
  ['a circle needs 2 to 20 people', 'A circle needs 2 to 20 people.'],
  ['amount must be more than 0', 'The amount must be more than 0.'],
  ['give your circle a name', 'Give your circle a name (up to 40 letters).'],
  ['wrong deposit', 'That is not the right deposit for this circle.'],
  ['deadline has not passed', 'The round is not over yet.'],
  ['already had your turn', 'You already had your turn.'],
  ['at most half', 'You can offer to take at most half of the pot less.'],
  ['no missed payments', 'This circle only accepts savers with no missed payments.'],
  ['right amount', 'Please send the right amount.'],
  ['insufficient', 'Not enough money in your wallet.'],
  ['already started', 'This circle has already started, so no one else can join.'],
  ['you already asked', 'You already asked to join this circle.'],
  ['no open request', 'That request is no longer open.'],
  ['already voted', 'You already voted on this.'],
  ['every seat is taken', 'Every seat is taken or held for returning members.'],
  ['only members of the finished', 'Only members of the finished circle can rejoin this way.'],
  ['at least as many seats', 'The next circle needs at least as many seats as the last one.'],
  ['has not finished', 'That circle has not finished yet.'],
  ['vote time', 'Voting time must be between 10 seconds and 30 days.'],
  ['rejected', 'You cancelled that.'],
]

export const SLOW_TEXT = 'The Gno test network is slow right now. Please try again in a few minutes.'
export function friendlyError(e: unknown): string {
  const msg = (e instanceof Error ? e.message : String(e)).toLowerCase()
  for (const [needle, text] of FRIENDLY) if (msg.includes(needle)) return text
  if (isNetworkError(e)) return SLOW_TEXT
  return 'Something went wrong. Please try again.'
}

// A short public record, shown instead of any identity.
export function badge(m: Pick<Member, 'done' | 'onTime' | 'late' | 'missed'>): string {
  if (!m.done && !m.missed) return 'New saver'
  return `${m.done} done · ${m.missed} missed`
}

export function leftText(secs: number): string {
  const s = Math.max(0, Math.ceil(secs))
  if (s >= 86400) return `${Math.round(s / 86400)} d`
  if (s >= 3600) return `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

// ---- schedule in everyday words ----
export function everyText(period: number): string {
  if (period >= 2_000_000) return 'Every month'
  if (period >= 600_000) return 'Every week'
  if (period >= 80_000) return 'Every day'
  return `Every ${Math.max(1, Math.round(period / 60))} minutes`
}
export function unitWord(period: number): string {
  if (period >= 2_000_000) return 'month'
  if (period >= 600_000) return 'week'
  if (period >= 80_000) return 'day'
  return 'round'
}
// When the last payout happens (an estimate until the circle is full).
export function endSeconds(c: { full: boolean; done: boolean; size: number; round: number; deadline: number; period: number }, nowSec: number): number {
  if (c.full && !c.done) return c.deadline + (c.size - c.round - 1) * c.period
  return nowSec + c.size * c.period
}
export function dateText(sec: number, nowSec: number): string {
  const d = new Date(sec * 1000)
  const day = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  return sec - nowSec < 3 * 86400 ? `${day}, ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : day
}
export function scheduleText(c: { full: boolean; done: boolean; size: number; round: number; deadline: number; period: number }): string {
  if (c.done) return `${everyText(c.period)} · finished`
  const now = Date.now() / 1000
  return `${everyText(c.period)} · ends ${dateText(endSeconds(c, now), now)}`
}
