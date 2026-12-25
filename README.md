# Kriptografiýa — offline cryptography learning app

A fully offline mobile app (Expo / React Native + TypeScript) for learning and
practising classical and modern cryptography. No server, no database, no network
requests — every calculation runs on the device.

* **Cipher alphabet:** A–Z (English). Letters outside A–Z are removed and the
  user gets a warning.
* **Languages:** Türkmençe, Русский, English — switchable in Settings, persisted
  with AsyncStorage.
* **Theme:** light / dark, also persisted.

## Methods

| Category | Method | Key input | Notes |
|---|---|---|---|
| Classical | Caesar | shift 0–25 | also has a 25-shift solver |
| Classical | Vigenère | keyword | key repeated to text length |
| Classical | Vernam | key stream | warns when the key is shorter than the text |
| Classical | Playfair | keyword | 5×5 square, I/J share a cell, filler X |
| Classical | Hill 2×2 | 4 numbers, rows/columns | non-invertible key → error on decrypt |
| Classical | Rail Fence | rail count | also has an all-rails solver |
| Modern | AES-128 | 16-byte key | 10 rounds, 16-byte block, PKCS#7 |
| Modern | Blowfish | key ≤ 56 bytes | Feistel, 16 rounds, 8-byte block |
| Public key | RSA | p, q, e / n, d | small numbers, flagged as insecure |
| Hash | SHA-256 | — | compute only, plus compare; no reversal |

Screens: **Home** (categories) → **Method** (text, key, Encrypt/Decrypt, result,
copy, steps) → **Steps** (square, matrix, AES state, Blowfish L/R, RSA arithmetic),
plus **I don't know the key**, **Settings**.

Course mode details:

* AES first round is shown in the order **XOR → SubBytes → ShiftRows → MixColumns**.
* Blowfish **first round is shown separately**; the no-key demonstration uses the
  initial P-array (P1 = `243F6A88`) and the initial S-boxes.
* RSA uses small numbers and is labelled insecure.

## Project layout

```
App.tsx                     navigation + providers
src/algorithms/             pure TypeScript, no UI imports
  types.ts                  Step / Warning / AlgoResult / AlgoError (i18n keys)
  text.ts                   A–Z normalisation, mod, gcd, modInverse, hex helpers
  caesar.ts vigenere.ts vernam.ts playfair.ts hill.ts railfence.ts
  aes.ts blowfish.ts blowfish-constants.ts sha256.ts rsa.ts
  __tests__/                unit tests for every algorithm
src/i18n/                   tk.ts, ru.ts, en.ts + lookup/interpolation
src/methods/defs.ts         method registry (fields + run functions)
src/state/SettingsContext.tsx  language + theme, AsyncStorage persistence
src/screens/                Home, Method, Steps, NoKey, Settings
src/ui/Primitives.tsx       shared components
```

Algorithms never import translations: they return i18n **keys** plus params, and
the UI resolves them, so every explanation is available in all three languages.

## Run

```bash
npm install
npm test            # jest — all algorithm and i18n tests
npx expo start      # dev server (works offline once the bundle is loaded)
```

## Build an Android APK yourself

```bash
npm install
npx expo prebuild --platform android
cd android
./gradlew assembleRelease
# APK: android/app/build/outputs/apk/release/app-release.apk
```

The release build in this repository is signed with the standard debug keystore,
which is fine for testing on a device. For publishing, create your own keystore
(`android/app/build.gradle` → `signingConfigs.release`) or use EAS:

```bash
npm i -g eas-cli
eas build -p android --profile preview
```

## Test vectors covered

* Caesar `CRYPTOGRAPHICMETHOD`, k = 7 → `JYFWAVNYHWOPJTLAOVK`
* Vigenère `ATTACKATDAWN` + `LEMON` → `LXFOPVEFRNHR`
* Vernam `HELLO` + `XMCKL` → `EQNVZ`
* Playfair `GOAROPMXDVCNGIBOCTFA` + `EASY` → `CRYPTOGRAPHICMETHODS`
* Hill `[[6,2],[5,3]]` `CATX` → `MKEI`; `[[9,4],[5,7]]` `GOAL` → `GYSZ`
* Rail Fence 2 rails `WEARETHEBESTSTUDENTS` → `WAEHBSSUETERTEETTDNS`
* AES-128 FIPS-197 `00112233…` + `000102…` → `69C4E0D86A7B0430D8CDB78070B4C55A`
* Blowfish all-zero key, all-zero block → `4EF997456198DD78`
* RSA p = 61, q = 53, e = 17 → n = 3233, d = 2753, m = 65 → c = 2790
* SHA-256(`abc`) = `BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD`

## Security note

This app is a teaching tool. Only AES-128 and Blowfish are real ciphers here (and
both are used in ECB mode with PKCS#7 padding, which is not suitable for real
data). Classical ciphers, the no-key Blowfish demo and the small-number RSA keys
are deliberately insecure.
