# Dreamstragm

English, mobile-first dream journal prototype. Uses native HTML, CSS and JavaScript with IndexedDB. A small Node server calls the OpenAI Responses API for tidy-up and the Images API for illustrations; there is no frontend framework.

## For reviewers: try it on your phone (5 minutes)

1. Open **https://dreamstragm.onrender.com** on an iPhone (Safari) or Android phone (Chrome). If the site has been idle, the first load can take up to a minute while the server wakes up.
2. Add it to the home screen: Share → **Add to Home Screen** (iPhone) or ⋮ → **Add to Home screen** (Android). It then opens full screen, like an app, and works offline after the first visit.
3. Without a code, everything works with a stand-in: tidy-up, guides, reflection cards and pictures answer in the same shape, and nothing is sent. To try the real AI, ask me for an access code and enter it in **Settings → Real AI**.
4. A short path through the app:
   - **Speak** or **Write** a dream, then keep it. It gets its own petal imprint.
   - Open it from **Archive** and tap **Interpret**: choose a guide, then tap a sentence of the dream to answer about it. End with a reflection card.
   - Tap **Make a picture** on the same dream (Watercolour, Ink or Collage). A picture is only saved when you choose **Keep this picture**.
   - **Patterns** shows counts only; **Circle** is local to the phone and its other posts are samples.
5. Settings → **Language** switches between English and 简体中文. Your own dream text is never translated.

Dreams are stored only on the phone (IndexedDB). The design story, with screenshots, is in [docs/CASE_STUDY.md](docs/CASE_STUDY.md).

## Which version is which

- `/` — **the formal app**: Direction B “Afterglow”. Its source is in `explore/b/` (shared data layer in `explore/shared/`). Dreams are kept in this browser’s IndexedDB `dreamstragm-b-preview`. Speak uses real speech recognition where there is one (see Voice input). Add `?ai=live` to use AI through the server for the tidy-up, the guide conversations, the reflection cards and pictures (each reply, card or picture is one billed OpenAI call; the server needs `OPENAI_API_KEY` and `OPENAI_MODEL` in `.env`). Without it a stand-in answers in the same shape and nothing is sent; `?fail=CODE` (or `?fail=card:CODE` for the card only, `?fail=1` for one failure) shows the error states.
  On a public host, real AI is turned on per browser in **Settings → Real AI** with an access code: the server checks it against `ACCESS_CODE` (no AI call), and every AI endpoint refuses requests without it. With `HOST` set to a public address and no `ACCESS_CODE`, the AI endpoints stay off.
  The app can be added to a phone's home screen (manifest, icons) and opens offline after one visit (`sw.js`, network first, never caches `/api/` or `/classic/`).
- `/classic/` — the earlier version, kept with all of its features. It uses its own IndexedDB `dreamstragm-local`; most of this README below describes it.
- `/explore/b/cta.html`, `avatars.html`, `patterns-layouts.html` — design comparison pages from the exploration.

## Local preview

Use Node 24+: run `pnpm install --frozen-lockfile`, then `pnpm start` and open http://localhost:5174/ . Stop the old Python preview first. The Node service serves an explicit frontend whitelist and the tidy-up, illustration and dream chat endpoints on this computer only. Environment files, server code and Git metadata are not served. The public deployment is described under "For reviewers" above.

## What works now

Dreams are saved in IndexedDB on this browser and address. Refreshing and reopening keeps saved originals, confirmed text, tags, text history, image files and reflection cards. Each dream has one stable ID; attachments keep their dream and source text version. Editing the current entry preserves the first original. Saving another image or card keeps the earlier ones.

Local Circle posts and comments also persist as independent snapshots. They are not sent to a server or other people. Tags-only posts do not include private dream text. Deleting a private dream does not remove its separately shared snapshot.

Tidy-up now calls a real server endpoint that uses the official OpenAI SDK. Without server credentials it reports a configuration error, with no demo fallback. Voice recording/transcription and relationship analysis remain demonstrations. White noise is real browser-synthesised audio. Weather is manually chosen. There is no account authentication, cloud archive or real community. Live gpt-6-luna verification passed on November 7, 2026: two fictional English/Chinese requests and one complete browser tidy-up/save/reload flow. Broader quality evaluation and physical-phone testing remain pending.

## Data management

