#!/bin/bash
# Prints the demo account, deployer and helper balances and how many testers the demo account covers.
# Usage: scripts/demo-status.sh   (uses gnokey for the balance queries; no keys needed)
export PATH=$PATH:/root/go/bin
R=${RPC:-https://rpc.latest.testnets.gno.land:443}
bal() { gnokey query "bank/balances/$1" -remote "$R" | grep -o '[0-9]*ugnot' | tr -d ugnot; }
DEMO=g1je04mzm804s5y6p55nhepclj0h58afqd8j5j0x
DEPLOYER=g16szvgnthna8ek6jq0gk3ymyqfrquhsk84ug4ln
GOOD=$(grep -o "g1zwkh[a-z0-9]*" "$(dirname "$0")/../web/src/contacts.ts" | head -1)
RISKY=$(grep -o "g19693[a-z0-9]*" "$(dirname "$0")/../web/src/contacts.ts" | head -1)
d=$(bal $DEMO); p=$(bal $DEPLOYER); g=$(bal $GOOD); r=$(bal $RISKY)
python3 - "$d" "$p" "$g" "$r" <<'P'
import sys
d,p,g,r=[int(x)/1e6 for x in sys.argv[1:]]
WELCOME=1.5; FEE=0.05; HELPERS=1.25   # welcome money, its network fee, helper cost of one guided demo
print(f"demo account {d:.1f} | deployer {p:.1f} | Good saver {g:.1f} | Risky {r:.1f}  (test GNOT)")
print(f"testers covered (welcome money only): {int(d/(WELCOME+FEE))}")
print(f"full guided demos covered (welcome + helper costs, helpers' own funds included): {int((d+g+r)/(WELCOME+FEE+HELPERS))}")
if d < 30: print("LOW: top up the demo account from the deployer")
P
