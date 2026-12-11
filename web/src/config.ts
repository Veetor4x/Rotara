export const RPC_URL = import.meta.env.VITE_GNO_RPC_URL as string
export const CHAIN_ID = import.meta.env.VITE_GNO_CHAIN_ID as string
export const REALM_PATH = import.meta.env.VITE_REALM_PATH as string
export const UGNOT = 1_000_000
// Welcome money for every new tester: enough for the guided demo (about 0.6) AND their own circle (about 0.7), plus a buffer.
export const TOP_UP = 1.5 * UGNOT
export const WELCOME_TEXT = '$1.5'
export const BROWSER_CAP = 8 // free welcomes per browser, kept even after "Reset demo"
