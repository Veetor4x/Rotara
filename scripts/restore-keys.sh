#!/bin/bash
# Re-creates the testnet-only helper keys (good, risky, partner1, partner2, demo) in a local gnokey keybase.
# Usage: scripts/restore-keys.sh [keybase-dir]   (default /tmp/seedkeys, passphrase pw12345678)
set -e
export PATH=$PATH:/root/go/bin GOTOOLCHAIN=auto
KB=${1:-/tmp/seedkeys}; PW=${SEEDPW:-pw12345678}
source "$(dirname "$0")/testnet-keys.env"
mkdir -p "$KB"
add() { # name mnemonic
  gnokey list --home "$KB" 2>/dev/null | grep -q "^[0-9]*\. $1 " && return 0
  printf '%s\n%s\n%s\n' "$2" "$PW" "$PW" | gnokey add --recover --home "$KB" --insecure-password-stdin "$1" >/dev/null
}
add good "$GOOD_MNEMONIC"; add risky "$RISKY_MNEMONIC"; add partner1 "$PARTNER1_MNEMONIC"; add partner2 "$PARTNER2_MNEMONIC"; add demo "$DEMO_MNEMONIC"
gnokey list --home "$KB" | sed 's/pub:.*//'
