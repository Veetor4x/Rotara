#!/bin/bash
# Seeds the live testnet realm with three "history" accounts and a ready-made demo circle.
# TESTNET ONLY. Needs throwaway keys in $SEEDKEYS named: good, risky, new, helper, helper2
# (each funded with ~6 GNOT). Prints the demo circle number at the end.
set -e
export PATH=$PATH:/root/go/bin GOTOOLCHAIN=auto
R=${RPC:-https://rpc.latest.testnets.gno.land:443}
NS=${NS:-g16szvgnthna8ek6jq0gk3ymyqfrquhsk84ug4ln}
REALM=gno.land/r/$NS/rotara2
KB=${SEEDKEYS:-/tmp/seedkeys}
PW=${SEEDPW:-pw12345678}
SHARE=100000

# call <key> <func> <send-ugnot> [args...]   -> prints the tx output
call() {
  local key=$1 fn=$2 send=$3; shift 3
  local a=(); for x in "$@"; do a+=(-args "$x"); done
  for try in 1 2 3; do
    out=$(echo "$PW" | gnokey maketx call -pkgpath "$REALM" -func "$fn" "${a[@]}" ${send:+-send ${send}ugnot} \
      -gas-fee 50000ugnot -gas-wanted 30000000 -broadcast -chainid onyx-1 -remote "$R" \
      --home "$KB" --insecure-password-stdin "$key" 2>&1) && { echo "$out"; return 0; }
    sleep 4
  done
  echo "FAILED: $key $fn $*" >&2; echo "$out" >&2; return 1
}
# create <key> CreateCircle ...  -> prints the new circle's number (the last circle whose first member is <key>)
addr_of() { gnokey list --home "$KB" 2>/dev/null | grep -E "^[0-9]+\. $1 " | sed 's/.*addr: \([a-z0-9]*\).*/\1/'; }
create() {
  call "$@" >/dev/null
  local me; me=$(addr_of "$1")
  gnokey query vm/qrender --data "$REALM:data" -remote "$R" | python3 -c "
import sys,json
t=sys.stdin.read().split('data: ',1)[1]
ids=[c['id'] for c in json.loads(t) if c['members'] and c['members'][0]['addr']=='$me']
print(ids[-1])"
}
GOOD_CIRCLES=${GOOD_CIRCLES:-3}

echo "== Good saver: 3 finished circles"
for i in $(seq 1 $GOOD_CIRCLES); do
  id=$(create good CreateCircle $SHARE "Practice $i" $SHARE 2 $SHARE 120 false)
  call helper Join $SHARE $id >/dev/null
  for r in 1 2; do call good Pay $SHARE $id >/dev/null; call helper Pay $SHARE $id >/dev/null; done
  echo "  circle $id finished"
done

echo "== Risky: one missed payment, then finishes"
id=$(create risky CreateCircle $SHARE "Practice R" $SHARE 2 $SHARE 120 false)
call helper2 Join $SHARE $id >/dev/null
call helper2 Pay $SHARE $id >/dev/null
echo "  waiting for the 2 minute deadline..."; sleep 130
call helper2 Settle "" $id >/dev/null
call risky Pay $SHARE $id >/dev/null; call helper2 Pay $SHARE $id >/dev/null

echo "== Demo circle"
S=500000
id=$(create good CreateCircle $S "Demo: offer + missed payment" $S 3 $S 120 false)
call risky Join $S $id >/dev/null
call new Join $S $id >/dev/null
call new Offer "" $id 300000 >/dev/null     # "I'll take 1.2 instead of 1.5"
call good Pay $S $id >/dev/null
call new Pay $S $id >/dev/null              # risky does NOT pay: the deposit will cover it
echo "DEMO_CIRCLE=$id"
