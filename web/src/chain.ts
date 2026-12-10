import { GnoJSONRPCProvider } from '@gnolang/gno-js-client'
import { REALM_PATH, RPC_URL, UGNOT } from './config'

export type Member = { addr: string; paid: boolean }
export type Circle = {
  id: number
  name: string
  amount: number // ugnot
  size: number
  round: number
  done: boolean
  full: boolean
  paidCount: number
  turn: string
  members: Member[]
}

// The public node sometimes stalls a request: time out and retry instead of hanging.
const withTimeout = <T,>(p: Promise<T>, ms: number) =>
  new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms)
    p.then((v) => { clearTimeout(t); resolve(v) }, (e) => { clearTimeout(t); reject(e) })
  })
async function makeProvider(): Promise<GnoJSONRPCProvider> {
  for (;;) {
    try {
      return await withTimeout(GnoJSONRPCProvider.create(RPC_URL), 6000)
    } catch {
      await new Promise((r) => setTimeout(r, 500))
    }
  }
}
export const providerP = makeProvider()

export async function listCircles(): Promise<Circle[]> {
  const out = await (await providerP).getRenderOutput(REALM_PATH, 'data')
  return JSON.parse(out) as Circle[]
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

export function gnot(ugnot: number): string {
  const v = ugnot / UGNOT
  return `${Number.isInteger(v) ? v : v.toFixed(2).replace(/\.?0+$/, '')} GNOT`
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
  ['insufficient', 'Not enough money in your wallet.'],
  ['rejected', 'You cancelled that.'],
]

export function friendlyError(e: unknown): string {
  const msg = (e instanceof Error ? e.message : String(e)).toLowerCase()
  for (const [needle, text] of FRIENDLY) if (msg.includes(needle)) return text
  return 'Something went wrong. Please try again.'
}
