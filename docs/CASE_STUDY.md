# Dreamstragm: a dream journal for the first two minutes after waking

<!-- Draft written overnight from the project's own notes. Lines marked "edit:" need your words. -->

**What it is.** Dreamstragm is a mobile dream journal. You speak or type a dream while it is still there. The app tidies your words without losing the original, then draws the dream as a small flower of petals. Later you can look at it through a guide (Freud, Jung or Chinese folklore), make a picture, or share a fragment.

**Try it.** https://dreamstragm.onrender.com in a phone browser, or as an iPhone app built from `ios/`. It runs as a labelled demo by default. Real AI is unlocked with an access code, which I can share.
<!-- edit: say how an interviewer should ask for the code -->

**My role.** <!-- edit: e.g. "Product and interaction design, prototyping and front-end build, solo, Nov–Dec 2026. Built with AI coding assistance." -->

<p>
<img src="case-study/01-home.jpg" width="200" alt="Home screen: Sleep well, with Speak and Write">
<img src="case-study/09-night.jpg" width="200" alt="The same home screen at night">
<img src="case-study/02-dream.jpg" width="200" alt="A kept dream with its petal imprint and tags">
</p>

## The problem

Dreams fade within minutes of waking. Most journal apps ask you to do too much at exactly that moment: open a blank page, type, pick a mood. Many AI dream apps then go the other way and tell you what your dream *means*.

I wanted the opposite on both counts:

- **Capturing should take one tap, in the dark, half-asleep.**
- **Reflecting should come later. It should ask, not tell.**

## Principles

These came from early trials and stayed fixed through every version. Each one became something you can see on the screen.

1. **Capture first, tidy later.** Home has two actions: Speak and Write. Title, date and tags can wait.
2. **Your words are never overwritten.** The original is kept on its own; the tidied version is a new version beside it ("Gathered" / "Your words").
3. **Rules, not readings.** The petal imprint is drawn by public rules from the words in the dream. A drop shape means water was mentioned, nothing more. The same word always gives the same petal.
4. **Say what is real and what is a demo.** Every simulated part says so where it appears: simulated voice, the demo tidy-up, demo pictures, the "for fun" fortune line.
5. **"Saved" only when it was saved.** Confirmation appears only after the write to the device's database succeeds.
6. **Your text stays yours.** The interface is in English and Simplified Chinese. Dream text, tags and posts are never machine-translated.

## The flow

### 1. Catch it

<p>
<img src="case-study/11-speaking.jpg" width="200" alt="Speaking: the light follows the voice, the transcript appears">
<img src="case-study/10-voice-error.jpg" width="200" alt="No microphone: a plain explanation and two ways forward">
<img src="case-study/12-gathered.jpg" width="200" alt="Gathered: tidied text, with tags shown alongside the words that matched them">
</p>

