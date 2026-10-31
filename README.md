# Office English Builder

**Learn, Practice & Speak** — a local-first Android and web app for Indian QA engineers and office professionals who want practical workplace English.

The app ships with a hand-curated 50-word starter pack, 20 office scenarios, and 13 grammar lessons. You can import your own vocabulary from Excel, CSV, TSV, or TXT while keeping Hindi meanings exactly as supplied. All learning works offline in a local SQLite database (on web, SQLite runs in the browser via WebAssembly). AI is optional and only works through a backend you control.

> **Honest scope:** progress is an estimate from your real answers, not a certified language level. Speech recognition compares recognised words only — it cannot judge pronunciation, accent, or fluency. Offline sentence feedback is rule-based and limited. AI content can be wrong and is always previewed before use.

---

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Database schema](#database-schema)
- [Folder structure](#folder-structure)
- [Getting started](#getting-started)
- [Web version](#web-version)
- [Vocabulary import](#vocabulary-import)
- [Building an Android APK](#building-an-android-apk)
- [Optional AI backend](#optional-ai-backend)
- [Tests](#tests)
- [Privacy and data](#privacy-and-data)
- [Limitations](#limitations)
- [Troubleshooting](#troubleshooting)
- [Project status](#project-status)

---

## Features

### Six tabs

| Tab | What it does |
| --- | --- |
| **Home** | Daily goal, streak, due count, weekly activity, a word to explore, quick actions. |
| **Learn** | New-word sessions, word detail, examples, favourites, collections, import, search, editing. |
| **Practice** | MCQ, fill-in-the-blanks, sentence writing, Hindi → English, English → Hindi, spaced revision, grammar, scenarios, optional AI roleplay. |
| **Speak** | Device text-to-speech, microphone practice in a development build/APK, word-match comparison, self-reported practice. |
| **Progress** | Word states, mastery estimates, weekly accuracy, streaks, recent sentences, content completion. |
| **Settings** | Light/dark/system theme, Hindi visibility, daily target, TTS speed, import/export, AI configuration, progress reset. |

### Learning modes

1. **Learn new words** — one word at a time with all examples, collocations, common mistakes, and TTS.
2. **Write a sentence** — use the target word; get limited offline corrections or optional AI review.
3. **Hindi → English** — recall the English word or phrase from the Hindi meaning.
4. **English → Hindi** — check comprehension, not just spelling.
5. **Fill in the blanks** — choose the missing word in a real office sentence.
6. **Multiple-choice quiz** — meanings, reverse meanings, collocations, and sentence gaps.
7. **Spaced revision** — SM-2-style scheduling with a recall rating; due dates change only after assessed practice.
8. **Speak** — listen to a model sentence, record, and compare the recognised transcript with the target words.

### Content

- **50 curated starter words** with Hindi meanings, definitions, part of speech, collocations, common mistakes, and three office/QA/email-meeting examples.
- **20 office scenarios** covering stand-ups, defect reports, test failures, meetings, blockers, email replies, interviews, and more.
- **13 grammar lessons** focused on patterns that commonly trouble Hindi-speaking professionals.
- **Import** from `.xlsx`, `.xls`, `.csv`, `.tsv`, `.txt`, or `.text`, plus manual entry.
- **Duplicate protection** using a normalized word key: `follow up`, `Follow-Up`, and `  follow   up  ` are the same word.
- **Hindi preservation** — imported meanings are stored exactly; the app never invents a missing meaning.
- **Collections, favourites, search, editing, examples** — all local.
- **Export** vocabulary as UTF-8 CSV (BOM included for Excel) and progress as JSON.
- **Dark mode** and adjustable TTS speed.
- **Optional AI** for examples, sentence correction, and roleplay — previewed and editable, cached locally, and fully optional.

### Starter pack vs imported words

The starter pack is explicitly labelled **curated**. Each starter word has authored examples. Imported words keep only the fields in your file; the app does not fabricate missing definitions, examples, or Hindi meanings. You can add them yourself in the app or request AI suggestions if configured.

---

## Tech stack

- **Expo SDK 58** with **React Native 0.88** and **React 19**
- **react-native-web** — the same UI runs in a browser
- **TypeScript** (strict)
- **expo-sqlite** — local SQLite, WAL mode, foreign keys, schema migrations; WebAssembly + OPFS on web
- **expo-speech** — device/browser text-to-speech
- **expo-speech-recognition** — native speech recognition on Android; Web Speech API in Chrome/Edge
- **expo-document-picker**, **expo-file-system**, **expo-sharing** — import/export
- **expo-secure-store** — optional AI bearer token
- **xlsx** — Excel parsing on device (official SheetJS 0.20.3 build, vendored in `vendor/`)
- **Vitest** — unit tests for parsing, duplicates, quiz scoring, scheduling, feedback, and sample files
- **Node 22** for the optional AI proxy and the local web preview server (no runtime dependencies)

Navigation is a small custom state-based stack with bottom tabs. It avoids a navigation dependency and keeps Android hardware-back behavior explicit.

---

## Architecture

```text
Android UI (Expo / React Native)
│
├── Screens ──────────────── components, theme, navigation
│      │
│      ├── AppProvider ───── settings + theme + DB initialization
│      └── useAsync ──────── loading / error / reload
│
├── Repositories ─────────── vocabularyRepo, progressRepo, contentRepo
│      │
│      └── expo-sqlite ───── local database (offline source of truth)
│
├── Domain logic ─────────── SRS, quiz builder/scoring, import parser,
│      │                    sentence feedback, translation/speech comparison
│      │
│      └── Vitest tests
│
├── Static content ───────── starterWords, scenarios, grammar
│
├── Native services ──────── TTS, speech recognition, document picker,
│      │                    sharing, secure store
│      │
│      └── Optional AI ───── HTTPS → your Node proxy → provider
│                              (provider key never enters the app)
│
└── Local data ───────────── SQLite + exported CSV/JSON
```

**Key principles**

- **Offline first.** No account, no cloud dependency, no login. Every core action reads and writes local SQLite.
- **Assessed progress only.** Opening a word does not make it “mastered”. Mastery changes through quiz answers, revision ratings, translation checks, sentence practice, and speech word-match results.
- **Truthful content.** Missing imported fields stay empty. AI output is marked as AI and must be reviewed before saving.
- **No provider secrets on device.** The app stores only your backend URL and an optional access token in SecureStore.
- **Graceful degradation.** If AI is off or unreachable, every AI screen shows an offline alternative or a clear error. If speech recognition is unavailable (Expo Go), listening and self-reported practice still work.

### Progress and scheduling

`word_progress` stores state (`new`, `learning`, `review`, `mastered`), ease, interval, due date, review counts, consecutive correct answers, lapses, and a mastery estimate. The scheduler is a compact SM-2 variant with clamped ease (1.3–2.8) and intervals capped at 365 days. A wrong answer resets repetitions and schedules the word for tomorrow; correct assessed answers move the due date forward. Viewing alone does not alter mastery.

---

## Database schema

SQLite schema version **1**, created in `src/db/schema.ts`. Migrations run at startup. Foreign keys are enabled and vocabulary deletion cascades to examples, progress, and collection links.

| Table | Purpose |
| --- | --- |
| `vocabulary` | Word, normalized unique key, Hindi meaning, definition, part of speech, category, formality note, collocations, common mistakes, source (`curated`/`imported`/`ai`/`user`), favourite, notes, timestamps. |
| `examples` | One row per example: word, context (`daily`/`qa`/`meeting`/`email`), English, Hindi, source, timestamp. Unique per word + English. |
| `word_progress` | Per-word state, ease, interval, due date, counts, lapses, mastery, last review. |
| `learning_events` | Every assessed activity: mode, outcome, score, local day, JSON details, timestamp. Drives streak, weekly stats, and accuracy. |
| `sentence_submissions` | Original and corrected sentence, score, issues JSON, offline/AI source, timestamp. |
| `collections` / `collection_words` | User collections and many-to-many word links. |
| `app_settings` | Key/value settings such as theme, daily target, TTS rate, AI URL, seed version. |
| `grammar_progress` | Completed lesson and score. |
| `scenario_progress` | Completed scenario. |
| `ai_cache` | Cached AI responses with expiry; clearing the cache never touches learning data. |
| `import_batches` | File name, imported/duplicate/invalid counts, timestamp. |

The database lives in the app’s private storage. Uninstalling the app removes it. On web it lives in the browser's OPFS storage; clearing site data removes it. Use **Settings → Export** for backups.

---

## Folder structure

```text
EnglishOffice/
├── App.tsx                     # app shell, tabs, stack, Android back handling
├── index.ts                    # Expo entry
├── app.json                    # Expo config (Android package, permissions, plugins)
├── eas.json                    # development / preview (APK) / production profiles
├── metro.config.js             # web WASM assets + cross-origin isolation headers
├── netlify.toml                # web build, publish dir, COOP/COEP headers
├── vercel.json                 # web build, output dir, COOP/COEP headers
├── sample-data/
│   ├── vocabulary-sample.csv   # 25 full rows with Hindi and examples
│   └── vocabulary-sample.txt   # simple word - meaning list
├── server/
│   ├── index.mjs               # optional AI proxy (/health + 3 endpoints)
│   ├── dev-web.mjs             # expo web dev server + COOP/COEP proxy
│   ├── web.mjs                 # local static server for dist-web (COOP/COEP)
│   ├── package.json
│   └── .env.example
├── vendor/
│   └── xlsx-0.20.3.tgz         # official SheetJS build (same API as npm xlsx)
└── src/
    ├── components/             # AppText, Button, Card, Chip, Screen, WordCard, …
    ├── constants.ts            # labels, daily targets, TTS rates, app constants
    ├── content/
    │   ├── starterWords.ts     # 50 curated words with full content
    │   ├── scenarios.ts        # 20 office scenarios
    │   └── grammar.ts          # 13 grammar lessons
    ├── db/
    │   ├── schema.ts           # schema + migrations
    │   ├── database.ts         # open/init SQLite
    │   ├── seed.ts             # one-time starter pack seed
    │   ├── mappers.ts          # row → domain objects
    │   ├── vocabularyRepo.ts   # CRUD, search, plans, quiz pools
    │   ├── progressRepo.ts     # events, SRS, mastery, dashboard, reset
    │   ├── contentRepo.ts      # collections, content progress, AI cache, imports
    │   └── settingsRepo.ts     # settings facade
    ├── hooks/useAsync.ts
    ├── lib/
    │   ├── csv.ts              # RFC-4180-style parser + CSV writer
    │   ├── importParser.ts     # CSV/Excel/text parsing and duplicate detection
    │   ├── normalize.ts        # keys, tokens, target-word checks
    │   ├── srs.ts              # scheduling and state transitions
    │   ├── quiz.ts             # question building and scoring
    │   ├── sentenceFeedback.ts # rule-based offline review
    │   ├── translation.ts      # transparent word-overlap comparison
    │   ├── speech.ts           # transcript word-match comparison
    │   ├── streak.ts           # streak and weekly series
    │   ├── dates.ts            # local day keys and formatting
    │   ├── webSetup.ts         # browser Alert dialogs for react-native-web
    │   ├── utils.ts
    │   └── *.test.ts           # 42 unit tests
    ├── navigation/             # route types and navigation context
    ├── screens/                # all tab and stack screens
    ├── services/
    │   ├── importService.ts    # transactional DB import
    │   ├── fileImport.ts       # document picker + CSV/Excel/text
    │   ├── exportService.ts    # CSV/JSON share sheet, browser download on web
    │   ├── ai.ts               # backend client, validation, cache
    │   ├── secrets.ts          # SecureStore token
    │   ├── speechRecognition.ts# lazy native/web speech module wrapper
    │   └── tts.ts              # expo-speech wrapper
    ├── state/AppProvider.tsx   # DB/settings bootstrap and theme preference
    ├── theme/                  # light/dark palettes and provider
    └── types.ts                # domain and navigation types
```

---

## Getting started

### Requirements

- **Node.js 22 LTS** (Node 20.19+ may work for Expo; the AI proxy requires Node 22 for `process.loadEnvFile`)
- npm
- **For web:** any modern browser — no Android SDK needed
- **For Android:** Android Studio with an emulator, or a physical device with Expo Go
- For local release builds: Android SDK and **JDK 17+**

### Install and run

```bash
npm install
npx expo start
```

Then:

- Scan the QR code with **Expo Go** on Android, or
- press `a` to open an Android emulator.

Expo Go supports the full learning app, imports, exports, TTS, and AI. **Speech recognition is a native module and is not available in Expo Go** — use a development build or the APK for microphone scoring. The Speak tab detects this and explains it instead of failing silently.

### First run

1. The database is created and the 50-word curated starter pack is seeded once.
2. Choose a daily target in **Settings** (5, 10, 15, or 20 words).
3. Tap **Learn new words** on Home.
4. Complete a quiz or revision to start scheduling and mastery.
5. Import your own list from **Settings → Import vocabulary** or the Learn tab.

### Type-check and test

```bash
npm run typecheck
npm test
```

---

## Web version

The same app runs as a static website through React Native Web. Data stays in the browser using SQLite compiled to WebAssembly (OPFS), so there is no server-side database.

### Run locally

```bash
npm install
npm run dev          # alias: npm run web
```

Open `http://localhost:8080`. This starts Expo on `8081` and proxies it through `server/dev-web.mjs`, which adds the required cross-origin headers.

To build and serve a production website:

```bash
npm run build:web      # writes dist-web/
npm run serve:web      # http://localhost:8080
```

`npm run serve:web` uses `server/web.mjs` and also sets the required cross-origin headers. Do **not** open `dist-web/index.html` through `file://` — the SQLite worker and Web Speech API need an HTTP origin.

### Why the special headers

`expo-sqlite` on web runs in a Web Worker, uses WebAssembly and `SharedArrayBuffer`. Browsers only expose `SharedArrayBuffer` to cross-origin-isolated pages, so the server must send:

```text
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

`metro.config.js` adds the same headers for `npm run web`, and the included `netlify.toml` / `vercel.json` configure them for deployment.

### Deploy

- **Netlify:** connect the repository; `netlify.toml` sets the build command, publish directory, and headers.
- **Vercel:** import the repository; `vercel.json` sets the build command, output directory, and headers.
- **Any static host:** upload `dist-web/` and configure the two headers above. GitHub Pages cannot set custom headers, so it is not suitable for this build.

### What works on web

- All six tabs, learning modes, quizzes, revision, grammar, scenarios, progress, themes, search, favourites, collections, and editing.
- Import CSV/TSV/TXT/XLSX through the browser file picker.
- Export CSV/JSON as a normal browser download.
- Text-to-speech through the browser's installed voices.
- Microphone practice in **Chrome or Edge** using the Web Speech API. Firefox may not support it; the Speak tab explains this instead of failing silently.
- Optional AI, if the backend allows your site origin in CORS (`ALLOWED_ORIGIN`).

### Web data

- The database is stored in the browser's origin-private file system (OPFS).
- Data is per browser profile and per origin: `localhost:8080` and a deployed domain keep separate databases.
- Clearing site data deletes vocabulary and progress. Export a JSON backup first.
- There is no account, server-side database, or cross-device sync.

---

## Vocabulary import

### Supported files

| Format | Extensions | Notes |
| --- | --- | --- |
| Excel | `.xlsx`, `.xls` | First sheet only. Use the first row as a header for best results. |
| CSV | `.csv` | Comma, tab, or semicolon delimiter auto-detected. Quoted fields supported. |
| TSV | `.tsv` | Tab-separated. |
| Text | `.txt`, `.text` | One word per line with a separator. |

Maximum file size: **20 MB**. Files must be UTF-8 for Hindi. CSV exports from this app include a UTF-8 BOM so Excel opens Hindi correctly.

### CSV / Excel columns

Only the **English word** column is required. Everything else is optional and never invented.

| Column | Accepted header names (examples) |
| --- | --- |
| English word | `word`, `english`, `vocabulary`, `term` |
| Hindi meaning | `hindi`, `meaning`, `hindi meaning`, `meaning in hindi`, `अर्थ`, `मतलब` |
| Definition | `definition`, `simple definition`, `english meaning` |
| Part of speech | `part of speech`, `pos`, `type` |
| Category | `category`, `group`, `topic` |
| Collocations | `collocations`, `common phrases`, `phrases` |
| Common mistakes | `common mistakes`, `mistakes`, `errors` |
| Example | `example`, `example sentence`, `english example` |
| Example Hindi | `example hindi`, `hindi example`, `sentence hindi` |
| Context | `context` (`daily`, `qa`, `meeting`, `email`; unknown values become `daily`) |

- If no header is recognised, column 1 is the word and column 2 is the Hindi meaning.
- Multiple collocations/mistakes: separate with `|`, `;`, or a newline inside a quoted cell.
- Only **one example per row** is imported. Add more examples in the app.
- Duplicate words inside the file are removed; the first occurrence wins.
- Duplicate words already in the database are skipped. If the existing word has no Hindi meaning and the file supplies one, it is filled. Existing meanings and examples are never overwritten.
- Invalid rows (missing/too-short English word, no usable letters) are counted and shown; they do not block the rest of the import.

### Plain text

Lines can use these separators (first match wins): tab, `|`, ` - `, ` = `, `: `, comma.

```text
# Comments and blank lines are ignored
sign off - अंतिम स्वीकृति देना
rollback | वापस पिछली स्थिति में लाना
1. hotfix - तुरंत किया गया छोटा सुधार
```

### Try the included samples

Import either file from **Settings → Import vocabulary**:

- `sample-data/vocabulary-sample.csv` — 25 rows with definitions, collocations, examples, Hindi translations, and contexts.
- `sample-data/vocabulary-sample.txt` — a short plain-text alternative.

Importing both is safe: overlapping words are reported as duplicates and not added twice.

---

## Building an Android APK

`app.json` intentionally has an empty `extra.eas` object. Run `eas init` once to link the project; it writes the real `projectId`. Do not commit a placeholder ID.

### Option A — EAS Build (recommended)

```bash
npm install -g eas-cli
eas login
eas init                       # creates/links the EAS project and writes projectId
eas build --platform android --profile preview
```

The `preview` profile produces an installable **APK** for internal distribution. The `production` profile produces an **AAB** for Google Play. Download the APK from the build page or the link printed by EAS, then install it on the device.

For a development build with the dev client:

```bash
eas build --platform android --profile development
```

### Option B — local release build

```bash
npx expo prebuild --platform android
cd android
./gradlew assembleRelease
```

APK output:

```text
android/app/build/outputs/apk/release/app-release.apk
```

For a debug build installed directly to a connected device:

```bash
npx expo run:android
```

**Notes**

- The first native build generates the `android/` folder; it is gitignored.
- `expo-speech-recognition` requires a native build. Expo Go cannot load it.
- Release signing: configure a keystore in `android/app/build.gradle` for a locally signed release, or let EAS manage credentials.
- Change `android.package` and the iOS bundle ID in `app.json` before publishing under your own name.
- App icons and splash images currently use the default Expo template assets. Replace the files in `assets/` with branded artwork before release.

---

## Optional AI backend

The app is fully usable with AI off. There is **no provider API key in the app**. The included Node proxy keeps the key server-side.

### Endpoints

| Endpoint | Purpose |
| --- | --- |
| `GET /health` | Reports whether the key is configured. Requires the bearer token when `APP_TOKEN` is set. |
| `POST /api/generate-examples` | Definition, part of speech, formality note, collocations, mistakes, and examples for a word. |
| `POST /api/correct-sentence` | Corrected sentence, score, issues, positives, explanation. |
| `POST /api/conversation` | Short roleplay reply for a scenario. |

The proxy has a 200 KB body limit, a 45-second provider timeout, a 30-request/10-minute per-IP rate limit, and no response caching (the app caches successful AI results locally).

### Run locally

```bash
cd server
cp .env.example .env
# edit .env: AI_API_KEY, AI_MODEL, optional APP_TOKEN
npm start
```

Test:

```bash
curl http://localhost:8787/health
# if APP_TOKEN is set:
curl -H "Authorization: Bearer YOUR_TOKEN" http://localhost:8787/health
```

### Connect the app

1. Deploy the proxy over **HTTPS** (Railway, Render, Fly.io, a VPS, etc.).
2. In the app: **Settings → Optional AI**.
3. Enter the backend URL, enable AI, and optionally enter the same `APP_TOKEN`.
4. Tap **Test**.
5. Open a word → **AI examples** to preview suggestions. Nothing is saved until you accept/edit them.

Android blocks cleartext HTTP by default in release builds. Use HTTPS, or explicitly configure a development network-security policy if you must test over local HTTP.

### Provider compatibility

Any OpenAI-compatible `/chat/completions` endpoint should work. Set `AI_BASE_URL` and `AI_MODEL` accordingly. The proxy expects a JSON response in the standard `choices[0].message.content` shape and extracts a JSON object from it.

### Without AI

- Offline sentence feedback uses a fixed rule set and is labelled limited.
- Grammar lessons, scenarios, quizzes, revision, speaking word-match, and all progress work normally.
- No content leaves the device unless you explicitly use an AI feature.

---

## Tests

```bash
npm test
```

Current suite: **42 tests in 5 files**, covering:

- CSV quoting, headers, headerless files, Hindi preservation, invalid rows
- Plain-text separators, comments, numbered lists, missing meanings
- Duplicate detection in-file and against existing words
- Quiz building, answer validity, option uniqueness, fill-in-the-blanks, scoring
- SM-2 scheduling, lapse reset, ease/interval clamps, state transitions
- Offline sentence corrections, target-word detection, scoring, disclaimers
- The included CSV/TXT sample files

`npm run typecheck` runs the strict TypeScript check.

---

## Privacy and data

- **No account, analytics, ads, or cloud sync.**
- Vocabulary, examples, progress, and settings live in local SQLite (browser OPFS on web).
- The optional AI access token is stored with `expo-secure-store` (local storage on web), not in SQLite or exports.
- When AI is used, only the relevant word/sentence/scenario text is sent to the backend URL you configure.
- CSV/JSON exports are written to the app cache and passed to Android’s share sheet; on web they are normal browser downloads.
- Uninstalling the app, clearing app data, or clearing site data deletes the database.
- **Settings → Reset learning progress** deletes events, sentence submissions, content completion, and mastery, but keeps vocabulary, examples, and collections.
- AI output is untrusted content: review it before saving or learning from it.

---

## Limitations

Be aware of what the app intentionally does **not** claim:

- **Speech recognition is not pronunciation scoring.** It compares recognised words with the target sentence. Accent, pronunciation quality, and fluency are not measured. Recognition depends on the device/browser, speech service, microphone, and network.
- **Web microphone practice needs Chrome or Edge.** The Web Speech API is not available in every browser, and it requires HTTPS or `localhost`. Firefox may fall back to listening-only mode.
- **Web data is tied to one browser and origin.** There is no cross-device sync and no server-side database.
- **Offline sentence feedback is limited.** It catches a curated set of common patterns and tone issues; it is not a full grammar engine. AI feedback is optional and can also be wrong.
- **Translation scoring is word overlap, not meaning.** A valid paraphrase can score low. The model answer is shown so you can judge meaning yourself.
- **Mastery is an estimate**, not a CEFR level or certificate. It is based on assessed activity in this app.
- **The starter pack is curated, not a dictionary.** It focuses on office and QA usage. Imported words only contain what you provide.
- **TTS quality depends on the English voice installed on the device or in the browser.** The app does not provide its own voice model.
- **Excel import reads the first sheet only.** Save other sheets separately.
- **No cloud backup or multi-device sync.** Export JSON/CSV for backup.
- **Android and modern browsers are supported.** iOS configuration is present but not tested. Web builds require the cross-origin isolation headers described above.
- **AI features require network access and a deployed backend.** The app remains usable without them.

---

## Troubleshooting

### `Speech recognition needs a development build`

Expected in **Expo Go**. The native module is not included there. Build the APK or a development build. Listening with TTS and self-reported practice still work in Expo Go. This message does not apply to the web build, which uses the browser's speech API.

### Web build stays on “Preparing your vocabulary”

The page is not cross-origin isolated, so `SharedArrayBuffer` is unavailable. Serve the files with `npm run serve:web` or configure these headers on your host:

```text
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

Opening `dist-web/index.html` directly through `file://` also fails for this reason.

### Web build shows no speech recognition

Use **Chrome or Edge** on `https://` or `http://localhost`. Other browsers may not implement the Web Speech API. TTS and self-reported practice still work.

### Web import/export does nothing

- Import uses the browser file picker; make sure the file is one of `.xlsx`, `.xls`, `.csv`, `.tsv`, `.txt`, or `.text`.
- Export triggers a normal download. Check the browser's download permission/blocked-download indicator.
- Excel files larger than 20 MB are rejected on every platform.

### Web data disappeared after deploying

Web data is keyed by origin. Data saved on `localhost` is not visible on your deployed domain, and vice versa. Use **Settings → Export** to move a backup between origins.

### AI works on Android but not on the web build

Browsers enforce CORS. Set `ALLOWED_ORIGIN` on the AI proxy to your web origin (for example `https://your-site.netlify.app`) and redeploy the proxy. `ALLOWED_ORIGIN=*` also works for personal testing.

### Hindi appears as `????` in Excel

- Import files must be UTF-8. In Excel, use **Save As → CSV UTF-8 (Comma delimited)**.
- Exports from this app include a UTF-8 BOM; if Excel still misreads them, use **Data → From Text/CSV** and select UTF-8.

### Imported words are missing

- Check the header row. At minimum, the first column must be the English word.
- Words already in the database are **duplicates** and are skipped by design.
- `follow up`, `Follow-Up`, and `followup` normalize differently only when spacing/hyphens differ; the first two are treated as the same word.
- Rows shorter than two letters and rows with no letters are rejected.
- If the file has no recognisable header, column 1 is the word and column 2 is Hindi.

### `eas build` says the project is not configured

Run `eas init` in the project root. This writes the real `projectId` into `app.json`. The repository deliberately does not ship a fake one.

### Local Android build fails

- Install Android Studio, the Android SDK, and JDK 17+.
- Set `ANDROID_HOME` and `JAVA_HOME`.
- Run `npx expo prebuild --clean --platform android` if native folders are stale.
- Check that `android/local.properties` points to your SDK.

### AI test fails

- Use an `https://` URL in a release build.
- Confirm `/health` works from the same network.
- If `APP_TOKEN` is set on the server, enter the same token in the app.
- Check the provider key, model name, and base URL in `server/.env`.
- The proxy returns generic messages for provider failures; check the server console for details.

### Database or UI looks stale after an update

- Stop Metro and run `npx expo start -c`.
- Rebuild the native app after adding/removing native modules.
- Schema version 1 has no destructive migrations; clearing app data resets everything, so export first.

### Nothing is due for revision

Due words appear after assessed practice (quizzes, revision ratings, translation checks, sentence/speech results). Simply opening a word does not schedule it. Use **Practice → Multiple-choice quiz** to create real review data.

### Progress looks wrong after testing

Use **Settings → Reset learning progress**. Vocabulary and examples remain.

---

## Project status

### Implemented

- [x] Expo + TypeScript Android app scaffold and custom navigation
- [x] SQLite schema, migrations, seed, repositories
- [x] 50 curated words, 20 scenarios, 13 grammar lessons
- [x] Import from Excel/CSV/TSV/TXT with duplicate protection and Hindi preservation
- [x] Manual word/example editing, search, favourites, collections
- [x] All eight learning modes plus grammar/scenarios
- [x] SM-2-style revision scheduling and assessed mastery
- [x] Dashboard, weekly stats, streak, progress screens
- [x] TTS, speech recognition (native build), self-reported speaking practice
- [x] Browser build via React Native Web (SQLite WASM/OPFS, imports, downloads, browser TTS/speech)
- [x] CSV/JSON export and progress reset
- [x] Optional secure AI proxy, editable AI previews, local cache
- [x] Light/dark/system theme
- [x] 42 unit tests and strict type-check
- [x] Sample data and this documentation

### Before publishing

- [ ] Replace default Expo icons/splash with branded assets
- [ ] Set your own Android package / iOS bundle identifier
- [ ] Run `eas init` and configure signing
- [ ] Test on at least one low-end physical Android device
- [ ] Deploy `dist-web/` with COOP/COEP headers and set `ALLOWED_ORIGIN` on the AI proxy
- [ ] Review the privacy policy and AI provider terms if distributing publicly

---

Built for practical workplace English. Your vocabulary stays on your device.
