# B · Afterglow — UI exploration

A standalone, clickable prototype of one redesign direction. It does not replace or touch the real app.

- Fictional demo data only; nothing is stored or sent. Refresh resets everything.
- Voice transcript is a fixed sample. Tidy-up is rule-based (filler words removed, capitals fixed); threads are keyword matches with the matched words shown. No AI calls.
- The microphone is optional and only reads the input level to move the light; audio is never recorded.
- Imprints are drawn by rule from the text and are not interpretations.

## Run

```bash
cd explore
python3 -m http.server 5180
```

Open http://localhost:5180/b/ (best at a 390 × 844 phone viewport).

URL flags: `?empty=1` empty archive · `?fail=1` first tidy-up fails · `?rm=1` reduced motion.

## Files

- `b/` — the prototype (`index.html`, `b.css`, `b.js`)
- `shared/demo.js` — in-memory demo data, rule-based tidy-up, simulated voice
