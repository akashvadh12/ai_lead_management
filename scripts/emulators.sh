#!/usr/bin/env bash
# Starts the Firebase Emulator Suite (Auth, Firestore, Functions, Storage) with
# a demo project id — no cloud project or credentials needed.
#   scripts/emulators.sh            # interactive, UI at http://localhost:4095
#   scripts/emulators.sh --persist  # keep data between runs in .emulator-data/
set -euo pipefail
cd "$(dirname "$0")/.."
source scripts/_java.sh

npm --prefix functions install --no-audit --no-fund >/dev/null
npm --prefix functions run build

ARGS=(--only auth,firestore,functions,storage --project demo-lead-intel)
if [[ "${1:-}" == "--persist" ]]; then
  ARGS+=(--import .emulator-data --export-on-exit .emulator-data)
fi
exec firebase emulators:start "${ARGS[@]}"
