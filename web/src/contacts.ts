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
  g1fwqjxzclurzx9pn8cu5jdre9y2lxwkcvpafsee: 'Good saver',
  g1unqvfa24l60fd5ny7jyregzaq7w5mt4y0k8pyx: 'Risky',
  g10243vau63cy78hlvdrx4l3v6zephvy79mx8zau: 'New saver',
}
export function displayName(addr: string, contacts: Record<string, Contact>, me: string): string {
  if (addr === me) return 'You'
  return contacts[addr]?.name || KNOWN[addr] || 'Member ' + (seats.get(addr) ?? '?')
}
