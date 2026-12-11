import { GnoWallet } from '@gnolang/gno-js-client'
import { TransactionEndpoint } from '@gnolang/tm2-js-client'
import { Bip39, Random } from '@cosmjs/crypto'
import { BROWSER_CAP, CHAIN_ID, REALM_PATH } from './config'
import { providerP } from './chain'

export type Wallet = {
  kind: 'adena' | 'demo'
  address: string
  // Call a function on the circle app, optionally sending money (ugnot).
  call(func: string, args: string[], sendUgnot?: number): Promise<void>
}

const DEMO_KEY = 'rotara.demoMnemonic'
const FEE = 50_000 // ugnot, paid to the network

type AdenaApi = {
  AddEstablish(name: string): Promise<unknown>
  GetAccount(): Promise<{ data: { address: string } }>
  DoContract(req: unknown): Promise<{ status?: string; code?: number; message?: string }>
}
const adena = (): AdenaApi | undefined => (window as unknown as { adena?: AdenaApi }).adena

export const hasAdena = () => !!adena()

export async function connectAdena(): Promise<Wallet> {
  const a = adena()
  if (!a) throw new Error('Adena is not installed')
  await a.AddEstablish('Rotara')
  const address = (await a.GetAccount()).data.address
  return {
    kind: 'adena',
    address,
    async call(func, args, sendUgnot) {
      const res = await a.DoContract({
        messages: [
          {
            type: '/vm.m_call',
            value: {
              caller: address,
              send: sendUgnot ? `${sendUgnot}ugnot` : '',
              pkg_path: REALM_PATH,
              func,
              args,
            },
          },
        ],
        gasFee: FEE,
        gasWanted: 20_000_000,
      })
      if (res.status === 'failure' || (res.code && res.code !== 0))
        throw new Error(res.message ?? 'rejected')
    },
  }
}

// Throwaway test account kept on this phone only. Testnet money only.
export async function connectDemo(): Promise<Wallet> {
  let mnemonic = localStorage.getItem(DEMO_KEY)
  if (!mnemonic) {
    mnemonic = Bip39.encode(Random.getBytes(16)).toString()
    localStorage.setItem(DEMO_KEY, mnemonic)
  }
  return walletFrom(mnemonic)
}

export async function walletFrom(mnemonic: string): Promise<Wallet> {
  const wallet = await GnoWallet.fromMnemonic(mnemonic)
  wallet.connect(await providerP)
  const address = await wallet.getAddress()
  return {
    kind: 'demo',
    address,
    async call(func, args, sendUgnot) {
      const funds = sendUgnot ? new Map([['ugnot', sendUgnot]]) : undefined
      await wallet.callMethod(
        REALM_PATH,
        func,
        args,
        TransactionEndpoint.BROADCAST_TX_COMMIT,
        funds,
        undefined,
        { gas_wanted: 20_000_000n, gas_fee: `${FEE}ugnot` },
      )
    },
  }
}
void CHAIN_ID

export class DemoLowError extends Error {
  constructor() {
    super('demo-low')
  }
}

// Welcome money. Limits so the shared demo account can never be drained:
//  - once per address (and at most 1 retry if nothing arrived),
//  - at most BROWSER_CAP welcomes per browser (this counter survives "Reset demo"),
//  - nothing is sent when the demo account is low: the app shows a friendly message and logs it.
const topKey = (a: string) => `rotara.topups.${a}`
const doneKey = (a: string) => `rotara.welcome.${a}`
const CAP_KEY = 'rtr.welcomes'
export const topUpCount = (a: string) => Number(localStorage.getItem(topKey(a)) || 0)
export const welcomeDone = (a: string) => localStorage.getItem(doneKey(a)) === '1'
export class UsedError extends Error { constructor() { super('welcome-used') } }
export class CapError extends Error { constructor() { super('welcome-cap') } }

export class SlowError extends Error { constructor() { super('welcome-slow') } }
export class IpError extends Error { constructor() { super('welcome-ip') } }

// The welcome money comes from the server (/api/welcome). The demo account's key lives only on the server, never in this app.
// The server enforces once per address, 3 per network address per day, and refuses when the demo account is low (and logs it).
export async function topUpFromDemo(to: string): Promise<void> {
  if (welcomeDone(to) || topUpCount(to) >= 2) throw new UsedError() // once per address, 1 retry at most
  if (Number(localStorage.getItem(CAP_KEY) || 0) >= BROWSER_CAP) throw new CapError()
  localStorage.setItem(topKey(to), String(topUpCount(to) + 1)) // count the attempt first
  const done = () => { localStorage.setItem(doneKey(to), '1'); localStorage.setItem(CAP_KEY, String(Number(localStorage.getItem(CAP_KEY) || 0) + 1)) }
  const undo = () => localStorage.setItem(topKey(to), String(Math.max(0, topUpCount(to) - 1))) // not the tester's fault: does not count
  let j: { status?: string } = {}
  try {
    const r = await fetch('/api/welcome', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ address: to }), signal: AbortSignal.timeout(75000) })
    j = (await r.json().catch(() => ({}))) as { status?: string }
  } catch { undo(); throw new SlowError() }
  if (j.status === 'slow') { undo(); throw new SlowError() }
  if (j.status === 'sent') return done()
  if (j.status === 'enough') return // already has enough to try: nothing to send
  localStorage.setItem(topKey(to), String(Math.max(0, topUpCount(to) - (j.status === 'low' || j.status === 'ip' ? 1 : 0)))) // not the tester's fault
  if (j.status === 'low') throw new DemoLowError()
  if (j.status === 'used') { done(); throw new UsedError() }
  if (j.status === 'ip') throw new IpError()
  throw new Error('welcome failed')
}

// Clears everything this device remembers (test account, names, photos, welcome cards) and starts from zero.
export function resetDemo() {
  if (!confirm('Reset the demo? This clears this device\'s test account, names, photos and welcome cards, and starts fresh.')) return
  Object.keys(localStorage).filter((k) => k.startsWith('rotara.')).forEach((k) => localStorage.removeItem(k))
  sessionStorage.clear()
  location.hash = ''
  location.reload()
}