- **Speaking.** The background light follows your voice, and the petals start forming as you talk. "Stuck?" prompts (Where were you? Who was there?) help when the dream runs out.
- **Private by design.** In the iPhone app, speech becomes text on the phone itself (Apple's on-device recognition); the audio is not recorded or sent. In a browser, the page tells you that your browser's own service does the listening.
- **When it can't listen**, it says why in one sentence and offers Write instead or the simulated voice. Whatever was already heard is kept.
- **Gather it** removes filler words and fixes punctuation, then suggests tags. Each tag shows the words that matched it (Doors ← "elevator"), and you choose which to keep.

### 2. Keep it

<p>
<img src="case-study/06-archive.jpg" width="200" alt="Archive: a month of petal imprints">
<img src="case-study/07-patterns.jpg" width="200" alt="Patterns: counts only, no conclusions">
</p>

- **Archive** is a field of flowers, grouped by month.
- **Patterns** shows only counts: which tags come up most, and which dreams share at least two of the same words. It never says two dreams "mean" the same thing. Dream types (nightmare, recurring, vivid, lucid) are counted only when you marked them yourself.

### 3. Look at it later

<p>
<img src="case-study/03-guides.jpg" width="200" alt="Choose a guide: Freud, Jung, Folklore">
<img src="case-study/04-guide-chat.jpg" width="200" alt="A guide asks a question built from your own words">
<img src="case-study/05-card.jpg" width="200" alt="Reflection card: dream detail, your associations, a question to keep">
</p>

<p>
<img src="case-study/13-quote.jpg" width="200" alt="Guide chat: one sentence of the dream is underlined and quoted above the answer">
<img src="case-study/14-picture.jpg" width="200" alt="A watercolour picture inside the imprint circle, marked New picture, not kept yet">
</p>

- **Guides are perspectives "inspired by" a tradition**, not impersonations. They ask about your own associations before offering any reading, and your corrections take priority.
- **Answer about one sentence.** The dream stays open above the chat, split into sentences. Tapping one quotes it above your answer, so the guide knows which part you mean. Quoted sentences stay underlined. Sending only a quote is allowed: half-awake, pointing at the strange part is often easier than describing it.
- **Guides keep details where you put them.** Early tests showed a model moving a detail onto the wrong thing (a clock that ticked became lights that ticked). The guides are now told to keep each detail attached to what the dreamer attached it to.
- **Reflection cards are built mostly from your own words**: one detail from the dream, your associations, and a question to keep. The AI may add one possible reading, which is optional and editable. The fortune line is labelled "for fun".
- **Make a picture**:
  - With real AI on, the scene you describe goes to an image model (OpenAI). The petals keep turning while it paints, and the picture develops inside the imprint circle. It is marked "Not kept yet" until you choose "Keep this picture"; "Let it go" leaves nothing behind.
  - The prompt asks for one moment from the dream as a single scene, not a comic strip of everything that happened. A picture takes about 15 seconds and is stored on the device as a small JPEG. The picture in the screenshot is a real result from the image model.
  - Without real AI, the picture is a sample scene styled by rule, and it is labelled that way.

### 4. Share a little

<p><img src="case-study/08-circle.jpg" width="200" alt="Circle: short fragments with their petals"></p>

**Circle** is a feed of short fragments. You choose words, tags only, or a picture. In this version it is local to the device; the other posts are samples.

## Decisions worth explaining

- **One flower per dream instead of an AI illustration on every entry.** Generating an image for each dream would be slow, costly, and would read as an interpretation. Petals are instant, free, consistent, and honest about what they encode. The petal library (16 families, English and Chinese words) is in `explore/PETAL_LIBRARY.md`. Its Chinese words are matched as phrases so that 上海 is not read as "sea".
- **Actions live on the dream, not in a separate Explore tab.** An earlier version had a "current dream" you had to pick first. Putting Make a picture, Interpret and Share on the dream itself removed a whole step. The cost was knowing where results go afterwards, so every result is saved back to the dream it came from. (Comparison in `explore/FLOW_COMPARISON_1114.md`.)
- **Reuse the tested data layer instead of rewriting it.** The redesign (direction B, "Afterglow") runs on the earlier version's storage. That storage already kept originals separate, versioned edits, saved drafts before every AI call, and handled multi-tab conflicts.
- **Error copy is part of the design.** Each failure says what happened and what is safe:
  - "Couldn't listen. No microphone was found."
  - "The image service declined this scene. Try describing it another way. Nothing was kept."

## How it is built

- **App.** Plain HTML, CSS and JavaScript; no framework. Dreams live in IndexedDB on the device, with JSON backup and restore.
- **Server.** A small Node server is the only thing that talks to OpenAI, for tidy-up, guides, cards and pictures. It requires an access code, rate-limits requests, and never stores dreams.
- **iPhone app.** A native Swift shell (WKWebView) bundles the web app. A small bridge connects the Speak button to Apple's on-device speech recognition.
- **Tests.** 57 automated tests (Node's test runner) cover storage, the AI endpoints with stand-in clients, voice, translations and the iOS bundle. Every AI feature was also checked with a no-cost stand-in before any paid call.

## What I would do next

- Accounts and sync, so a dream recorded on the phone appears on a laptop. Right now everything stays on one device.
- A real Circle with moderation.
- A study with people who keep dream journals, to test the "two minutes after waking" moment in the actual dark.

<!-- edit: add what you learned, and anything from the 6 Nov trial you want to mention -->
