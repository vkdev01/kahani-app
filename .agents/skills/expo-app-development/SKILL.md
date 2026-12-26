---
name: expo-app-development
description: Use when writing or changing code in a React Native or Expo app (screens, navigation, native modules, styling, API calls) or starting a new one. Covers version-correct docs, dependencies, project layout and platform traps that type checks and tests do not catch.
---

# Developing an Expo / React Native app

## Before writing code

1. Read the repo's `AGENTS.md` and `README.md` if they exist. They override this skill.
2. Read the `expo` version in `package.json`. Expo changes APIs every SDK release, so do not
   answer from memory. Look the API up for **that** version:
   `npx @expo/agent-cli docs:search "<topic>"`, or `https://docs.expo.dev/versions/v<major>.0.0/`.
   The installed types in `node_modules/<package>` are the final word.
3. New app: `npx create-expo-app@latest <dir>`.

## Project rules

- Expo Router: every file in `src/app/` (or `app/`) is a screen. Keep components, hooks and
  logic outside it.
- Keep logic that does not need React Native (parsing, API clients, data mapping) in plain
  TypeScript modules. It can then be tested with `node --test` in any sandbox, with no device.
- Add packages with `npx expo install <package>`, not `npm install`, so the version matches the
  SDK. A package with native code needs a new build and may not run in Expo Go.
- `android/` and `ios/` are generated. Change native settings in `app.json` or a config plugin.

## Traps that pass type checks and tests

- **Android blur.** `expo-blur` only blurs on Android when given a `blurTarget`
  (`BlurTargetView`). Without it you get a faint tint and the screen behind shows through.
  Use a solid background on Android unless you set the target up and see it working.
- **"Remove animations" on slow Android phones.** A Reanimated `entering` animation can leave
  its view invisible, so whole screens stay blank. Skip `entering` when `useReducedMotion()` is true.
- **iOS-only styling.** `borderCurve: 'continuous'` and Liquid Glass (`expo-glass-effect`, iOS 26+)
  do nothing on Android. Always provide a fallback and check how the fallback looks.
- **React Compiler caching.** A value read during render from something React does not track
  (file system, module variable) can be cached and go stale. Put it in state or a store.
- **Caches.** Key a cached file by everything that changes its content, not only by user input.
- **Web is not Android.** The web build uses different components. It proves little about native UI.
- **`expo prebuild` edits `package.json` scripts.** Commit your own `package.json` changes first,
  because `git checkout package.json` discards them too.

## Calling APIs from the app

- Anything in the app bundle is public, including `EXPO_PUBLIC_*` variables. Never ship a secret
  key. Either call your own backend, or let users enter their key and store it with
  `expo-secure-store`.
- Check model names, speaker names and other fixed values against the live API or its current
  docs. When you map one set of values onto another, test every input, not one example.
- For Sarvam APIs, read https://docs.sarvam.ai/api/developer-tools/build-with-ai.md first.

## Before you say it is done

Follow the `expo-app-testing` skill. For anything visual or native, also follow
`android-device-testing`.
