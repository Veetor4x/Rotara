# Rotara demo video script (target 2:30, hard limit 3:00)

**Setup before recording:** 3 phone-sized browser windows side by side (A = you, B and C = friends), all on https://rotara4u.vercel.app with no saved data (use private windows). Realm page open in a 4th tab. Record screen + your voice. Keep your voice calm and slow.

| Time | On screen | Say |
|---|---|---|
| 0:00 | Rotara welcome screen | "Savings circles are how millions of people save together: everyone pays a share, and one person takes the pot each round. The risk is the organizer. Rotara removes the organizer. The rules live on Gno.land, as public code." |
| 0:20 | Window A: tap **Try with a test account** | "I'll use a test account. It gets a little play money automatically." Wait for the balance to show 2 GNOT (shares are 0.5 GNOT, so enough for several rounds). |
| 0:35 | A: **Start a circle**, name "Family", 1 GNOT, 3 people, **Create circle** | "I start a circle: three people, one GNOT each. The pot will be three." |
| 0:55 | Circle screen: invite link and QR code | "To invite friends I share this link, or they scan this code. Nobody types an address." |
| 1:05 | Window B opens the link, test account, **Ask to join**. On A, tap **Yes** on the card. Same for C (A and B both tap **Yes**). | "My friends ask to join, and everyone in the circle has to say yes. No single gatekeeper." Show the tiles filling in on A. The "Add a name and photo?" prompt appears on A: type "Maya" and save. "Names and photos stay on my phone only. The chain never sees them." |
| 1:35 | A taps **Pay my share**, big button, then B, then C | "Now everyone pays their share. One tap." Show the progress bar: 1 of 3, 2 of 3, 3 of 3 paid. After A pays, point at A's screen: "You paid this round" and the Pay button says "You already paid". Say: "I can't pay twice in the same round." |
| 2:00 | After the third payment: A's balance jumps, screen shows round 2, crown moves | "The moment the last share arrives, the pot goes to whoever's turn it is, with no one pressing anything. I got 3 GNOT. The crown moves to the next person." |
| 2:25 | Realm page in the 4th tab (`…/rotara4:N`) | "It is all live on the Gno testnet. This public page shows who paid, whose turn it is, and the round. Anyone can check it." |
| 2:40 | Rotara logo / repo link | "Rotara: a savings circle with no one to trust. Code and live demo are in the README. Thank you." |

## Tips

- Do one dry run first. A payment takes a few seconds; talk through the wait ("the network is confirming this") rather than cutting.
- If the "Add a name" prompt does not appear, skip it. Do not improvise around it.
- If the demo account is low, the app says so. Fund it first: send play-GNOT to `g18q5kzj89qdq0rnq0v4k23sp7u6s73eafmrcfmr` from https://faucet.gno.land.
- Avoid the words: realm, transaction, gas. Say "the pot", "your share", "whose turn".
- Upload the video as unlisted, and put the link in the DoraHacks submission.

## Submission checklist (deadline 18 Dec 2026, 01:00 UTC)

- [ ] Public repo: github.com/Veetor4x/rotara
- [ ] README (this repo)
- [ ] Demo video under 3 minutes
- [ ] Deployment link: https://rotara4u.vercel.app
- [ ] Realm on testnet: https://onyx.testnets.gno.land/r/g16szvgnthna8ek6jq0gk3ymyqfrquhsk84ug4ln/rotara4
