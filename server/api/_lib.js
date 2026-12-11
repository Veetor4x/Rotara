// Shared helpers for the server functions. Keys come from Vercel environment variables (secrets) and never reach the browser.
import crypto from 'node:crypto'
import { GnoWallet, GnoJSONRPCProvider } from '@gnolang/gno-js-client'
import { TransactionEndpoint } from '@gnolang/tm2-js-client'
import { del, list, put } from '@vercel/blob'

export const RPC = 'https://rpc.latest.testnets.gno.land:443'
export const REALM = process.env.REALM_PATH || 'gno.land/r/g16szvgnthna8ek6jq0gk3ymyqfrquhsk84ug4ln/rotara4'
export const UG = 1_000_000
export const FEE = 50_000
export const WELCOME = 1_500_000
export const LOW_WARN = 30 * UG
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

let providerP
export const provider = () => (providerP ||= GnoJSONRPCProvider.create(RPC))
export async function wallet(envName) {
  const m = process.env[envName]
  if (!m) throw new Error('missing ' + envName)
  const w = await GnoWallet.fromMnemonic(m)
  w.connect(await provider())
  return w
}
export async function balanceOf(addr) {
  try { return await (await provider()).getBalance(addr, 'ugnot') } catch { return 0 } // an address the chain has not seen has no coins
}
export async function send(from, to, ugnot) {
  await from.transferFunds(to, new Map([['ugnot', ugnot]]), TransactionEndpoint.BROADCAST_TX_COMMIT, { gas_wanted: 10_000_000n, gas_fee: `${FEE}ugnot` })
}
export async function callRealm(w, func, args, sendUgnot) {
  await w.callMethod(REALM, func, args, TransactionEndpoint.BROADCAST_TX_COMMIT, sendUgnot ? new Map([['ugnot', sendUgnot]]) : undefined, undefined, { gas_wanted: 20_000_000n, gas_fee: `${FEE}ugnot` })
}
// Retry (shared accounts can collide when several visitors arrive at once); `okIf` errors count as done.
export async function again(f, okIf = /already|no open request/i) {
  let last
  for (let i = 0; i < 4; i++) {
    try { return await f() } catch (e) {
      last = e
      if (okIf.test(String(e?.message))) return
      await sleep(1500 + Math.random() * 2500)
    }
  }
  throw last
}
export const data = async (id) => JSON.parse(await (await provider()).getRenderOutput(REALM, id === undefined ? 'data' : `data/${id}`))

export function lowCheck(left, need) {
  if (left < LOW_WARN) console.log('DEMO_FUNDS_LOW ' + JSON.stringify({ where: left < need ? 'out' : 'warning', bal: (left / UG).toFixed(2), at: new Date().toISOString() }))
  return left < need
}
// Tops a helper up only when it is under `min` test dollars.
export async function fundHelper(demo, to, min, amount) {
  if ((await balanceOf(to)) >= min * UG) return
  const left = await balanceOf(await demo.getAddress())
  if (lowCheck(left, 3 * UG)) throw Object.assign(new Error('demo low'), { low: true })
  await again(async () => {
    await send(demo, to, Math.round(amount * UG))
  }, /^$/)
}

// ---- limits (kept in a private Vercel Blob store; an in-memory set is used only by local tests) ----
const mem = new Set()
const local = !!process.env.LOCAL_TEST_NO_STORE
export async function countPrefix(prefix) {
  if (local) return [...mem].filter((k) => k.startsWith(prefix)).length
  return (await list({ prefix, limit: 100 })).blobs.length
}
export const has = async (path) => (await countPrefix(path)) > 0
export async function mark(path) {
  if (local) { mem.add(path); return }
  await put(path, '1', { access: 'private', addRandomSuffix: false, allowOverwrite: true })
}
export async function unmark(path) {
  if (local) { mem.delete(path); return }
  const { blobs } = await list({ prefix: path, limit: 10 })
  if (blobs.length) await del(blobs.map((b) => b.url))
}
export function ipKey(req) {
  const ip = String(req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || req.socket?.remoteAddress || 'none').split(',')[0].trim()
  const salt = crypto.createHash('sha256').update(process.env.DEMO_MNEMONIC || 'x').digest('hex').slice(0, 16)
  return crypto.createHash('sha256').update(ip + salt).digest('hex').slice(0, 24)
}
export const today = () => new Date().toISOString().slice(0, 10)
export const isAddr = (a) => /^g1[a-z0-9]{38}$/.test(String(a || ''))
export const reply = (res, code, body) => res.status(code).json(body)
