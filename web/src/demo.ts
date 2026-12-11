import { UGNOT } from './config'
import { getBalanceStrict } from './chain'
import { DemoLowError, type Wallet } from './wallet'

// Every "Open the demo circle" makes a brand-new circle with two testnet helpers. The helpers' keys live ONLY on the server
// (/api/demo); this app just asks the server to act for them.
//   Good saver makes the circle and Risky joins by vote, then the VISITOR asks to join and watches the helpers vote yes.
//   After that Good saver pays; Risky offers to take less and then does NOT pay.
// After the 2-minute round the visitor taps "Settle round" and sees Risky's deposit cover the missing share.
const SHARE = 0.1 * UGNOT
export const DEMO_STEPS = ['Good saver is making a circle', 'Risky is asking to join', 'Asking to join']
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function server(body: Record<string, unknown>): Promise<{ id?: number; status?: string }> {
  let last = 'failed'
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch('/api/demo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      const j = (await r.json().catch(() => ({}))) as { id?: number; status?: string; error?: string }
      if (r.ok) return j
      if (j.status === 'low') throw new DemoLowError()
      if (r.status === 429) throw new DemoLowError()
      last = j.error ?? String(r.status)
    } catch (e) {
      if (e instanceof DemoLowError) throw e
      last = String((e as Error)?.message)
    }
    await wait(2000 + Math.random() * 2000)
  }
  throw new Error(last)
}

export async function startDemo(visitor: Wallet, step: (n: number) => void): Promise<number> {
  if ((await getBalanceStrict(visitor.address)) < 0.4 * UGNOT) throw new DemoLowError()
  const who = { visitor: visitor.address }
  step(0)
  const { id } = await server({ action: 'create', ...who })
  if (id === undefined) throw new Error('demo circle not found')
  step(1)
  await server({ action: 'risky', id, ...who })
  step(2)
  await visitor.call('AskToJoin', [String(id)], SHARE)
  // The visitor now watches the vote. The helpers answer a few seconds apart, in the background.
  void (async () => {
    try {
      await wait(4000); await server({ action: 'vote', who: 'good', id, ...who })
      await wait(4000); await server({ action: 'vote', who: 'risky', id, ...who })
      await server({ action: 'play', id, ...who })
    } catch (e) { console.error('demo helpers', e) }
  })()
  return id
}
