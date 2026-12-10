import { GnoWallet } from '@gnolang/gno-js-client'
import { TransactionEndpoint } from '@gnolang/tm2-js-client'
import { Bip39, Random } from '@cosmjs/crypto'
import { CHAIN_ID, DEMO_MNEMONIC, REALM_PATH, TOP_UP } from './config'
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

// The shared demo account sends a little play money to a new test account.
export async function topUpFromDemo(to: string): Promise<void> {
  if (!DEMO_MNEMONIC) throw new DemoLowError()
  const demo = await GnoWallet.fromMnemonic(DEMO_MNEMONIC)
  const p = await providerP
  demo.connect(p)
  const left = await p.getBalance(await demo.getAddress(), 'ugnot')
  if (left < TOP_UP + 1_000_000) throw new DemoLowError()
  await demo.transferFunds(to, new Map([['ugnot', TOP_UP]]), TransactionEndpoint.BROADCAST_TX_COMMIT, {
    gas_wanted: 10_000_000n,
    gas_fee: `${FEE}ugnot`,
  })
}
