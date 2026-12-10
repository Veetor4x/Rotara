import { GOOD_MNEMONIC, RISKY_MNEMONIC, UGNOT } from './config'
import { getBalance, listCircles } from './chain'
import { DemoLowError, fundHelper, walletFrom, type Wallet } from './wallet'

// Every "Open the demo circle" makes a brand-new circle: the visitor plus two testnet helpers.
//   Good saver joins and pays, Risky joins and offers to take less, then does NOT pay.
// After the 2-minute round the visitor taps "Settle round" and sees Risky's deposit cover the missing share.
const SHARE = 0.1 * UGNOT
export const DEMO_STEPS = ['Making your circle', 'Good saver is joining', 'Risky is joining', 'Good saver is paying', 'Risky is making an offer']

// Helpers are shared by every visitor, so two visitors at once can collide: try again, and treat "already done" as done.
async function again(f: () => Promise<void>) {
  let last: unknown
  for (let i = 0; i < 4; i++) {
    try { return await f() } catch (e) {
      last = e
      if (/already (joined|paid)/i.test(String((e as Error)?.message))) return
      await new Promise((r) => setTimeout(r, 2000 + Math.random() * 3000))
    }
  }
  throw last
}

export async function startDemo(visitor: Wallet, step: (n: number) => void): Promise<number> {
  if ((await getBalance(visitor.address)) < 0.8 * UGNOT) throw new DemoLowError()
  const good = await walletFrom(GOOD_MNEMONIC), risky = await walletFrom(RISKY_MNEMONIC)
  step(0)
  await visitor.call('CreateCircle', ['Demo circle', String(SHARE), '3', String(SHARE), '120', 'false'], SHARE)
  const id = (await listCircles()).filter((c) => c.members[0]?.addr === visitor.address).pop()?.id
  if (id === undefined) throw new Error('demo circle not found')
  step(1); await fundHelper(good.address); await again(() => good.call('Join', [String(id)], SHARE))
  step(2); await fundHelper(risky.address); await again(() => risky.call('Join', [String(id)], SHARE))
  step(3); await again(() => good.call('Pay', [String(id)], SHARE))
  step(4); await again(() => risky.call('Offer', [String(id), String(0.05 * UGNOT)]))
  return id
}
