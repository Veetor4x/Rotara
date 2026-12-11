#!/bin/bash
# Testnet-only key helper. Keys live OUTSIDE the repo (default ~/.rotara-secrets) and, for the server, in Vercel secrets.
#   scripts/keys.sh new [dir]      make fresh keys: demo, good, risky, partner1, partner2 (mnemonics in <dir>/keys.env, mode 600)
#   scripts/keys.sh restore [dir]  re-add the keys from <dir>/keys.env to a local gnokey keybase <dir>/kb (passphrase pw12345678)
# Then: add DEMO_MNEMONIC, GOOD_MNEMONIC, RISKY_MNEMONIC as *sensitive* environment variables on the Vercel project "rotara"
# (production), fund the addresses from the deployer, and run scripts/seed-history.sh (SEEDKEYS=<dir>/kb).
set -e
export PATH=$PATH:/root/go/bin GOTOOLCHAIN=auto
CMD=${1:-restore}; DIR=${2:-$HOME/.rotara-secrets}; PW=pw12345678
mkdir -p "$DIR" && chmod 700 "$DIR"
if [ "$CMD" = new ]; then
  [ -e "$DIR/keys.env" ] && { echo "$DIR/keys.env already exists; move it away first"; exit 1; }
  : > "$DIR/keys.env"; chmod 600 "$DIR/keys.env"
  for n in DEMO GOOD RISKY PARTNER1 PARTNER2; do echo "${n}_MNEMONIC=\"$(gnokey generate | tail -1)\"" >> "$DIR/keys.env"; done
fi
source "$DIR/keys.env"
mkdir -p "$DIR/kb"
add() { gnokey list --home "$DIR/kb" 2>/dev/null | grep -q "^[0-9]*\. $1 " && return 0
  printf '%s\n%s\n%s\n' "$2" "$PW" "$PW" | gnokey add --recover --home "$DIR/kb" --insecure-password-stdin "$1" >/dev/null 2>&1; }
add demo "$DEMO_MNEMONIC"; add good "$GOOD_MNEMONIC"; add risky "$RISKY_MNEMONIC"; add partner1 "$PARTNER1_MNEMONIC"; add partner2 "$PARTNER2_MNEMONIC"
gnokey list --home "$DIR/kb" | sed 's/ pub:.*//'
