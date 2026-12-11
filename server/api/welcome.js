// POST /api/welcome {address}: sends the welcome test money from the demo account.
// Limits: once per address, at most 3 per IP per day, nothing when the demo account is low.
import { WELCOME, UG, balanceOf, countPrefix, has, ipKey, isAddr, lowCheck, mark, reply, send, sleep, today, unmark, wallet } from './_lib.js'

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
    await mark(`addr/${addr}`); await mark(ip + addr) // mark first, so two quick requests cannot both send
    let ok = false
    for (let i = 0; i < 3 && !ok; i++) {
      try { await send(demo, addr, WELCOME); ok = true } catch {
        await sleep(2500 + Math.random() * 2500)
        if ((await balanceOf(addr)) >= have + WELCOME) ok = true
      }
    }
    if (!ok) { await unmark(`addr/${addr}`); await unmark(ip + addr); return reply(res, 502, { status: 'error' }) }
    return reply(res, 200, { status: 'sent', amount: WELCOME })
  } catch (e) {
    console.log('welcome error', String(e?.message).slice(0, 200))
    return reply(res, 500, { status: 'error' })
  }
}
