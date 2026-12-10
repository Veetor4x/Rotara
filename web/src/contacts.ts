// Names and photos live ONLY on this phone (localStorage). The chain never sees them.
export type Contact = { name?: string; photo?: string; asked?: boolean }
const KEY = 'rotara.contacts'

export function loadContacts(): Record<string, Contact> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}')
  } catch {
    return {}
  }
}

export function saveContact(addr: string, c: Contact): Record<string, Contact> {
  const all = loadContacts()
  all[addr] = { ...all[addr], ...c }
  localStorage.setItem(KEY, JSON.stringify(all))
  return all
}

// Shrink a picked photo to ~128px so it stays small.
export function resizePhoto(file: File, size = 128): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      const s = Math.min(img.width, img.height)
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = size
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size)
      URL.revokeObjectURL(url)
      resolve(canvas.toDataURL('image/jpeg', 0.8))
    }
    img.onerror = () => reject(new Error('photo'))
    img.src = url
  })
}

// Strangers are "Member N" (their seat number in the first circle we saw them in). Raw addresses are never shown.
const seats = new Map<string, number>()
export function registerMembers(addrs: string[]) {
  addrs.forEach((a, i) => { if (!seats.has(a)) seats.set(a, i + 1) })
}
// Public demo accounts (testnet only) get their names for everybody.
export const KNOWN: Record<string, string> = {
  g17w42wzy6mcsy94wtrurk362ylmh27q2wpd5kp3: 'Good saver',
  g10v98pyhnx4m9x4d5zna9fthftsgxumhvqrcgux: 'Risky',
}
export function displayName(addr: string, contacts: Record<string, Contact>, me: string): string {
  if (addr === me) return 'You'
  return contacts[addr]?.name || KNOWN[addr] || 'Member ' + (seats.get(addr) ?? '?')
}
