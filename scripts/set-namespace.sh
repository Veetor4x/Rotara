#!/bin/sh
# Usage: scripts/set-namespace.sh <your g1... address or registered username>
# Rewrites gno.land/{p,r}/rotara/... to gno.land/{p,r}/<NS>/... before deploying.
set -e
NS="$1"; [ -n "$NS" ] || { echo "usage: $0 <g1addr-or-username>"; exit 1; }
cd "$(dirname "$0")/.."
FILES=$(grep -rlE "/(p|r)/rotara/" --include=*.gno --include=*.toml --include=*.md --include=.env* . 2>/dev/null || true)
for f in $FILES; do sed -i "s#/p/rotara/#/p/$NS/#g; s#/r/rotara/#/r/$NS/#g" "$f"; done
echo "done: now deploying under gno.land/{p,r}/$NS/"
