# Kahani — story app

A React Native (Expo) app that writes children's stories in **11 Indian languages** and narrates them with **a different voice for every character**, using your own Sarvam AI API key.

- **Create**: type an idea, or build one from language, genre, theme, length and age. Pick the narrator and up to 3 character voices (with previews), or let Kahani cast them.
- **Story**: live progress while it's written and voiced, then a player that highlights and follows the line being spoken. Tap any line to jump to it. ±10s, 0.85×/1×/1.15× speed, **Download** and **Share**.
- **Library**: every story is saved on the phone and plays offline.
- **Settings**: your Sarvam API key (checked, then stored in the phone's secure keychain), default language, story-writer model, voice model, storage.

There is no backend. The app calls `api.sarvam.ai` directly with the key the user enters, and the key never leaves the device except in those requests.

## Run it

```bash
npm install
npx expo start
```

- **Phone (recommended)**: install **Expo Go** (it must support Expo SDK 58) and scan the QR code. Phone and computer need to be on the same Wi-Fi network; if they aren't, run `npx expo start --tunnel`.
- **Browser preview**: press `w`. Generation and playback work, but stories are kept in memory only (lost on reload), and delete confirmations and native sharing aren't available.
- **Simulator / emulator**: press `i` or `a` (needs Xcode or Android Studio).

Add your key in **Settings** (get one at [indus.sarvam.ai](https://indus.sarvam.ai/key-management)).

## Languages and voices

Hindi, English, Bengali, Tamil, Telugu, Kannada, Malayalam, Marathi, Gujarati, Punjabi and Odia. Voices are the 222 `bulbul:v4-flash` personas from the `sarvamai` SDK ([src/core/voice-data.ts](src/core/voice-data.ts)).

- Malayalam and Odia have no voices of their own in this SDK version, so they borrow voices from related languages (Telugu/Kannada/Tamil, and Bengali/Hindi). `bulbul:v4-flash` speaks the text correctly with them.
- Auto-casting prefers voices that fit the genre (kids and story voices for bedtime, suspense voices only for mystery) and the gender the script asks for, borrowing from a related language before breaking gender (Tamil and Punjabi have only male voices).
- Voice ids are model-specific. If you change **Settings → Voice model**, the new model must accept the same ids.

## How a story is made

1. `sarvam-105b-conversations` (or `sarvam-105b`) writes a tagged script: `[title] …`, `[narrator] …`, `[Name|f] …`.
2. The parser reads it. It tolerates code fences, tags run together on one line, title and narrator tags written in the story's language, and half-transliterated tags.
3. Each line is voiced with `POST /text-to-speech`, four at a time, and the WAV clips are joined with short pauses. The start time of each line is kept for highlighting.

A medium story is about 15–20 lines and 1–1.5 minutes of audio, takes ~3–10 seconds, and costs about ₹2–3 of Sarvam credits, mostly text-to-speech.

## Layout

```
src/
├── app/                  screens (Expo Router)
│   ├── _layout.tsx       loads settings + library, dark theme, stack
│   ├── (tabs)/           Create (index), Library, Settings; native tabs (_layout.web.tsx for the browser)
│   └── story/[id].tsx    generation progress + player
├── core/                 plain TypeScript, no React Native imports (runs in Node too)
│   ├── sarvam.ts         chat + TTS over fetch, errors, 429 retry
│   ├── script.ts         prompt, parser, voice casting
│   ├── generate.ts       the pipeline (parallel TTS, progress callbacks)
│   ├── wav.ts            parse / join WAV clips
│   ├── voices.ts         languages and the voice catalog
│   └── genres.ts         genres, themes, lengths
├── lib/                  settings (secure key), library (files), jobs, previews, download/share
└── ui/                   theme, animated components, voice picker
tests/core.test.ts        unit tests for core/ (Sarvam stubbed)
```

## Checks

```bash
npm test                    # node --test: parser, casting, WAV joining, pipeline (no key needed)
npm run typecheck
npx expo lint
npx expo export --platform ios --platform android   # confirms the native bundles build
```

## Build an installable app

Without Xcode or Android Studio, use Expo's cloud builds:

```bash
npx eas-cli@latest build --platform android --profile preview   # .apk you can sideload
npx eas-cli@latest build --platform ios                         # needs an Apple developer account
```