Settings → Data & reset provides a full JSON backup, restore and confirmed deletion. Backups include private writing and attachment files; keep them private. Restore replaces this browser’s archive only after confirmation and validation (maximum 30 MB). Deleting all data stays empty after refresh; examples are seeded once only.

Markdown exports remain available for Obsidian or manual import elsewhere. Use the JSON backup for complete text history and images. Data is bound to the browser profile and origin: different ports or domains do not share an archive. Clearing browser data, closing an incognito session or device loss may remove it. Unsaved drafts and chat messages are not automatically persisted; edited records warn before leaving.

## UI

The local English Figma handoff supplies the Gaegu typography, SVG icons, door and stairs, hand-drawn voice action and Journal / Explore / Circle navigation. The pixel assistant and voice bubble are retained. Fonts are bundled locally with their SIL Open Font License. The original app’s functionality is preserved; no Claude backend was imported.

## Verification

- `node --test tests/storage.test.cjs tests/ambient.test.cjs`
- `tests/storage-browser.cjs`: actual IndexedDB persistence, refresh/reopen, immutable original, versioned attachments, local snapshots, backups, quota errors and protected startup errors.
- `tests/ui-smoke.cjs`: existing main flows and navigation.
- `tests/handoff-layout.cjs`: homepage fonts, SVGs, geometry and history scrolling.

Browser scripts require Playwright and Chromium in the test environment. `PLAYWRIGHT_MODULE` and `CHROME_PATH` can point to existing installations; these are not App runtime dependencies. Start the preview server first. Tests use fictional records in isolated browser contexts.

Implementation and limits: [Local storage](docs/LOCAL_STORAGE.md). Design measurements: [English handoff](docs/design/home-en-handoff.json).

## Interface language

Settings → Interface language switches between English and 简体中文 immediately. English remains the default; the choice is remembered locally per browser/origin. If saving the preference is blocked, switching still works for the current tab with a notice. English retains the bundled Gaegu font; Chinese uses system Chinese fonts, whose appearance varies by device.

Only explicit interface copy, accessible labels, prompts, known errors, date displays and Markdown headings are localized. User writing, stored sample entries, tag names, saved cards, posts, chat messages, IDs and backup contents stay unchanged. Language preferences are separate from the IndexedDB archive and are not included in its backup or cleared with dream data. AI output language and automatic translation are not part of this iteration.

New UI copy should use `I18n.t` / `L` and a corresponding Chinese entry in `i18n.js`; never pass arbitrary user text through the dictionary. New business values must remain stable, with a separately translated display label.

Tests: `node --test tests/i18n.test.cjs`; `tests/language-browser.cjs` checks switching/reload, unchanged database snapshot, preserved user markup/text and chat, Chinese errors and preference-write failure.

## AI tidy-up

Before a request, input is saved locally as an unfinished draft tied to the same dream ID. Review and edit the proposed text, explicitly choose tags, then confirm a new text version. The original is never overwritten. An unfinished input can be resumed from dream details after a failure or refresh. Unconfirmed model output is not automatically persisted.

Set `OPENAI_API_KEY` and `OPENAI_MODEL` only in the server environment or a Git-ignored `.env`, following the placeholder `.env.example`. Current candidate: `gpt-6-luna`, Standard service tier with reasoning effort set to none. See [configuration, costs, limitations and verification](docs/AI_TIDY.md). The server is local-only; deploying a paid API endpoint requires a separately reviewed hosting/access plan.

`pnpm test` does not call OpenAI. Browser tests use explicit test fixtures for successful AI output. Running `pnpm test:live` makes two real tidy-up requests with fictional notes.


## AI illustrations

From a saved dream, open **Explore this dream → Illustrate your dream**. The scene starts with the original dream text. Edit it, choose a style, then create one image. The selected description and style are sent to OpenAI when you generate. Save the result to attach the JPEG with its original-text version reference to the dream in IndexedDB. The result page offers JPEG download, system sharing where file sharing is supported, and a separate local Circle post preview.

The server uses `OPENAI_API_KEY` and defaults to `gpt-image-2.5-flare`. Set `OPENAI_IMAGE_MODEL` in the server environment to override it. Image requests make square 1024×1024 JPEGs at `OPENAI_IMAGE_QUALITY` (`low`, `medium` or `high`; `medium` if unset). Higher quality draws more detail and costs more per picture; change it in the server environment (in Render: Environment) without touching code.

