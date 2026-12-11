# Rotara

**A savings circle on Gno.land.** Everyone pays a fixed share each round. One member takes the whole pot each round, until everyone has had a turn. The rules and the payout order are public code, so nobody has to trust an organizer.

Built for the Gnome Tavern hackathon (Gno.land, DoraHacks).

## Live

| | |
|---|---|
| **Web app** | https://rotara4u.vercel.app |
| **Realm on testnet** | [`gno.land/r/g16szvgnthna8ek6jq0gk3ymyqfrquhsk84ug4ln/rotara5`](https://onyx.testnets.gno.land/r/g16szvgnthna8ek6jq0gk3ymyqfrquhsk84ug4ln/rotara5) |
| **Rules package** | `gno.land/p/g16szvgnthna8ek6jq0gk3ymyqfrquhsk84ug4ln/circle3` |
| **Demo video** | https://youtu.be/CbyEItUgac0 |
| Network | Gno testnet Onyx, chain `onyx-1` (`https://rpc.latest.testnets.gno.land:443`) |

Older versions are listed under [Earlier versions](#earlier-versions) at the bottom.

## Try it

Open the web app and tap **Try with a test account**. You get a throwaway account with 1 play-GNOT (shares are small: 0.5 GNOT by default). Start a circle, send the invite link (or QR code) to two other browsers, and each person taps **Pay my share**. When the third share arrives, the pot goes to whoever's turn it is, automatically.

On the Home screen, **Open the demo circle** makes a brand-new circle (about 30 seconds) with two helper accounts: **Good saver** (3 done · 0 missed, pays on time) and **Risky** (1 done · 1 missed, offers to take less, then skips paying). You **ask to join** and watch the helpers vote yes a few seconds apart. After the 2-minute round, tap **Settle round** and watch Risky's deposit cover the missing share. Every visit gets a fresh circle, with tiny amounts ($0.1 share, $0.1 deposit).

## How it works

- Anyone can **create a circle**: a name, a share amount, and 2 to 20 people. The creator is the first member.
- Others **ask to join** and the members vote (see below) until it is full. Join order is payout order.
- Each round, every member **pays exactly one share** in GNOT. The realm holds the coins.
- When the last share of the round arrives, the realm **sends the whole pot** to whoever's turn it is, resets the round, and moves to the next person.
- After everyone has had a turn, the circle is finished.

Refused with a clear message: paying twice in a round, wrong amount or coin, paying from outside the circle, joining a circle that has started, paying before the circle is full or after it finished.

The realm's **Render page** (open the realm link above, or `…/rotara5:0` for one circle) shows the pot, "X of Y paid", who has paid, whose turn it is, and the round number.

## Joining by vote (v3)

No single gatekeeper. The invite link now means **Ask to join**.

- The newcomer sends the deposit with the request. The realm holds it.
- **Every current member** votes Yes or No. **All** must say Yes to let the newcomer in. A single No rejects. The creator has no extra power (their vote counts like anyone's).
- In a brand-new circle the creator is the only member, so their Yes admits the first joiner. From then on, the new member's vote counts too (a newcomer who asked earlier also needs the new member's Yes).
- The creator picks the **vote window** (default 24 hours, demo 2 minutes). With no full Yes in time the request expires and the deposit is refunded. The refund is sent by whoever touches the circle next: the requester's own app triggers it automatically, and anyone can call `Sweep`.
- **No joining after the circle has started** (every seat is taken, round 1 begins). Requests still waiting at that moment are refunded.
- **Start next circle**: when a circle ends, a member starts the next one (same share, deposit and round length, size can grow). Everyone from the old circle confirms their seat by locking the deposit, with no vote. Their seats are held for one vote window. Newcomers go through the vote.
- Votes are final: a member votes once on each request.

Limit: the vote only keeps strangers out, it cannot prove who a person is. Members who are friends of the requester can still vote Yes for the wrong reasons.

## Deposits, offers and saver records (v2)

**Deposit to join.** The creator sets a deposit (default: one share). Joining means sending exactly that amount; the realm holds it until the circle ends, then returns whatever is left to each member automatically.

**Round deadlines.** The creator picks how long a round lasts (the demo uses 2 minutes). The first deadline starts when the last seat is taken; each payout starts the next one. After the deadline anyone can tap **Settle round**: every member who did not pay has their deposit used to cover their share, the pot pays out normally, and they get a **missed** on their record. If their deposit is not enough, the pot is smaller and they are marked **defaulted**. A round can only be settled once.

**Offer to take less ("Waiting pays").** Anyone who has not had their turn can offer to take less, up to half of the pot. When the round is full (or settled), the highest offer wins and the discount is split equally between the other members, right away. No offers means normal join order; ties go to whoever joined first. Offers reset after each round.

**Saver score.** The realm keeps a public record per address: circles finished, payments on time, late, missed, defaulted. It updates automatically on payment, settle and circle end. The app shows it as **"3 done · 0 missed"** or **"New saver"**.

**Records without identity.** Names and photos stay only on your phone. Everyone else is "Member 3" plus a record badge; raw addresses never appear in the main screens. A creator can tick **Only savers with no missed payments** and the realm then refuses anyone with a missed payment.

**Limits, honestly.**
- A record belongs to an address, so a person can start fresh with a new address. The deposit and the "clean record only" option are the only protection against that.
- A deposit of one share covers **one** missed payment. After that, later misses become "defaulted" and the pot shrinks.
- Settling relies on someone tapping the button; nothing runs on its own, because a Gno realm only acts when called.
- Round deadlines use the chain's block time.
- Future ideas: bigger deposits for new savers, and private proofs (show "clean record" without showing a history).

## Architecture

```
Web app (React + TS + Vite)  ->  wallet (Adena, or in-browser test account)
        |                               |
        |  reads (RPC)                  v  signed calls
        +------------------>  realm  r/<namespace>/rotara5  (holds coins, pays the pot)
                                        |
                                        v
                              package p/<namespace>/circle   (all the rules, no coins)
```

- `p/circle/` is pure rules: joining, paying, turn order, payout. It never touches money, so it is easy to test.
- `p/circle3/` holds the rules (deposits, deadlines, offers, joining by vote, next circle) and returns the payments and record events; `r/rotara5/` wraps them, checks the coins sent with each call, and sends the pot with the banker.
- `web/` talks to the realm over RPC. Names and photos for people are stored **only in the phone's local storage**. The chain stores addresses and amounts only, and never photos.

Money is `ugnot` (1 GNOT = 1,000,000 ugnot). One currency, on purpose.

## Run it yourself

You need Go 1.25+, Node 22+, and the Gno tools (`gno`, `gnokey`, `gnodev`) built from [gnolang/gno](https://github.com/gnolang/gno).

```sh
# rules + realm tests
gno test ./p/... ./r/...

# local chain with the realm loaded
gnodev local .

# web app against the local chain
cd web
cp .env.example .env.local     # VITE_GNO_RPC_URL, VITE_GNO_CHAIN_ID, VITE_REALM_PATH
npm install
npm run dev
```

Deploying under your own address: `scripts/set-namespace.sh <your g1 address>` rewrites the paths, then `gnokey maketx addpkg` the package and then the realm. On Onyx a new package becomes live a few seconds after upload. A deployed realm cannot be edited, so test locally first.

## Demo money and helper accounts (testnet only, server side)

The demo needs a shared **demo account** (it sends welcome money) and two helper accounts that act automatically: **Good saver** and **Risky**. **Their keys are secrets on the server** (Vercel environment variables `DEMO_MNEMONIC`, `GOOD_MNEMONIC`, `RISKY_MNEMONIC`, project "rotara", marked sensitive). They are **not in the repo and never reach the browser**. The web app only calls two server functions:

- `/api/welcome`: sends the **$1.5** welcome money to a new tester (a throwaway test account, or a wallet such as Adena). Limits: **once per address**, **at most 3 per IP address per day**, and nothing when the demo account is low (it answers "low" and logs `DEMO_FUNDS_LOW` in the Vercel runtime logs). Limits are kept in a private Vercel Blob store.
- `/api/demo`: the helpers act for a visitor's demo circle (create it, Risky asks to join, vote yes, pay, offer). They only touch circles called "Demo #…" that Good saver made, at most 10 demo circles per IP per day.

The code is in `server/`. The keys only ever hold free testnet tokens. **Past commits (before this change) contained earlier testnet-only demo and helper keys. They are retired**: their funds were moved to new accounts and nothing uses them any more.

`scripts/keys.sh new` makes fresh keys outside the repo (default `~/.rotara-secrets`), `scripts/keys.sh restore` re-adds them to a local keybase, and `scripts/seed-history.sh` gives Good saver and Risky their public record on the realm. The deployer key is **not** in the repo either: if a key is lost, make a new testnet key, update the Vercel secret and redeploy.

A tester costs about 1.55 test dollars (welcome money plus its network fee), and a guided demo costs the helpers about 1.25 more, mostly network storage fees. `scripts/demo-status.sh` prints the balances and how many testers they cover. Keep the demo account topped up from the deployer.

## Demo account for judges (testnet only)

Every new tester gets test money automatically. "Try with a test account" makes a throwaway account in your browser (its key stays in that browser) and asks the server for **1.5 play-GNOT**. Testers who connect their own wallet (for example Adena) get the same amount once if they have less than 0.6, and the app says "We sent you $1.5 test money to try Rotara." That covers the guided demo (about 0.6) plus a circle of your own (about 0.7). The browser also keeps its own caps (1 retry, 8 welcomes per browser, kept after "Reset demo"); the server limits above are the real protection. If the demo account is low, the app says so and points to https://faucet.gno.land.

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
- Not included, by design: other currencies, chat, notifications.
- Payout order is join order unless people offer to take less.
- Each action costs a small network fee (0.05 GNOT) on top of the share. Creating a circle also pays a small storage fee (about 0.5 GNOT).
- Money is real code on a testnet. This is a hackathon prototype, not audited.

## Repo layout

```
p/circle3/    rules package (deposits, deadlines, offers, voting, next circle) + tests
r/rotara5/    realm (used by the app) + tests; r/rotara4/ is the retired copy
p/circle/, p/circle2/, r/rotara/, r/rotara3/   earlier versions (source kept, not used by the app)
web/          React + TypeScript + Vite app
server/       Vercel functions: /api/welcome and /api/demo (keys are Vercel secrets)
scripts/      keys.sh, seed-history.sh, demo-status.sh, set-namespace.sh
docs/         demo video script, screenshots
```

## Maintainer notes

**Reset the demo on a device:** tap **?** (or **Reset demo** in the left sidebar on wide screens), then **Reset demo**, confirm. It clears this device's test account, names, photos and welcome cards. If the page is an old cached copy without that link, clear the site data for rotara4u.vercel.app in the browser settings.

**Reseed fresh helpers** (so Good saver shows exactly "3 done · 0 missed" and Risky "1 done · 1 missed"): every demo adds one missed round to Risky, because the helpers are shared.
1. `scripts/keys.sh new` (fresh keys outside the repo). Put the new `GOOD_MNEMONIC` and `RISKY_MNEMONIC` into the Vercel secrets (project "rotara", production, sensitive) and their addresses into `web/src/contacts.ts` (`KNOWN`).
2. Fund the new helpers (about 20 test GNOT each) from the deployer and move the old helpers' leftover funds to the new accounts.
3. `SEEDKEYS=~/.rotara-secrets/kb scripts/seed-history.sh` (about 8 minutes), then redeploy the web app.

**Plan for 17 Dec (final clean deploy):**
1. After the last feature change, deploy a final clean realm (new path, for example `rotara5`) so its public page has no test circles.
2. Fresh helpers again (steps above), seeded on the new realm.
3. Update every link: `web/.env.production`, `web/.env.example`, this README (Live box), `docs/DEMO_SCRIPT.md`, `scripts/seed-history.sh`.
4. Redeploy the web app and run one full live demo (ask to join, helpers vote, pay, offer, settle).

**Low-funds log:** when the demo account falls under 30 test GNOT (warning) or cannot send (out), the server functions write `DEMO_FUNDS_LOW` to the Vercel runtime logs. Run `scripts/demo-status.sh` any time to see balances and coverage, and top the demo account up from the deployer.

## Earlier versions

A deployed realm cannot be edited, so every change to the rules needed a new path. These are kept in the repo as source only; the app does not use them.

- `p/circle` + `r/rotara` (v1): plain circles, no deposits.
- `p/circle2` + `r/rotara2` (v2): deposits, deadlines, offers to take less, saver records.
- `r/rotara3` (v2.1): same rules, plus the "New saver" badge and the per-visitor demo circle.
- `r/rotara4` (v3): joining by vote. Same code as the current realm, retired on 17 Dec for a clean `rotara5` with no test circles.
