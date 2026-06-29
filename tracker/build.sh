#!/usr/bin/env bash
# Generates a per-site tracker file in tracker/sites/ for each registered site.
# Run from the beacon/ root: bash tracker/build.sh
set -euo pipefail

SITES=(
  "blue-hour-amber.vercel.app"
  "blue-hour-backup.vercel.app"
  "rsahani.space"
  "rsahani.vercel.app"
  "www.rsahani.in"
  "www.rsahani.space"
)

mkdir -p tracker/sites
for sid in "${SITES[@]}"; do
  sed "s/var SITE_ID = \"[^\"]*\"/var SITE_ID = \"${sid}\"/" tracker/beacon.js > "tracker/sites/${sid}.js"
  echo "✓ tracker/sites/${sid}.js"
done
echo "Done — ${#SITES[@]} files written."
