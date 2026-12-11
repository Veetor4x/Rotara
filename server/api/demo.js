// POST /api/demo {action, ...}: the demo helpers (Good saver, Risky) act for a visitor's demo circle.
// The helpers' keys live only in Vercel environment variables. They only ever touch circles called "Demo #…"
// that Good saver made, and at most 10 demo circles per IP per day.
import { UG, REALM, again, isNetworkError, balanceOf, callRealm, countPrefix, data, fundHelper, ipKey, isAddr, lowCheck, mark, reply, today, wallet } from './_lib.js'

const SHARE = 0.1 * UG
const TAG = /^Demo #\d{3}$/

async function demoCircle(id, goodAddr) {
  const c = await data(Number(id))
  if (!c || !TAG.test(c.name) || c.members[0]?.addr !== goodAddr) throw Object.assign(new Error('not a demo circle'), { code: 403 })
  return c
}

export default async function handler(req, res) {
  try {
    if (req.method !== 'POST') return reply(res, 405, { error: 'post' })
    const { action, id, visitor } = req.body || {}
    const demo = await wallet('DEMO_MNEMONIC'), good = await wallet('GOOD_MNEMONIC'), risky = await wallet('RISKY_MNEMONIC')
    const goodAddr = await good.getAddress(), riskyAddr = await risky.getAddress()
    if (!isAddr(visitor)) return reply(res, 400, { error: 'bad address' })

    if (action === 'create') {
      const ip = `demo/${ipKey(req)}/${today()}/`
      if ((await countPrefix(ip)) >= 10) return reply(res, 429, { status: 'ip' })
      if (lowCheck(await balanceOf(await demo.getAddress()), 8 * UG)) return reply(res, 503, { status: 'low' })
      await mark(ip + Date.now())
      const name = 'Demo #' + (100 + Math.floor(Math.random() * 900))
      await fundHelper(demo, goodAddr, 1.1, 1.1)
      await again(() => callRealm(good, 'CreateCircle', [name, String(SHARE), '3', String(SHARE), '120', '120', 'false'], SHARE))
      const made = (await data()).filter((c) => c.name === name && c.members[0]?.addr === goodAddr).pop()
      if (!made) return reply(res, 500, { error: 'not found' })
      return reply(res, 200, { id: made.id, name })
    }
    const c = await demoCircle(id, goodAddr)
    if (action === 'risky') { // Risky asks to join and Good saver votes yes
      await fundHelper(demo, riskyAddr, 0.4, 0.6)
      await again(() => callRealm(risky, 'AskToJoin', [String(c.id)], SHARE))
      await again(() => callRealm(good, 'Vote', [String(c.id), riskyAddr, 'true']))
      return reply(res, 200, { ok: true })
    }
    if (action === 'vote') { // a helper says yes to the visitor's request
      const who = req.body.who === 'risky' ? risky : req.body.who === 'good' ? good : null
      if (!who || !c.requests.some((r) => r.addr === visitor && r.status === 'pending')) return reply(res, 400, { error: 'nothing to vote on' })
      await again(() => callRealm(who, 'Vote', [String(c.id), visitor, 'true']))
      return reply(res, 200, { ok: true })
    }
    if (action === 'play') { // Good saver pays, Risky offers to take less and then does not pay
      if (!c.full || !c.members.some((m) => m.addr === visitor)) return reply(res, 400, { error: 'not started' })
      await again(() => callRealm(good, 'Pay', [String(c.id)], SHARE))
      await again(() => callRealm(risky, 'Offer', [String(c.id), String(0.05 * UG)]))
      return reply(res, 200, { ok: true })
    }
    return reply(res, 400, { error: 'unknown action' })
  } catch (e) {
    console.log('demo error', String(e?.message).slice(0, 200))
    if (isNetworkError(e)) return reply(res, 503, { status: 'slow', error: 'timeout' })
    return reply(res, e?.code === 403 ? 403 : e?.low ? 503 : 500, { error: String(e?.message).slice(0, 80), status: e?.low ? 'low' : undefined })
  }
}
