// POST /api/welcome {address}: sends the welcome test money from the demo account.
// Limits: once per address, at most 3 per IP per day, nothing when the demo account is low.
// A send that cannot be confirmed (slow or stalled test network) never counts against the visitor's limits.
import { WELCOME, UG, balanceOf, countPrefix, has, ipKey, isAddr, lowCheck, mark, names, reply, send, sleep, today, unmark, wallet, withTimeout } from './_lib.js'

export default async function handler(req, res) {
  try {
    if (req.method !== 'POST') return reply(res, 405, { status: 'error' })
    const addr = req.body?.address
    if (!isAddr(addr)) return reply(res, 400, { status: 'error' })
    const demo = await wallet('DEMO_MNEMONIC')
    if (lowCheck(await balanceOf(await demo.getAddress()), WELCOME + UG)) return reply(res, 503, { status: 'low' })
    const have = await balanceOf(addr)
    if (have >= 0.6 * UG) return reply(res, 200, { status: 'enough' })
    if (await has(`addr/${addr}`)) return reply(res, 200, { status: 'used' })
    const ip = `ip/${ipKey(req)}/${today()}/`
    if ((await countPrefix(ip)) >= 3) return reply(res, 429, { status: 'ip' })
    // A short "in progress" note stops two quick requests from both sending. It is not a limit: it expires by itself.
    const pend = `pend/${addr}/`
    const now = Date.now()
    if ((await names(pend)).some((n) => now - Number(n.slice(pend.length)) < 90_000)) return reply(res, 503, { status: 'slow' })
    const mine = pend + now
    await mark(mine)
    const start = Date.now()
    let ok = false
    for (let i = 0; i < 3 && !ok && Date.now() - start < 35_000; i++) {
      try { await withTimeout(send(demo, addr, WELCOME), 25_000); ok = true } catch {
        await sleep(1500)
        try { if ((await balanceOf(addr)) >= have + WELCOME) ok = true } catch { /* not confirmed */ }
      }
    }
    if (ok) { await mark(`addr/${addr}`); await mark(ip + addr) } // counted only once the money is confirmed
    await unmark(mine)
    if (!ok) return reply(res, 503, { status: 'slow' })
    return reply(res, 200, { status: 'sent', amount: WELCOME })
  } catch (e) {
    console.log('welcome error', String(e?.message).slice(0, 200))
    return reply(res, 503, { status: 'slow' }) // never count a failure against the visitor
  }
}
