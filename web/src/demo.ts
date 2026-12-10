import { GOOD_MNEMONIC, RISKY_MNEMONIC, UGNOT } from './config'
import { getBalance, listCircles } from './chain'
import { DemoLowError, fundHelper, walletFrom, type Wallet } from './wallet'

// Every "Open the demo circle" makes a brand-new circle with two testnet helpers:
//   Good saver makes it, Risky joins by vote, then the VISITOR asks to join and watches the helpers vote yes.
//   After that Good saver pays; Risky offers to take less and then does NOT pay.
// After the 2-minute round the visitor taps "Settle round" and sees Risky's deposit cover the missing share.
const SHARE = 0.1 * UGNOT
export const DEMO_STEPS = ['Good saver is making a circle', 'Risky is asking to join', 'Asking to join']

// Helpers are shared by every visitor, so two visitors at once can collide: try again, and treat "already done" as done.
async function again(f: () => Promise<void>) {
  let last: unknown
  for (let i = 0; i < 4; i++) {
    try { return await f() } catch (e) {
      last = e
      if (/already (joined|paid|voted|asked)|no open request/i.test(String((e as Error)?.message))) return
      await new Promise((r) => setTimeout(r, 2000 + Math.random() * 3000))
    }
  }
  throw last
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function startDemo(visitor: Wallet, step: (n: number) => void): Promise<number> {
  if ((await getBalance(visitor.address)) < 0.4 * UGNOT) throw new DemoLowError()
  const good = await walletFrom(GOOD_MNEMONIC), risky = await walletFrom(RISKY_MNEMONIC)
  step(0)
  const name = 'Demo #' + (100 + Math.floor(Math.random() * 900))
  await fundHelper(good.address, 1.1, 1.1)
  await again(() => good.call('CreateCircle', [name, String(SHARE), '3', String(SHARE), '120', '120', 'false'], SHARE))
  const id = (await listCircles()).filter((c) => c.name === name && c.members[0]?.addr === good.address).pop()?.id
  if (id === undefined) throw new Error('demo circle not found')
  step(1)
  await fundHelper(risky.address)
  await again(() => risky.call('AskToJoin', [String(id)], SHARE))
  await again(() => good.call('Vote', [String(id), risky.address, 'true']))
  step(2)
  await visitor.call('AskToJoin', [String(id)], SHARE)
  // The visitor now watches the vote. The helpers answer a few seconds apart, in the background.
  void (async () => {
    try {
      await wait(4000); await again(() => good.call('Vote', [String(id), visitor.address, 'true']))
      await wait(4000); await again(() => risky.call('Vote', [String(id), visitor.address, 'true']))
      await again(() => good.call('Pay', [String(id)], SHARE))
      await again(() => risky.call('Offer', [String(id), String(0.05 * UGNOT)]))
    } catch (e) { console.error('demo helpers', e) }
  })()
  return id
}
