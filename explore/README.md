# B · Afterglow — UI exploration

A standalone, clickable prototype of one redesign direction. It does not replace or touch the real app.

- Dreams are kept with the 11.14 app's data layer (`shared/1114/storage.js`, copied unchanged) in B's own browser database, `dreamstragm-b-preview`. The app's database (`dreamstragm-local`) is never opened. Kept dreams survive a refresh; Settings → Reset preview data deletes only the preview database and brings back the fictional sample dreams. Nothing is sent anywhere.
- Voice transcript is a fixed sample. Tidy-up is rule-based (filler words removed, capitals fixed); threads are keyword matches with the matched words shown. No AI calls.
- The microphone is optional and only reads the input level to move the light; audio is never recorded.
- Petals are drawn by public rules from a dream's threads and are not interpretations. Each thread has a fixed petal shape and colour.
- "Make a picture" develops a hand-drawn demo scene inside the imprint — the same scene for every dream. The real app would use its image result.
- Sleep sounds (rain, ocean, wind, brown noise, soft pad) are generated live with Web Audio; no audio files.

## Run

```bash
cd explore
python3 -m http.server 5181 --bind 127.0.0.1
```

Open http://127.0.0.1:5181/b/ (best at a 390 × 844 phone viewport).

URL flags: `?empty=1` empty archive in a temporary in-memory store (nothing kept) · `?fail=1` first tidy-up fails · `?rm=1` reduced motion · `?theme=night` or `?theme=day` · `?hour=7` greeting for that hour · home doors default to the floating dock; `?doors=orbs`, `keepsakes` or `text` shows the other candidates (compare at `b/doors.html`). The four greeting-motion ideas are at `b/greet.html`; home uses D (floating words: they bob, part around your finger and hop when you tap).

`b/lab.html` compares the old and new petal rules and both picture shapes that were considered.

## Files

- `b/` — the prototype (`index.html`, `b.css`, `b.js`, `imprint.js` petals and picture, `sound.js` sleep sounds, `lab.html`/`lab.js` comparison page)
- `shared/demo.js` — in-memory demo data, rule-based tidy-up, simulated voice
