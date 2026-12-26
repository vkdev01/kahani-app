---
name: android-device-testing
description: Use when a React Native or Expo change is visible or native (layout, styling, navigation, blur, haptics, audio, files, permissions) or before a release. Runs the app on an Android emulator, locally or in GitHub Actions, drives it with Maestro flows and returns screenshots and logs.
---

# Testing on an Android emulator

Unit tests and bundling cannot see a screen. This runs the real release build and lets you look.

## Where to run it

- **An emulator or phone is connected** (`adb devices` lists one): build the APK, then
  `bash .maestro/run-on-device.sh <app.apk>` (needs the `maestro` CLI).
- **No device (usual in a cloud sandbox):** use the GitHub Actions workflow
  `.github/workflows/android-test.yml`. It builds the APK and runs the same script on an emulator.

```bash
git switch -c test/<topic>           # commit your work here
git push -u origin test/<topic>      # pushes to test/** start the workflow; so do pull requests
gh run list --branch test/<topic> --limit 1
gh run watch <run-id> --exit-status  # about 20 to 30 minutes on a first run
gh run download <run-id> -n device-results -D device-results
```

Without the `gh` CLI, use your GitHub connector or the repository's Actions tab. Delete the
`test/` branch when you are done.

## Read the results

A green run only means the flows passed and the app logged no crash. Then:

1. Open **every** screenshot and describe what you see. Look for text showing through panels,
   clipped or overlapping text, missing safe-area padding and unreadable contrast.
2. Search `logcat.txt` for `ReactNativeJS`. Warnings often explain a wrong screen.
3. If your change is not visible in any screenshot, add a flow step that shows it and run again.

The CI emulator is slow and has system animations turned off, which real users also do. A screen
that is blank or half-drawn only there is usually a real bug, not a flaky test: look before you re-run.
A failed package download while the emulator is being installed is flaky: re-run that.

## Writing flows

Flows are YAML files in `.maestro/`. See https://docs.maestro.dev/.

```yaml
appId: <android.package from app.json>
---
- launchApp:
    clearState: true
- tapOn: "Settings"
- assertVisible: "API key"
- takeScreenshot: settings
- scrollUntilVisible:
    element: "Narrator: .*"
    direction: DOWN
```

- A text selector is a regular expression that must match the **whole** text or accessibility label.
- A loose selector can hit a heading or hint instead of the button. Match the accessibility
  label, or add `accessibilityLabel` or `testID` (`id:` in Maestro) to the control.
- Flows run without API keys. Do not add secrets to a public repository's workflow. Anything that
  needs a key has to be checked separately, and reported as not covered by this run.

## Adding this to another app

1. Copy `assets/android-test.yml` to `.github/workflows/android-test.yml`.
2. Copy `assets/run-on-device.sh` to `.maestro/run-on-device.sh`.
3. Write `.maestro/smoke.yaml` that opens each screen and takes a screenshot.
4. Add `device-results/` to `.gitignore`.

The workflow expects `package-lock.json`, a `tsconfig.json` and an `android.package` in `app.json`.
