---
name: expo-app-testing
description: Use when testing, verifying or reviewing a React Native or Expo app, or before reporting a change as done, especially in a sandbox with no phone or emulator. Covers unit tests, type check, lint, bundle check, live API checks and how to report what was not tested.
---

# Testing an Expo app without a device

## 1. Run the checks

From the app's root:

```bash
bash <this-skill-folder>/scripts/check.sh
```

It runs, and reports PASS, FAIL or SKIP for each:

| Step | Catches | Misses |
|---|---|---|
| unit tests (`npm test`) | logic errors | anything on screen |
| type check (`tsc --noEmit`) | wrong types and props | wrong values |
| lint | hook and import mistakes | behaviour |
| expo-doctor (warning only) | version and peer dependency problems | your code |
| Android bundle (`expo export`) | imports Metro cannot resolve, syntax errors | crashes at runtime, layout |

If the script is not available, run those commands by hand.

## 2. Test the behaviour you changed

- Add a few focused tests for the change in the existing test files. They should fail without it.
- For lookup tables and mappings, loop over every input and assert the rule that must hold
  (for example: a female voice never maps to a male one; two characters never share a voice).
- External APIs: if a key is in the environment, make one or two small real requests. Never print
  the key or commit it. Stubbed tests cannot tell you a model or speaker name is wrong.

## 3. Screens and native behaviour

A sandbox usually has no emulator. Use the `android-device-testing` skill: it runs the app on an
emulator in GitHub Actions and gives you screenshots. A web preview is not a substitute.

## 4. Report honestly

State what ran and its result, and list what was **not** tested. "Bundles" is not "runs", and
"runs on an emulator" is not "tested on a phone" or "tested on iOS". If a check failed before your
change, say so and show the error.
