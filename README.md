# Rotara
Rotara: a savings circle on Gno.land. Everyone pays a fixed share each round, one member gets the whole pot each turn, and the rules are public code nobody can change.

## Live on Gno testnet (Onyx, `onyx-1`)

- Realm: `gno.land/r/g16szvgnthna8ek6jq0gk3ymyqfrquhsk84ug4ln/rotara` ([view](https://onyx.testnets.gno.land/r/g16szvgnthna8ek6jq0gk3ymyqfrquhsk84ug4ln/rotara))
- Package: `gno.land/p/g16szvgnthna8ek6jq0gk3ymyqfrquhsk84ug4ln/circle`
- Web app (live): https://rotara4u.vercel.app — source in `web/` (React + TypeScript + Vite)

## Demo account for judges (testnet only)

"Try with a test account" makes a throwaway account in your browser and tops it up with 10 play-GNOT from a shared **testnet-only demo account**. That demo account's recovery phrase is **shipped inside the web app on purpose** (`web/.env.production`). It only ever holds free testnet tokens, so anyone can use it and nothing of value can be lost. If it runs low, the app says so and points to https://faucet.gno.land. Never use this key, or any key from this repo, anywhere real.
