# Rotara

**A savings circle on Gno.land.** Everyone pays a fixed share each round. One member takes the whole pot each round, until everyone has had a turn. The rules and the payout order are public code, so nobody has to trust an organizer.

Built for the Gnome Tavern hackathon (Gno.land, DoraHacks).

## Try it

| | |
|---|---|
| Web app | https://rotara4u.vercel.app |
| Realm on testnet | [`gno.land/r/g16szvgnthna8ek6jq0gk3ymyqfrquhsk84ug4ln/rotara`](https://onyx.testnets.gno.land/r/g16szvgnthna8ek6jq0gk3ymyqfrquhsk84ug4ln/rotara) |
| Package (rules) | `gno.land/p/g16szvgnthna8ek6jq0gk3ymyqfrquhsk84ug4ln/circle` |
| Network | Gno testnet Onyx, chain `onyx-1` (`https://rpc.latest.testnets.gno.land:443`) |

Open the web app and tap **Try with a test account**. You get a throwaway account with 10 play-GNOT. Start a circle, send the invite link (or QR code) to two other browsers, and each person taps **Pay my share**. When the third share arrives, the pot goes to whoever's turn it is, automatically.

Circle `0` on the realm is my test run: three people, 1 GNOT each, round 1 already paid out.

## How it works

- Anyone can **create a circle**: a name, a share amount, and 2 to 20 people. The creator joins automatically.
- Others **join** until it is full. Join order is payout order.
- Each round, every member **pays exactly one share** in GNOT. The realm holds the coins.
- When the last share of the round arrives, the realm **sends the whole pot** to whoever's turn it is, resets the round, and moves to the next person.
- After everyone has had a turn, the circle is finished.

Refused with a clear message: paying twice in a round, wrong amount or coin, paying from outside the circle, joining a full circle, paying before the circle is full or after it finished.

The realm's **Render page** (open the realm link above, or `…/rotara:0` for one circle) shows the pot, "X of Y paid", who has paid, whose turn it is, and the round number.

## Architecture

```
Web app (React + TS + Vite)  ->  wallet (Adena, or in-browser test account)
        |                               |
        |  reads (RPC)                  v  signed calls
        +------------------>  realm  r/<namespace>/rotara   (holds coins, pays the pot)
                                        |
                                        v
                              package p/<namespace>/circle   (all the rules, no coins)
```

- `p/circle/` is pure rules: joining, paying, turn order, payout. It never touches money, so it is easy to test.
- `r/rotara/` wraps the rules, checks the coins sent with each call, and sends the pot with the banker.
- `web/` talks to the realm over RPC. Names and photos for people are stored **only in the phone's local storage**. The chain stores addresses and amounts only, and never photos.

Money is `ugnot` (1 GNOT = 1,000,000 ugnot). One currency, on purpose.

## Run it yourself

You need Go 1.25+, Node 22+, and the Gno tools (`gno`, `gnokey`, `gnodev`) built from [gnolang/gno](https://github.com/gnolang/gno).

```sh
# rules + realm tests
gno test ./p/circle/ ./r/...

# local chain with the realm loaded
gnodev local .

# web app against the local chain
cd web
cp .env.example .env.local     # VITE_GNO_RPC_URL, VITE_GNO_CHAIN_ID, VITE_REALM_PATH
npm install
npm run dev
```

Deploying under your own address: `scripts/set-namespace.sh <your g1 address>` rewrites the paths, then `gnokey maketx addpkg` the package and then the realm. On Onyx a new package becomes live a few seconds after upload. A deployed realm cannot be edited, so test locally first.

## Demo account for judges (testnet only)

"Try with a test account" makes a throwaway account in your browser and tops it up with 10 play-GNOT from a shared **testnet-only demo account**. That demo account's recovery phrase is **shipped inside the web app on purpose** (`web/.env.production`). It only ever holds free testnet tokens, so anyone can use it and nothing of value can be lost. If it runs low, the app says so and points to https://faucet.gno.land.

Never use this key, or any key from this repo, anywhere real. No other keys are committed.

## Design and credits

The app uses a light-grey wallet look with poster-style circle cards. Each circle gets one card design (colour plus pattern) picked from its ID, so it never changes. The card art (starbursts, confetti squiggles, gingham, waves, stamp edges) and the blob avatars (green starburst, blue ghost, orange blob) are **original SVG drawings made for this project**.

Third-party code actually used (both allow reuse):
- [Motion](https://motion.dev) (`motion`, MIT): card stack/fan/grid animations, the card-to-page transition, sheets.
- [canvas-confetti](https://github.com/catdad/canvas-confetti) (ISC): the payout confetti.

Gallery sources and licenses:
- **Blur fade-in** is adapted from [Magic UI](https://magicui.design/docs/components/blur-fade) "Blur Fade" (MIT, attribution kept in `web/src/bits.tsx`). Magic UI's "Shimmer Button" and "Animated Beam" were the models for the button shine and the coin flight; both are own re-implementations (plain CSS and a small SVG/Motion animation), not copies.
- **Swipe card stack** and **tap sparks** follow the idea of [React Bits](https://reactbits.dev) "Stack" and "Click Spark". React Bits is "MIT + Commons Clause", which forbids redistributing its components, so I wrote **original code** for both and copied nothing.
- **Name pop-up on avatars** follows the idea of [Aceternity UI](https://ui.aceternity.com) "Animated Tooltip": original code, nothing copied.
- [uiverse.io](https://uiverse.io) blocked automated access (HTTP 403), [21st.dev](https://21st.dev) and [motionsites.ai](https://motionsites.ai) were reachable but nothing was taken from them (licenses vary per component).

Motion effects: coin flies from a payer's face into the pot, the pot flies to the winner's face and then confetti, blur-fade on page content, swipeable card stack, smooth Stack/Fan/Grid/List morph, shimmer on "Pay my share", tap sparks, name pop-ups. All respect the system "reduce motion" setting and use only transform/opacity (no heavy backgrounds).

## Status and limits (honest list)

- Tested: rules (unit tests), realm with real coin movement (unit tests, local chain, and a real 3-person circle on Onyx), and the live web app end to end in a phone-sized browser.
- **Adena** wallet support is written but not yet tested with the real extension. The test-account path is the tested one.
- Not included, by design: other currencies, late-payment penalties, chat, notifications.
- Payout order is join order. There is no auction or lottery.
- Each action costs a small network fee (0.05 GNOT) on top of the share. Creating a circle also locks a small storage deposit.
- Money is real code on a testnet. This is a hackathon prototype, not audited.

## Repo layout

```
p/circle/     rules package + tests
r/rotara/     realm (create, join, pay, payout, Render) + tests
web/          React + TypeScript + Vite app
scripts/      set-namespace.sh
docs/         demo video script, screenshots
```
