#!/usr/bin/env bash
# Device-free checks for an Expo app. Run from the app root, or pass it as the first argument.
set -uo pipefail
cd "${1:-.}" || exit 1
[ -f package.json ] || { echo "No package.json in $PWD" >&2; exit 1; }

results=()
failed=0

step() {
  local name="$1"
  shift
  echo "== $name"
  if "$@"; then results+=("PASS  $name"); else results+=("FAIL  $name"); failed=1; fi
}
skip() { results+=("SKIP  $1"); }
has_script() { node -e "process.exit(require('./package.json').scripts?.['$1'] ? 0 : 1)"; }

[ -d node_modules ] || step "install" npm ci
if has_script test; then step "unit tests" npm test; else skip "unit tests (no test script)"; fi
if [ -f tsconfig.json ]; then step "type check" npx tsc --noEmit; else skip "type check (no tsconfig.json)"; fi
if has_script lint; then step "lint" npm run lint; else skip "lint (no lint script)"; fi

echo "== expo-doctor"
if npx --yes expo-doctor; then results+=("PASS  expo-doctor"); else results+=("WARN  expo-doctor (read its output)"); fi

bundle_dir="$(mktemp -d)"
step "Android bundle" npx expo export --platform android --output-dir "$bundle_dir"
rm -rf "$bundle_dir"

echo
echo "Node $(node -v)"
printf '%s\n' "${results[@]}"
echo "Not covered: anything on screen or native. See the android-device-testing skill."
exit "$failed"