In the formal app (B), **Make a picture** on a dream does the same when real AI is on: the scene (editable, it starts with the dream) and the style (Watercolour, Ink or Collage) go to the server, the petals keep turning while it paints, and the picture develops in the circle. Only **Keep this picture** stores it, as the dream's own picture (not a demo). Without real AI, it stays the labelled demo: the same sample scene, styled by rule. The local endpoint allows one generation at a time and six attempts in ten minutes. The [OpenAI image generation guide](https://developers.openai.com/api/docs/guides/image-generation) describes project access requirements.

## Dream conversations

Open a dream, select **Explore this dream → Explore your dream → Freud, Jung or Folklore**, and send a message. The app sends the selected original dream and current conversation to OpenAI using the existing server-side key and text model. For originals above 8,000 characters, paste the excerpt you want to discuss. Each message supports up to 1,500 characters. A conversation supports 12 replies and can be reset with **Start again**.

Chat lives in the open page, and reopening a guide or refreshing starts a new session. The fixed server prompt guides exploratory reflection and accepts the user's corrections. After at least one reply, choose **Generate reflection card** to review and edit a titled card with a dream detail, personal associations, a possible reading, its basis, a question and a dated fortune for cultural entertainment. Each guide has its own card design. Save the card to the dream or preview it as a local Circle post.

## Deploying (Render)

`render.yaml` describes the service. In Render: **New → Blueprint**, pick this repository, then fill in the three secrets when asked:

- `OPENAI_API_KEY`: a separate key for the deployment, with a monthly budget limit set in OpenAI's settings
- `OPENAI_MODEL`: e.g. `gpt-6-luna`
- `ACCESS_CODE`: the code you give interviewers for Settings → Real AI (leave empty to keep the site demo-only)
- Optional: `OPENAI_IMAGE_QUALITY` (`low` / `medium` / `high`) for pictures; `medium` if not set

Render provides `PORT` and HTTPS. The free plan sleeps after 15 idle minutes; switch to a paid instance before sharing the link if the first open must be fast.


## Voice input

Speak (`explore/b/voice.js`) uses real speech recognition where there is one: in the iPhone app, Apple's (see below); in Chrome, Edge and Safari, the browser's own, which may send the audio to its maker (the page says so). It listens in the app language. Elsewhere, or with `?voice=sim`, or after tapping "Use simulated voice", it falls back to the simulated voice, labelled as simulated. Nothing keeps the audio; the words heard are kept as the dream's transcript.

## iPhone app (`ios/`)

A small native Swift shell around the same app. Open `ios/Dreamstragm.xcodeproj` in Xcode and press Run.

- **Bundled, so it opens offline.** Each build runs `ios/copy-web.sh`, which copies `explore/b` (and the shared scripts it loads) into the app. Edit the web files, not a copy. `tests/ios.test.cjs` fails if a page loads a file the script does not copy.
- **Dreams stay on the phone**, in the app's own WebKit storage, kept between launches.
- **AI goes to the deployed server** (`DSServerURL` in `ios/Info.plist`), with the same access code as the website. The app answers `/api/…` itself and forwards it, naming the server's own origin.
- **Voice:** Speak turns speech into text with Apple's speech recognition (`ios/Dreamstragm/SpeechBridge.swift`), on the phone when it can; audio is never kept. The first time, iOS asks for Microphone and Speech Recognition. The simulator often has no microphone, so it shows "No microphone was found"; try it on a real iPhone.
- **App wording:** where the website says "this browser" or "your downloads", the app says "this iPhone" or "save or share", in both languages (`explore/b/i18n.app.js`). The app names itself in its user agent (`Dreamstragm-iOS/…`); add `?shell=ios` to see that wording in a browser.
- **Native touches:** app icon, launch colour, edge-to-edge with safe areas, backups open the share sheet, other sites open in Safari.
- **Debug self-check:** `xcrun simctl launch --console-pty booted com.leaentity.dreamstragm -DSSelfCheck YES` prints storage, bundle and server results. Add `-DSServerURL http://127.0.0.1:5182 -DSCheckCode <code>` to try a local server instead (a server without an OpenAI key answers 503, so nothing is billed).

To install on a real iPhone or share through TestFlight you need an Apple Developer account: choose your team under Signing & Capabilities, change the bundle identifier if it is taken, then **Product → Archive → Distribute App**.
