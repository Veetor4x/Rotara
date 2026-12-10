# Rotara web app

React + TypeScript + Vite. Reads the circle realm over RPC; signs with Adena, or a throwaway test account kept in this browser.

```sh
cp .env.example .env.local   # VITE_GNO_RPC_URL, VITE_GNO_CHAIN_ID, VITE_REALM_PATH
npm install
npm run dev
```

Contact names and photos are stored only in the browser (localStorage), never on-chain.
