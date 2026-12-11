import { GnoWallet } from '@gnolang/gno-js-client'
import { TransactionEndpoint } from '@gnolang/tm2-js-client'
import { Bip39, Random } from '@cosmjs/crypto'
import { BROWSER_CAP, CHAIN_ID, DEMO_MNEMONIC, LOW_WARN, REALM_PATH, TOP_UP, UGNOT } from './config'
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

// Tells the owner the demo account is low: browser console, plus a tiny beacon the host keeps in its logs.
export function logLow(where: string, leftUgnot: number) {
  console.error('[rotara] demo funds low:', where, (leftUgnot / UGNOT).toFixed(2))
  const k = 'rtr.lowlog', now = Date.now()
  if (now - Number(sessionStorage.getItem(k) || 0) < 60_000) return
  sessionStorage.setItem(k, String(now))
  try { navigator.sendBeacon(`/api/lowfunds?where=${encodeURIComponent(where)}&bal=${(leftUgnot / UGNOT).toFixed(2)}`) } catch { /* logging must never break the app */ }
}

export async function topUpFromDemo(to: string): Promise<void> {
  if (welcomeDone(to) || topUpCount(to) >= 2) throw new UsedError() // once per address, 1 retry at most
  if (Number(localStorage.getItem(CAP_KEY) || 0) >= BROWSER_CAP) throw new CapError()
  if (!DEMO_MNEMONIC) throw new DemoLowError()
  const demo = await GnoWallet.fromMnemonic(DEMO_MNEMONIC)
  const p = await providerP
  demo.connect(p)
  const left = await p.getBalance(await demo.getAddress(), 'ugnot')
  if (left < LOW_WARN) logLow(left < TOP_UP + 1_000_000 ? 'out' : 'warning', left)
  if (left < TOP_UP + 1_000_000) throw new DemoLowError() // not the tester's fault: no attempt is counted
  localStorage.setItem(topKey(to), String(topUpCount(to) + 1)) // count the attempt first: a slow reply must not allow a double send
  const done = () => { localStorage.setItem(doneKey(to), '1'); localStorage.setItem(CAP_KEY, String(Number(localStorage.getItem(CAP_KEY) || 0) + 1)) }
  // Several visitors can arrive at once and share one sender, so retry a few times.
  // Before each retry, check whether the money already arrived (a slow reply must never cause a double send).
  const before = await p.getBalance(to, 'ugnot').catch(() => 0)
  let last: unknown
  for (let i = 0; i < 3; i++) {
    try {
      await demo.transferFunds(to, new Map([['ugnot', TOP_UP]]), TransactionEndpoint.BROADCAST_TX_COMMIT, {
        gas_wanted: 10_000_000n,
        gas_fee: `${FEE}ugnot`,
      })
      done()
      return
    } catch (e) {
      last = e
      await new Promise((r) => setTimeout(r, 2500 + Math.random() * 2500))
      if ((await p.getBalance(to, 'ugnot').catch(() => 0)) >= before + TOP_UP) { done(); return }
    }
  }
  throw last
}

// The shared demo account tops a helper up by `amount` test dollars only when it has under `min` (one demo needs less than that).
export async function fundHelper(to: string, min = 0.4, amount = 0.6): Promise<void> {
  const demo = await GnoWallet.fromMnemonic(DEMO_MNEMONIC)
  const p = await providerP
  demo.connect(p)
  if ((await p.getBalance(to, 'ugnot').catch(() => 0)) >= min * UGNOT) return
  const left = await p.getBalance(await demo.getAddress(), 'ugnot')
  if (left < 3 * UGNOT) { logLow('helper', left); throw new DemoLowError() }
  for (let i = 0; i < 3; i++) {
    try {
      await demo.transferFunds(to, new Map([['ugnot', Math.round(amount * UGNOT)]]), TransactionEndpoint.BROADCAST_TX_COMMIT, { gas_wanted: 10_000_000n, gas_fee: `${FEE}ugnot` })
      return
    } catch {
      await new Promise((r) => setTimeout(r, 2500 + Math.random() * 2500))
      if ((await p.getBalance(to, 'ugnot').catch(() => 0)) >= min * UGNOT) return
    }
  }
}

// Clears everything this device remembers (test account, names, photos, welcome cards) and starts from zero.
export function resetDemo() {
  if (!confirm('Reset the demo? This clears this device\'s test account, names, photos and welcome cards, and starts fresh.')) return
  Object.keys(localStorage).filter((k) => k.startsWith('rotara.')).forEach((k) => localStorage.removeItem(k))
  sessionStorage.clear()
  location.hash = ''
  location.reload()
}
