#!/usr/bin/env bash
# Install an APK on the connected Android device or emulator, run the Maestro flows,
# and collect screenshots and the log. Fails if a flow fails or the app logs a crash or JS error.
#   bash .maestro/run-on-device.sh <app.apk> [output-dir]
set -uo pipefail

APK="${1:?usage: run-on-device.sh <app.apk> [output-dir]}"
OUT="${2:-device-results}"
FLOWS="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$OUT"

adb install -r "$APK" || exit 1
adb logcat -c

maestro test --test-output-dir "$OUT/maestro" "$FLOWS"
status=$?

adb logcat -d > "$OUT/logcat.txt"
if grep -E 'FATAL EXCEPTION| E ReactNativeJS' "$OUT/logcat.txt"; then
  echo "The app logged a crash or JavaScript error (full log: $OUT/logcat.txt)"
  status=1
fi
# Warnings don't fail the run, but they often explain a screenshot that looks wrong.
grep ' W ReactNativeJS' "$OUT/logcat.txt" || true

echo "Screenshots:"
find "$OUT" -name '*.png' | sort
exit "$status"
