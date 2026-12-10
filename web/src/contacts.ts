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

export function displayName(addr: string, contacts: Record<string, Contact>, me: string): string {
  if (addr === me) return 'You'
  return contacts[addr]?.name || 'Friend ' + addr.slice(-3).toUpperCase()
}
