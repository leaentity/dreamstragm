/* Dreamstragm · design exploration — shared demo data and logic.
   In-memory only: no IndexedDB, no network, no AI. Refreshing restores the demo start state.
   URL flags: ?empty=1 (empty archive) · ?fail=1 (first tidy-up fails) · ?rm=1 (reduced motion) */
(function () {
  'use strict';
  const P = new URLSearchParams(location.search);
  const reduced = P.get('rm') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.toggle('rm', reduced);

  const DAY = 864e5;
  const iso = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const today = iso(Date.now());
  const ago = n => iso(Date.now() - n * DAY);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* Fictional dreams — identical in all three directions. */
  const SEED = [
    { id: 'd1', date: ago(1), title: 'The library with a tide', original: "i was in a library but the floor was wet sand, and the tide came in between the shelves. um I kept moving books higher. a woman I didn't know handed me a key and said it was for the top shelf. when I climbed up, the shelf was a window looking at my old school." },
    { id: 'd2', date: ago(2), title: "The train that didn't stop", original: "on a night train with my brother, every station had the same name. we tried to get off but the doors opened onto another carriage. like, someone was selling oranges. I wasn't scared, more curious. I wrote the station name on my hand but it washed off." },
    { id: 'd3', date: ago(4), title: '', original: "flying low over a city made of paper. uh I could only stay up if I kept humming. I lost the tune and landed on a roof where my cat was waiting." },
    { id: 'd4', date: ago(6), title: 'The extra room', original: "found a door in my apartment behind the fridge. inside there was a room with green carpet and a piano nobody could play. my mom said it had always been there. I felt relieved, like I finally had space." },
    { id: 'd5', date: ago(9), title: 'Exam in the pool', original: "I was sitting an exam underwater. everyone else could breathe. um the questions were about colours I had never seen. I handed in a blank page and the teacher gave it an A." },
    { id: 'd6', date: ago(12), title: 'Snow inside the bus', original: "it was snowing inside the bus but nobody mentioned it. my friend Lina was driving and singing. we passed my grandmother's house, but it was a lighthouse now." }
  ];

  /* What the simulated voice recording "hears". */
  const SAMPLE = "um okay so I was in a hotel lobby, and the elevator only went sideways. like, it moved through the walls into other people's rooms. my sister was there, I think, and she kept saying we're late for the boat. uh the carpet was water but you could walk on it. I woke up when the elevator doors opened onto a beach.";
  const sampleWords = SAMPLE.split(' ');

  /* Themes are plain keyword matches, shown with the words that matched. Nothing is inferred. */
  const THEMES = {
    Water: ['water', 'sea', 'tide', 'pool', 'rain', 'wet', 'boat', 'beach', 'underwater', 'swim'],
    Rooms: ['house', 'room', 'rooms', 'apartment', 'home', 'hotel', 'lobby', 'library', 'lighthouse'],
    Doors: ['door', 'doors', 'elevator', 'window', 'gate'],
    School: ['school', 'exam', 'teacher', 'class'],
    Travel: ['train', 'bus', 'boat', 'station', 'carriage', 'road'],
    Family: ['mom', 'mother', 'dad', 'father', 'brother', 'sister', 'grandmother', 'grandfather'],
    Flight: ['flying', 'fly', 'flew', 'float'],
    Animals: ['cat', 'dog', 'bird', 'fish']
  };
  const wordSet = t => new Set((t.toLowerCase().match(/[a-z']+/g) || []).map(w => w.replace(/'s$/, '')));
  function themeHits(text) {
    const w = wordSet(text), out = {};
    for (const k in THEMES) { const h = THEMES[k].filter(x => w.has(x)); if (h.length) out[k] = h; }
    return out;
  }
  const themes = text => Object.keys(themeHits(text));

  /* Rule-based "tidy-up": removes filler words, fixes capitals and punctuation. No AI. */
  const FILL = /\b(?:um+|uh+|okay so|you know)\b,?\s*|\blike,\s*/gi;
  function tidy(raw) {
    const removed = (raw.match(FILL) || []).map(s => s.trim().replace(/,$/, '').toLowerCase());
    const t = raw.replace(FILL, '').replace(/\s+/g, ' ').replace(/\s+([,.!?])/g, '$1').trim();
    const sentences = t.split(/(?<=[.!?])\s+/).filter(Boolean).map(x => {
      x = x.replace(/\bi\b/g, 'I').replace(/,?\s+(?:and|but|so|then)$/i, '');
      x = x[0].toUpperCase() + x.slice(1);
      return /[.!?]$/.test(x) ? x : x + '.';
    });
    return { sentences, text: sentences.join(' '), removed, hits: themeHits(raw) };
  }
  const markFillers = raw => esc(raw).replace(FILL, m => `<del>${m}</del>`);
  const words = t => (String(t).trim().match(/\S+/g) || []).length;
  const fragments = raw => raw.split(/[,.]\s*/).map(s => s.trim()).filter(s => s.length > 2);

  const dreams = P.get('empty') === '1' ? [] : SEED.map(d => ({ ...d, tags: themes(d.original) }));
  const sortDreams = () => dreams.sort((a, b) => b.date.localeCompare(a.date) || (b.savedAt || 0) - (a.savedAt || 0));

  /* Session: current draft survives view changes inside one prototype; refresh resets everything. */
  const session = { draft: null, failedOnce: false };
  function newDraft(mode) {
    session.draft = { id: 'n' + Date.now(), date: today, title: '', text: '', mode, chosen: [], secs: 0, wordIdx: 0 };
    return session.draft;
  }
  function runTidy(text) {
    return new Promise((resolve, reject) => setTimeout(() => {
      if (words(text) < 4) return reject({ code: 'empty' });
      if (P.get('fail') === '1' && !session.failedOnce) { session.failedOnce = true; return reject({ code: 'unreachable' }); }
      resolve(tidy(text));
    }, 2400));
  }
  function save() {
    const d = session.draft;
    const dream = { id: d.id, date: d.date, title: d.title.trim(), original: d.text.trim(), tags: d.chosen.slice(), savedAt: Date.now() };
    dreams.push(dream); sortDreams();
    session.draft = null;
    return dream;
  }
  const byId = id => dreams.find(d => d.id === id);
  const neighbours = id => { const i = dreams.findIndex(d => d.id === id); return { i, older: dreams[i + 1], newer: dreams[i - 1] }; };

  /* Rule-based visuals: seeded only by the text, never claimed to "understand" it. */
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  /* Voice level: microphone level only (never recorded or sent), or a simulated speech-like signal. */
  class Signal {
    constructor() { this.on = false; this.v = 0; this.mode = 'sim'; this.note = ''; }
    async start(useMic) {
      this.mode = 'sim'; this.note = '';
      if (useMic && navigator.mediaDevices?.getUserMedia) {
        try {
          this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          this.ctx = new (window.AudioContext || window.webkitAudioContext)();
          this.an = this.ctx.createAnalyser(); this.an.fftSize = 512;
          this.ctx.createMediaStreamSource(this.stream).connect(this.an);
          this.buf = new Uint8Array(this.an.fftSize); this.mode = 'mic';
        } catch (e) { this.note = 'Microphone unavailable — using simulated signal'; }
      }
      this.t0 = performance.now(); this.on = true; return this.mode;
    }
    elapsed() { return this.on ? (performance.now() - this.t0) / 1000 : 0; }
    level() {
      let target = 0;
      if (this.on && this.mode === 'mic') {
        this.an.getByteTimeDomainData(this.buf); let s = 0;
        for (const b of this.buf) { const x = (b - 128) / 128; s += x * x; }
        target = Math.min(1, Math.sqrt(s / this.buf.length) * 5);
      } else if (this.on) {
        const t = this.elapsed();
        const syll = Math.max(0, Math.sin(t * 9.3) * Math.sin(t * 2.3 + 1));
        const phrase = (Math.sin(t * 0.9) + 1) / 2 > 0.22 ? 1 : 0.12;
        target = 0.1 + 0.75 * syll * phrase + Math.random() * 0.08;
      }
      this.v += (target - this.v) * 0.25; return this.v;
    }
    stop() { this.on = false; this.stream?.getTracks().forEach(t => t.stop()); this.ctx?.close(); this.stream = this.ctx = this.an = null; }
  }

  /* Recording session helper: reveals the simulated transcript while the signal runs. */
  const WPS = 2.6;
  function liveText(d, sig) {
    const n = Math.min(sampleWords.length, d.wordIdx + Math.floor(sig.elapsed() * WPS));
    const added = sampleWords.slice(d.wordIdx, n);
    return { n, added, text: (d.textBase ? d.textBase + ' ' : '') + added.join(' '), secs: d.secs + sig.elapsed() };
  }
  function beginRec(d) { d.textBase = d.text.trim(); }
  function endRec(d, sig) { const r = liveText(d, sig); d.text = r.text.trim(); d.wordIdx = r.n; d.secs = r.secs; sig.stop(); }

  const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const fmt = (d, o) => parse(d).toLocaleDateString(window.I18n?.intl?.() || 'en-GB', o);

  window.DS = {
    reduced, today, parse, iso, esc, fmt, mmss, dreams, byId, neighbours, sortDreams,
    THEMES, themeHits, themes, tidy, markFillers, words, fragments, hash, rng,
    session, newDraft, runTidy, save, Signal, liveText, beginRec, endRec, sampleWords,
    useMic: false
  };
})();
