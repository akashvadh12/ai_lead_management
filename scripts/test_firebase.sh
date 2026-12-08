#!/usr/bin/env bash
# Runs functions unit tests, then Security Rules + Cloud Functions
# integration tests inside a throw-away emulator session.
set -euo pipefail
cd "$(dirname "$0")/.."
source scripts/_java.sh

npm --prefix functions install --no-audit --no-fund >/dev/null
npm --prefix functions test
npm --prefix tests/firebase install --no-audit --no-fund >/dev/null

# 1) Security Rules in isolation (no functions/triggers touching the data).
firebase emulators:exec --only firestore --project demo-lead-intel \
  "npm --prefix tests/firebase run test:rules"

# 2) Cloud Functions end-to-end (Auth + Firestore + Functions emulators).
firebase emulators:exec --only auth,firestore,functions --project demo-lead-intel \
  "npm --prefix tests/firebase run test:functions"
