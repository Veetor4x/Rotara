export const RPC_URL = import.meta.env.VITE_GNO_RPC_URL as string
export const CHAIN_ID = import.meta.env.VITE_GNO_CHAIN_ID as string
export const REALM_PATH = import.meta.env.VITE_REALM_PATH as string
export const UGNOT = 1_000_000
// Testnet-only demo account that tops up visitors' throwaway accounts. Its key ships in the app on purpose.
export const DEMO_MNEMONIC = (import.meta.env.VITE_DEMO_MNEMONIC as string | undefined) ?? ''
export const TOP_UP = 2 * UGNOT

// A ready-made circle on the live realm that anyone can open to see bids, deposits and records.
export const DEMO_CIRCLE = import.meta.env.VITE_DEMO_CIRCLE ? Number(import.meta.env.VITE_DEMO_CIRCLE) : -1
