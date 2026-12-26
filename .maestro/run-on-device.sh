#!/usr/bin/env bash
# Install an APK on the connected Android device or emulator, run the Maestro flows,
# and collect screenshots and the log. Fails if a flow fails or the app logs a crash or JS error.
#   bash .maestro/run-on-device.sh <app.apk> [output-dir]
set -uo pipefail

APK="${1:?usage: run-on-device.sh <app.apk> [output-dir]}"
OUT="${2:-device-results}"
FLOWS="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$OUT"
# Slow emulators often miss Maestro's default driver startup time.
export MAESTRO_DRIVER_STARTUP_TIMEOUT="${MAESTRO_DRIVER_STARTUP_TIMEOUT:-120000}"

adb install -r "$APK" || exit 1
adb logcat -c
# Stream the log while the flows run: a dump taken afterwards can come back empty on CI.
adb logcat > "$OUT/logcat.txt" &
logcat_pid=$!

maestro test --test-output-dir "$OUT/maestro" "$FLOWS"
status=$?

kill "$logcat_pid" 2>/dev/null
wait "$logcat_pid" 2>/dev/null
if [ ! -s "$OUT/logcat.txt" ]; then
  echo "No device log was captured, so crashes cannot be ruled out"
  status=1
fi
if grep -E 'FATAL EXCEPTION| E ReactNativeJS' "$OUT/logcat.txt"; then
  echo "The app logged a crash or JavaScript error (full log: $OUT/logcat.txt)"
  status=1
fi
# Warnings don't fail the run, but they often explain a screenshot that looks wrong.
grep ' W ReactNativeJS' "$OUT/logcat.txt" || true

echo "Screenshots:"
find "$OUT" -name '*.png' | sort
exit "$status"
