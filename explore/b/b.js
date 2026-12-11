/* B · Afterglow — one living light field that listens, gathers, and condenses into an imprint.
   Demo flags: ?empty=1 ?fail=1 ?rm=1 · ?theme=night|day · ?hour=0-23 (greeting time). */
(() => {
  'use strict';
  const D = DS, esc = D.esc, S = D.session, sig = new D.Signal(), I = Imprint, P = new URLSearchParams(location.search);
  /* Real voice (voice.js) where the phone or browser can turn speech into text; otherwise, or by choice,
     the simulated voice. voiceErr says why listening stopped, until the next try. */
  const V = window.BVoice;
  let simVoice = !V.kind, voiceErr = '', voiceT0 = 0;
  const realVoice = () => !simVoice && !!V.kind;
  const app = document.getElementById('app'), sheetEl = document.getElementById('sheet'), cv = document.getElementById('field');
  let view = 'home', curId = null, tab = 'gathered', rtab = 'gathered', rec = 'stopped', review = { state: 'processing' }, cue = '', token = 0, liveTimer = null;
  let cueHold = 0, sheetKind = '', pthread = '', pstyle = 'Watercolour', cueIdx = 0, autoCues = 0;
  const painting = new Set();
  /* Pictures that have developed but are not kept yet, by dream: { style, scene }. Nothing is saved until Keep. */
  const picDrafts = new Map();
  const CUES = ['Where were you?', 'Who was there?', 'What colour was it?', 'What could you hear?', 'How did it end?'];
  const STARTERS = { 'Where were you?': 'I was in ', 'Who was there?': 'There was ', 'What colour was it?': 'The colour was ', 'What could you hear?': 'I could hear ', 'How did it end?': 'It ended when ' };
  const STYLES = ['Watercolour', 'Ink', 'Collage'];

  /* Fictional Circle posts (kept in the preview store, see store.js) — names match the current app's sample neighbours. */
  const POSTS = BStore.neighbours.map(p => ({ ...p, original: p.text }));
  const NEIGHBOUR_NAMES = ['Floyd', 'Diana', 'Hazel', 'Andy'];
  /* Mentions of the sample neighbours are shown in bold. Text is escaped first. */
  const atify = html => html.replace(/@(Floyd|Diana|Hazel|Andy)\b/g, '<b class="at">@$1</b>');

  /* ---------- Day / night ---------- */
  const themeMeta = document.querySelector('meta[name=theme-color]');
  let night = P.get('theme') ? P.get('theme') === 'night' : matchMedia('(prefers-color-scheme: dark)').matches;
  function applyTheme() {
    document.documentElement.classList.toggle('night', night);
    if (themeMeta) themeMeta.content = night ? '#15101d' : '#f6efe4';
  }
  applyTheme();

  /* ---------- Icons ---------- */
  const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const ICON = {
    settings: svg('<path d="M4 7h9M17 7h3M4 17h4M12 17h8"/><circle cx="15" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>'),
    note: svg('<path d="M9 17.5V6l10-2v11.5"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="15.5" r="2.5"/>'),
    moon: svg('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'),
    sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>'),
    picture: svg('<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M20.5 16.5l-5-5-8.5 7.5"/>'),
    interpret: svg('<path d="M4.5 6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H10l-4.5 3.5v-3.5h0a2 2 0 0 1-1-1.7z"/><path d="M12 7.5v4M10 9.5h4"/>'),
    share: svg('<path d="M12 14.5V4M7.5 8.5 12 4l4.5 4.5"/><path d="M5 12.5V18a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 18v-5.5"/>'),
    pencil: svg('<path d="M14.5 5.5l4 4L9 19H5v-4z"/>'),
    mic: svg('<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M6 11.5a6 6 0 0 0 12 0M12 17.5v3"/>')
  };

  /* ---------- The field: the one core dynamic effect ---------- */
  const field = {
    ctx: cv.getContext('2d'), mode: 'idle', center: { x: .62, y: .5 }, spread: .3, ptr: null, kick: 0,
    clock: 0, speed: 1, last: 0, quietFor: 0, prevLvl: 0, lastRipple: 0,
    blobs: ['#ff7f66', '#8f6cf0', '#ffb08a', '#c4a2ff', '#ff9ec4', '#7454e6', '#ffc9a8'].map((c, i) => ({ c, ph: i * 1.7, sp: .55 + i * .12, x: .5 + Math.cos(i) * .2, y: .5 + Math.sin(i) * .2, r: .2 + (i % 3) * .05 })),
    resize() { const r = cv.getBoundingClientRect(); cv.width = Math.max(1, r.width * .5); cv.height = Math.max(1, r.height * .5); if (D.reduced) this.draw(); },
    set(mode, center, spread) { this.mode = mode; if (center) this.center = center; if (spread) this.spread = spread; document.body.classList.toggle('grey', mode === 'grey'); if (D.reduced) this.still(); },
    still() { for (let k = 0; k < 90; k++) this.step(4000 + k * 16, true); this.draw(); this.after?.(performance.now()); },
    /* While listening: every syllable swells the light, a phrase starting sends out a ripple,
       and in a pause the light slows down and breathes, as if waiting for you. */
    step(t, quiet) {
      const dt = this.last ? Math.min(64, Math.max(0, t - this.last)) : 16; this.last = t;
      const listening = this.mode === 'listen' && !quiet;
      const lvl = listening ? (V.on ? V.level() : sig.level()) : 0;
      const gather = this.mode === 'gather' || this.mode === 'condense';
      if (listening) {
        const wasQuiet = this.quietFor;
        this.quietFor = lvl > .28 ? 0 : this.quietFor + dt;
        if (lvl > .45 && this.prevLvl <= .45 && t - this.lastRipple > 900) { this.lastRipple = t; ripple(); if (wasQuiet > 350) this.kick = Math.max(this.kick, .6); }
        this.prevLvl = lvl;
      } else this.quietFor = 0;
      const resting = listening && this.quietFor > 1200;
      this.speed += ((!listening ? 1 : resting ? .3 : lvl > .28 ? 1.35 : .8) - this.speed) * .05;
      this.clock += dt * this.speed;
      const c = this.clock, breathe = resting ? 1 + .08 * Math.sin(t * .0017) : 1;
      for (const b of this.blobs) {
        const sp = gather ? .06 : this.spread * (1 + lvl * .35);
        const tx = this.center.x + sp * Math.cos(c * b.sp * .00035 + b.ph) * (gather ? 1 : 1.15);
        const ty = this.center.y + sp * Math.sin(c * b.sp * .00028 + b.ph * 1.3) * .8;
        b.x += (tx - b.x) * (gather ? .045 : .03); b.y += (ty - b.y) * (gather ? .045 : .03);
        if (this.ptr && !quiet) {
          const dx = b.x - this.ptr.x, dy = b.y - this.ptr.y, d = Math.hypot(dx, dy) || .001;
          if (d < .3) { const f = (.3 - d) * .22; b.x += dx / d * f; b.y += dy / d * f; }
        }
        const target = (this.mode === 'condense' ? .09 : gather ? .14 : b.r) * (1 + lvl * 1.1 + this.kick * .4) * breathe;
        b.rr = (b.rr ?? target) + (target - (b.rr ?? target)) * .08;
      }
      this.kick *= .92;
    },
    draw() {
      const { ctx } = this, W = cv.width, H = cv.height, m = Math.min(W, H) * 1.5;
      ctx.clearRect(0, 0, W, H);
      for (const b of this.blobs) {
        const x = b.x * W, y = b.y * H, r = Math.max(2, (b.rr || b.r) * m);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, b.c + 'dd'); g.addColorStop(.55, b.c + '66'); g.addColorStop(1, b.c + '00');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      }
    },
    loop() { const f = t => { if (!document.hidden) { this.step(t); this.draw(); this.after?.(t); } else this.last = 0; requestAnimationFrame(f); }; requestAnimationFrame(f); },
    /* A thread heard in your words drifts in as a light of its own colour. */
    addThread(color) {
      const extra = this.blobs.filter(b => b.extra);
      if (extra.length >= 5) this.blobs.splice(this.blobs.indexOf(extra[0]), 1);
      const side = Math.random() < .5 ? -.15 : 1.15;
      this.blobs.push({ c: color, extra: true, ph: Math.random() * 6, sp: .6 + Math.random() * .5, x: side, y: .2 + Math.random() * .5, r: .17, rr: .02 });
      this.kick = 1; if (D.reduced) this.still();
    },
    clearThreads() { this.blobs = this.blobs.filter(b => !b.extra); },
    touch(e, down) {
      const r = cv.getBoundingClientRect();
      this.ptr = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
      if (down) this.kick = 1;
      if (D.reduced) this.still();
    }
  };
  field.resize(); addEventListener('resize', () => { field.resize(); if (D.reduced) field.still(); });
  if (D.reduced) field.still(); else field.loop();

  function bindStage() {
    const st = document.getElementById('stage'); if (!st) return;
    st.addEventListener('pointerdown', e => { field.touch(e, true); greet.tap(e); });
    /* On home, a tap on the date or the words sends a ring too. */
    document.querySelectorAll('.v-home .dateline,.v-home .q,.v-home .sub').forEach(el => el.addEventListener('pointerdown', e => { greet.tap(e); field.kick = Math.max(field.kick, .5); }));
    st.addEventListener('pointermove', e => field.touch(e));
    st.addEventListener('pointerleave', () => field.ptr = null);
    st.addEventListener('pointerup', () => setTimeout(() => field.ptr = null, 400));
  }

  /* A thin ring that spreads from the centre of the light. */
  function ripple(color) {
    if (D.reduced || view !== 'record') return;
    const r = cv.getBoundingClientRect(), el = document.createElement('span');
    el.className = 'ripple'; if (color) el.style.setProperty('--rc', color);
    el.style.left = r.left + field.center.x * r.width + 'px'; el.style.top = r.top + field.center.y * r.height + 'px';
    el.addEventListener('animationend', () => el.remove()); document.body.append(el);
  }

  /* Petals grow while you speak or write: each new thread adds its colour to the light,
     names itself for a moment, and the small imprint in the corner gains petals. */
  let liveKey = '';
  function growPetals(text, initial) {
    const hits = D.themeHits(text), th = Object.keys(hits), sentences = D.tidy(text || ' ').sentences.length;
    const key = th.join(',') + '|' + Math.min(10, sentences) + '|' + (D.words(text) >= 40);
    if (key === liveKey && !initial) return;
    const before = liveKey ? liveKey.split('|')[0].split(',').filter(Boolean) : [];
    liveKey = key;
    if (!initial) th.filter(k => !before.includes(k)).forEach((k, i) => setTimeout(() => {
      field.addThread(I.THREAD[k].c); ripple(I.THREAD[k].c);
      const st = document.getElementById('tlabels'); if (!st || D.reduced) return;
      const lab = document.createElement('span'); lab.className = 'tlabel'; lab.innerHTML = `${I.swatch(k)}${k}`;
      lab.addEventListener('animationend', () => lab.remove()); st.append(lab);
    }, i * 500));
    const el = document.getElementById('livep');
    if (el) el.innerHTML = text.trim() ? `${I.petals({ original: text, tags: th, seed: S.draft.id }, 'pvl grow')}<span>${th.length ? 'Your petals' : ''}</span>` : '';
  }

  const short = d => D.fmt(d, { weekday: 'short', day: 'numeric' });
  const long = d => D.fmt(d, { weekday: 'long', day: 'numeric', month: 'long' });
  const threadChips = (tags, kinds = {}) => tags.length ? `<div class="chips">${tags.map(x => D.THEMES[x] ? `<span class="chip">${I.swatch(x)}${esc(x)}</span>` : `<span class="chip x">${I.swatch(x, 'sw', kinds[x] || '')}<span translate="no">${esc(x)}</span><small>${esc(kinds[x] === 'place' ? 'place' : kinds[x] === 'person' ? 'person' : 'thing')}</small></span>`).join('')}</div>` : '';
  function threadCounts() {
    const c = {}; D.dreams.forEach(x => I.threadsOf(x).forEach(t => c[t] = (c[t] || 0) + 1));
    return Object.entries(c).sort((a, b) => b[1] - a[1]);
  }

  /* ---------- Greeting: changes with the time of day; letters wake from a blur ---------- */
  const hour = P.has('hour') ? Number(P.get('hour')) : new Date().getHours();
  function greeting() {
    /* Translated before it is split into letters, since each letter is its own element. */
    const g = hour >= 4 && hour < 11 ? ['Welcome back.', 'Where did you go last night?'] : hour >= 11 && hour < 18 ? ['Hello again.', 'Remember anything from last night?']
      : hour >= 18 && hour < 22 ? ['Evening.', 'Put on something soft and let the day go.'] : ['Sleep well.', 'If a dream wakes you, tell it here.'];
    return g.map(x => I18n.t(x));
  }
  const letters = s => [...s].map((c, i) => c === ' ' ? ' ' : `<span class="l" style="--i:${i}">${esc(c)}</span>`).join('');

  /* Floating words: the greeting's letters bob gently, as if on water. A finger near them pushes
     them aside and they drift back; a tap on the light or the words sends a ring out from the
     finger, and each letter hops as the ring passes. Letters are drawn on a small canvas so they
     can move freely, in ink where there is no light and in the field's colours where a glow is
     behind them; the page letters stay (transparent) for reading and layout. */
  /* A glow's colour mixed half-way to day ink (#2b1838): still its hue, dark enough to read on ivory. */
  const deepened = new Map();
  const deepen = hex => {
    if (!deepened.has(hex)) {
      const n = parseInt(hex.slice(1, 7), 16), ink = [0x2b, 0x18, 0x38];
      deepened.set(hex, '#' + [n >> 16 & 255, n >> 8 & 255, n & 255].map((v, i) => Math.round(v * .5 + ink[i] * .5).toString(16).padStart(2, '0')).join(''));
    }
    return deepened.get(hex);
  };
  const greet = {
    q: null, L: [], rings: [], ptr: null,
    mount() {
      this.rings.forEach(r => r.el.remove()); this.rings = []; this.ptr = null;
      this.q = document.querySelector('.v-home .q'); if (!this.q) return;
      const c = document.createElement('canvas'); c.className = 'qwin'; c.setAttribute('aria-hidden', 'true');
      this.q.append(c); this.cv = c; this.ctx = c.getContext('2d'); this.q.classList.add('win');
      this.L = [...this.q.querySelectorAll('.l')].map((el, i) => ({ el, ch: el.textContent, i: Number(el.style.getPropertyValue('--i')) || i, ox: 0, oy: 0, vx: 0, vy: 0, rot: 0, vr: 0, hit: new Set() }));
      this.t0 = performance.now(); this.measure();
      document.fonts?.ready.then(() => this.measure());
    },
    measure() {
      const q = this.q; if (!q?.isConnected) return;
      const cs = getComputedStyle(q), PX = 14, PY = 24, dpr = devicePixelRatio || 1;
      const w = q.clientWidth + PX * 2, h = q.clientHeight + PY * 2;
      Object.assign(this.cv.style, { left: -PX + 'px', top: -PY + 'px', width: w + 'px', height: h + 'px' });
      this.cv.width = w * dpr; this.cv.height = h * dpr;
      this.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const ctx = this.ctx; ctx.font = this.font;
      const mt = ctx.measureText('Hg'), size = parseFloat(cs.fontSize);
      const asc = mt.fontBoundingBoxAscent || size * .8, desc = mt.fontBoundingBoxDescent || size * .2;
      for (const l of this.L) {
        const lw = l.el.offsetWidth;
        l.x = l.el.offsetLeft + PX; l.w = lw; l.cy = l.el.offsetTop + PY + l.el.offsetHeight / 2;
        l.base = l.el.offsetTop + PY + (l.el.offsetHeight - asc - desc) / 2 + asc;
      }
      Object.assign(this, { w, h, dpr });
      if (D.reduced) this.frame(performance.now());
    },
    /* The colour of the strongest glow at a point on screen. */
    colourAt(x, y) {
      const fr = cv.getBoundingClientRect(), m = Math.min(fr.width, fr.height) * 1.5; let best = 0, c = '#8f6cf0';
      for (const b of field.blobs) {
        const r = (b.rr || b.r) * m, d = Math.hypot(x - fr.left - b.x * fr.width, y - fr.top - b.y * fr.height), w = 1 - d / r;
        if (w > best) { best = w; c = b.c; }
      }
      return c;
    },
    tap(e) {
      if (D.reduced || !this.q?.isConnected || e.target.closest('button,a')) return;
      if (this.rings.length >= 3) this.rings.shift().el.remove();
      const el = document.createElement('span'); el.className = 'tapring';
      el.style.setProperty('--rc', this.colourAt(e.clientX, e.clientY)); el.style.left = e.clientX + 'px'; el.style.top = e.clientY + 'px';
      document.body.append(el); this.rings.push({ el, x: e.clientX, y: e.clientY, t: performance.now() });
    },
    frame(t) {
      const q = this.q; if (!q?.isConnected || !this.w) return;
      const dt = this.last ? Math.min(64, t - this.last) : 16, k = dt / 16; this.last = t;
      const { ctx, w, h, dpr } = this, qr = this.cv.getBoundingClientRect();
      /* Rings: grow fast, then ease out; a letter hops once when the ring's edge crosses it. */
      this.rings = this.rings.filter(r => {
        const p = (t - r.t) / 1900; if (p >= 1) { r.el.remove(); return false; }
        const R = 340 * (.03 + .97 * (1 - Math.pow(1 - p, 2.2)));
        Object.assign(r.el.style, { width: R * 2 + 'px', height: R * 2 + 'px', marginLeft: -R + 'px', marginTop: -R + 'px', opacity: (.95 * (1 - p)).toFixed(3) });
        for (const l of this.L) {
          if (l.hit.has(r)) continue;
          const d = Math.hypot(qr.left + l.x + l.w / 2 - r.x, qr.top + l.cy - r.y);
          if (Math.abs(d - R) < 18) { l.hit.add(r); l.vy -= 5; l.vr += l.i % 2 ? 7 : -7; }
        }
        return true;
      });
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
      ctx.font = this.font; ctx.fillStyle = getComputedStyle(q).getPropertyValue('--ink').trim() || '#2b1838';
      const ptr = this.ptr;
      for (const l of this.L) {
        const bob = D.reduced ? 0 : Math.sin(t * .0012 + l.i * .55) * 1.6;
        let fx = -l.ox * .06, fy = (bob - l.oy) * .06;
        if (ptr && !D.reduced) {
          const dx = qr.left + l.x + l.w / 2 + l.ox - ptr.x, dy = qr.top + l.cy + l.oy - ptr.y, d = Math.hypot(dx, dy) || 1;
          if (d < 56) { const f = (56 - d) / 56 * 1.1; fx += dx / d * f; fy += dy / d * f; l.vr += (dx > 0 ? 1 : -1) * f * .3; }
        }
        /* Springs pull each letter home; the limits keep it from sliding into its neighbours. */
        l.vx = (l.vx + fx * k) * .86; l.vy = (l.vy + fy * k) * .86; l.vr = (l.vr - l.rot * .08 * k) * .86;
        l.ox = Math.max(-7, Math.min(7, l.ox + l.vx * k)); l.oy = Math.max(-12, Math.min(14, l.oy + l.vy * k));
        l.rot = Math.max(-14, Math.min(14, l.rot + l.vr * k * .5));
        /* Same wake-from-a-blur as before, now drawn here. */
        const p0 = D.reduced ? 1 : Math.max(0, Math.min(1, (t - this.t0 - 150 - l.i * 55) / 1200)), p = 1 - Math.pow(1 - p0, 3);
        if (p <= 0) continue;
        ctx.save(); ctx.globalAlpha = p; if (p < 1) ctx.filter = `blur(${(10 * (1 - p)).toFixed(1)}px)`;
        ctx.translate(l.x + l.w / 2 + l.ox, l.base + 8 * (1 - p) + l.oy); ctx.rotate(l.rot * Math.PI / 180);
        ctx.fillText(l.ch, -l.w / 2, 0); ctx.restore();
      }
      /* C · the words are a window: wherever a glow of the field drifts behind them, the letters take
         its colour; where there is no light they stay ink. Only the letter shapes are painted. */
      const fr = cv.getBoundingClientRect(), m = Math.min(fr.width, fr.height) * 1.5, day = !night;
      ctx.save(); ctx.globalCompositeOperation = 'source-atop';
      ctx.beginPath(); ctx.rect(fr.left - qr.left, fr.top - qr.top, fr.width, fr.height); ctx.clip();
      for (const b of field.blobs) {
        const r = (b.rr || b.r) * m * 1.1; if (r < 2) continue;
        const x = fr.left + b.x * fr.width - qr.left, y = fr.top + b.y * fr.height - qr.top;
        /* By day the glows are pale on a pale page, so the letters take a deeper shade of them
           (half ink) to stay readable; at night they take the glow as it is. */
        const c = day ? deepen(b.c) : b.c, g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, c + 'ff'); g.addColorStop(.5, c + 'aa'); g.addColorStop(1, c + '00');
        ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      ctx.restore();
    }
  };
  field.after = t => greet.frame(t);
  addEventListener('resize', () => greet.measure());
  /* Where the finger (or mouse) is, for pushing the letters; a lifted finger lets go shortly after. */
  app.addEventListener('pointermove', e => { if (view === 'home') greet.ptr = { x: e.clientX, y: e.clientY }; });
  app.addEventListener('pointerleave', () => greet.ptr = null);
  app.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') setTimeout(() => greet.ptr = null, 400); });
  app.addEventListener('pointercancel', () => greet.ptr = null);

  /* ---------- Views ---------- */
  function topBar() {
    const s = Sound.state();
    return `<header class="top home-top">
      <div class="tl"><button class="ic" data-a="sheet:settings" aria-label="Settings">${ICON.settings}</button><span class="brand">dreamstragm</span></div>
      <div class="tr"><button class="ic ${s.on ? 'on' : ''}" id="soundBtn" data-a="sheet:sound" aria-haspopup="dialog" aria-label="${s.on ? 'Sleep sound, playing' : 'Sleep sound'}">${ICON.note}</button><button class="ic" id="themeBtn" data-a="theme" aria-label="${night ? 'Switch to day' : 'Switch to night'}">${night ? ICON.sun : ICON.moon}</button></div>
    </header>`;
  }

  function home() {
    const dft = S.draft, [big, sub] = greeting(), n = D.dreams.length, top = threadCounts()[0], held = D.dreams.find(d => d.unfinished);
    return `
      ${topBar()}
      <div class="stage" id="stage"></div>
      <p class="dateline">${long(D.today)}</p>
      <h1 class="q" aria-label="${esc(big)}"><span aria-hidden="true">${letters(big)}</span></h1>
      <p class="sub">${esc(sub)}</p>
      ${cta()}
      ${dft && dft.text ? `<button class="resume" data-a="resume"><b>Continue</b> · “${esc(dft.text.slice(0, 42))}…”</button>`
        : held ? `<button class="resume" data-a="resumeHeld:${held.id}"><b>Continue</b> · “${esc(held.pendingDraft.text.slice(0, 42))}…”</button>` : ''}
      <section class="recent">
        <div class="rh"><h2>Recent imprints</h2></div>
        ${n ? `<div class="strip">${D.dreams.slice(0, 5).map((d, k) => `<button class="imp-btn" style="--o:${k}" data-a="open:${d.id}" aria-label="${esc(d.title || I18n.t('Untitled'))}, ${long(d.date)}">${I.art(d, firstHome ? 'imprint grow' : 'imprint')}<span>${short(d.date)}</span></button>`).join('')}</div>`
          : `<p class="empty">No imprints yet. The first dream you keep will leave one here.</p>`}
      </section>
      ${doors(n, top)}
      <p class="demo">${storeNote()}</p>`;
  }

  /* Speak / Write. The glow orb is the chosen design; ?cta=pill | glass | line keeps the earlier ink pill and the
     other candidates to compare (side by side on cta.html). All of them keep both words visible and the same two actions. */
  const CTA = ['pill', 'glass', 'line'].includes(P.get('cta')) ? P.get('cta') : 'orb';
  /* Guide avatars on "Choose a guide": the paper cut-out set by default; ?av=glow|line for the other sets, ?av=orb for the old light dot. */
  const AV = P.get('av') === 'orb' || !window.GuideArt ? 'orb' : GuideArt.sets.includes(P.get('av')) ? P.get('av') : 'cut';
  const bars = n => `<span class="wave" aria-hidden="true">${'<i></i>'.repeat(n)}</span>`;
  function cta() {
    /* 1 · Glow orb: Speak is a small piece of the light field you can press; Write is a quiet paper disc. */
    if (CTA === 'orb') return `<div class="cta-orb">
        <button class="orbbtn" data-a="speak" aria-label="Speak"><span class="glow" aria-hidden="true"><i></i><i></i><i></i><span class="core">${ICON.mic}</span></span><b>Speak</b></button>
        <button class="penbtn" data-a="write" aria-label="Write"><span class="disc" aria-hidden="true">${ICON.pencil}</span><b>Write</b></button></div>`;
    /* 2 · Glass capsule: one frosted control in the same material as the dock — "how will you tell it?" */
    if (CTA === 'glass') return `<div class="cta-glass">
        <button class="g-speak" data-a="speak">${bars(5)}Speak</button>
        <button class="g-write" data-a="write">${ICON.pencil}Write</button></div>`;
    /* 3 · Writing line: Speak stays the ink pill; Write looks like the empty line it opens, caret waiting. */
    if (CTA === 'line') return `<div class="cta-line">
        <button class="speak" data-a="speak">${bars(3)}Speak</button>
        <button class="l-write" data-a="write" aria-label="Write"><span class="caret" aria-hidden="true"></span><span class="ph">or write it down</span></button></div>`;
    return `<div class="cta"><button class="speak" data-a="speak"><span class="ring"></span>Speak</button><button class="write" data-a="write">Write</button></div>`;
  }

  /* Where kept dreams live, said plainly. */
  function storeNote() {
    const base = V.kind
      ? (BAI.live ? 'Tidy-up, pictures and the guides use AI through this app’s server.' : 'Demo — tidy-up and pictures are simulated.')
      : (BAI.live ? 'Demo — voice is simulated; tidy-up, pictures and the guides use AI through this app’s server.' : 'Demo — voice, tidy-up and pictures are simulated.');
    /* Each sentence is translated on its own, so every combination reads in both languages. */
    return sentences(base, P.get('empty') === '1' ? 'Empty-archive demo: nothing is kept.' : !BStore.persistent ? 'This browser blocked local storage, so dreams reset on refresh.' : 'Dreams you keep stay in this browser.');
  }

  /* Home doors: the floating dock is the chosen design; ?doors=orbs | keepsakes | text keeps the other candidates to compare.
     Every colour and count is worked out from the dreams by rule; Circle petals come from the fictional posts. */
  const DOORS = ['orbs', 'keepsakes', 'text'].includes(P.get('doors')) ? P.get('doors') : 'dock';
  function doors(n, top) {
    const counts = threadCounts(), total = counts.reduce((s, [, c]) => s + c, 0) || 1;
    const col = k => I.look(k).c;
    let a = 0;
    const ring = counts.length ? `conic-gradient(${counts.map(([k, c]) => { const s = a; a += c / total * 360; return `${col(k)} ${s}deg ${a}deg`; }).join(',')})` : I.NONE.c;
    const nL = `${n} dream${n === 1 ? '' : 's'}`, tL = top ? `Mostly ${top[0].toLowerCase()}` : 'After a few dreams', cL = `${POSTS.length} new today`;
    const recent = D.dreams.slice(0, 3);
    if (DOORS === 'orbs') {
      const orb = cs => `<span class="orb" aria-hidden="true">${(cs.length ? cs : [I.NONE.c]).slice(0, 3).map((c, i) => `<i style="background:${c};--dl:${-i * 1.7}s"></i>`).join('')}</span>`;
      const mine = [...new Set(recent.flatMap(d => d.tags.map(col)))];
      return `<nav class="doors-orbs" aria-label="More">
        <button data-a="archive">${orb(mine)}<b>Archive</b><span>${nL}</span></button>
        <button data-a="patterns">${orb(counts.map(([k]) => col(k)))}<b>Patterns</b><span>${tL}</span></button>
        <button data-a="circle">${orb(POSTS.map(p => col(p.tags[0])))}<b>Circle</b><span>${cL}</span></button></nav>`;
    }
    if (DOORS === 'keepsakes') return `<nav class="doors-keep" aria-label="More">
        <button data-a="archive"><span class="tok stack" aria-hidden="true">${recent.map(d => I.petals(d)).join('')}</span><b>Archive</b><span>${nL}</span></button>
        <button data-a="patterns"><span class="tok" aria-hidden="true"><span class="ring" style="background:${ring}"></span></span><b>Patterns</b><span>${tL}</span></button>
        <button data-a="circle"><span class="tok cluster" aria-hidden="true">${POSTS.map(p => I.petals(p)).join('')}</span><b>Circle</b><span>${cL}</span></button></nav>`;
    if (DOORS === 'dock') return `<nav class="doors-dock" aria-label="More">
        <button data-a="archive" aria-label="Archive, ${nL}">${recent[0] ? I.petals(recent[0]) : ''}<b>Archive</b></button>
        <button data-a="patterns" aria-label="Patterns, ${tL}"><span class="pip" style="background:${ring}"></span><b>Patterns</b></button>
        <button data-a="circle" aria-label="Circle, ${cL}"><span class="new">${I.petals(POSTS[0])}</span><b>Circle</b></button></nav>`;
    return `<nav class="doors" aria-label="More">
        <button data-a="archive"><b>Archive</b><span>${nL}</span></button>
        <button data-a="patterns"><b>Patterns</b><span>${tL}</span></button>
        <button data-a="circle"><b>Circle</b><span>${cL}</span></button></nav>`;
  }

  /* 3b. Archive grouped by month, newest first. */
  function archive() {
    const months = [];
    [...D.dreams].sort((a, b) => b.date.localeCompare(a.date)).forEach(d => {
      const k = d.date.slice(0, 7), last = months[months.length - 1];
      last && last.k === k ? last.ds.push(d) : months.push({ k, ds: [d] });
    });
    return `
      <header class="top"><button data-a="home">‹ Home</button><span>${D.dreams.length} imprints</span></header>
      ${months.length ? months.map(m => `<section class="month"><h2>${D.fmt(m.k + '-01', { month: 'long', year: 'numeric' })}<span>${m.ds.length}</span></h2>
        <div class="grid">${m.ds.map(d => `<button data-a="open:${d.id}">${I.art(d)}<b${d.title ? ' translate="no"' : ''}>${esc(d.title || 'Untitled')}</b><span>${short(d.date)}</span></button>`).join('')}</div></section>`).join('') : `<p class="empty">Nothing kept yet.</p>`}`;
  }

  /* Dreams that share at least two of the same words (library words, or people, places and things you added).
     Only words are compared; it never says two dreams are "the same dream". */
  function recurringGroups() {
    const ds = D.dreams.filter(d => !d.unfinished);
    const W = new Map(ds.map(d => [d.id, new Set([...PetalLibrary.baseWords(d.original), ...d.tags.filter(t => !D.THEMES[t]).map(t => t.toLowerCase())])]));
    const up = new Map(ds.map(d => [d.id, d.id])), find = x => up.get(x) === x ? x : (up.set(x, find(up.get(x))), up.get(x));
    for (let i = 0; i < ds.length; i++) for (let j = i + 1; j < ds.length; j++) {
      const a = W.get(ds[i].id), n = [...W.get(ds[j].id)].filter(w => a.has(w)).length;
      if (n >= 2) up.set(find(ds[i].id), find(ds[j].id));
    }
    const groups = new Map(); ds.forEach(d => { const r = find(d.id); groups.set(r, [...(groups.get(r) || []), d]); });
    return [...groups.values()].filter(g => g.length > 1).map(g => {
      const c = {}; g.forEach(d => W.get(d.id).forEach(w => c[w] = (c[w] || 0) + 1));
      return { dreams: g.sort((a, b) => a.date.localeCompare(b.date)), words: Object.keys(c).filter(w => c[w] > 1).sort((a, b) => c[b] - c[a]) };
    }).sort((a, b) => b.dreams.length - a.dreams.length || b.dreams.at(-1).date.localeCompare(a.dreams.at(-1).date));
  }
  /* The last six months of the types you marked: one dot per dream. */
  function typeRows() {
    const now = new Date(D.today + 'T12:00:00'), months = Array.from({ length: 6 }, (_, i) => { const m = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1); return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`; });
    const rows = DTYPES.map(([k, l]) => ({ k, l, per: months.map(m => D.dreams.filter(d => d.types?.includes(k) && d.date.startsWith(m)).length), all: D.dreams.filter(d => d.types?.includes(k)).length })).filter(r => r.all);
    return { months, rows };
  }
  /* Patterns is built from the same sections in every layout. The overview with cards is the chosen default;
     ?pl=long|tabs|ask shows the earlier page and the other two options (preview only, for the comparison page). */
  const PL = ['long', 'tabs', 'ask'].includes(P.get('pl')) ? P.get('pl') : 'cards';
  let ptab = 'again';
  function pSections() {
    const zh = I18n.locale() === 'zh-CN', again = recurringGroups(), ty = typeRows();
    const all = threadCounts(), rows = all.filter(([k]) => I.THREAD[k]), others = all.filter(([k]) => !I.THREAD[k]), max = rows[0] ? rows[0][1] : 1;
    const total = D.dreams.length, marked = D.dreams.filter(d => d.types?.length).length;
    const word = w => PetalLibrary.showKey(w, zh), span = g => `${D.fmt(g.dreams[0].date, { day: 'numeric', month: 'short' })} – ${D.fmt(g.dreams.at(-1).date, { day: 'numeric', month: 'short' })}`;
    /* Name a "most often" only when one is actually ahead; ties are listed together. */
    const tops = (list, n) => list.filter(x => n(x) === Math.max(...list.map(n)));
    const topTypes = tops(ty.rows, r => r.all), topThreads = tops(rows, r => r[1]);
    const join = xs => { xs = xs.map(x => I18n.t(x)); return zh ? xs.join('、') : xs.length < 3 ? xs.join(' and ') : xs.slice(0, -1).join(', ') + ' and ' + xs.at(-1); };
    const pl = (n, one, many) => I18n.t(n === 1 ? one : many, { n });
    const strip = list => `<div class="tdreams">${list.map(d => `<button data-a="open:${d.id}" aria-label="${esc(d.title || I18n.t('Untitled'))}, ${long(d.date)}">${I.art(d)}<span>${short(d.date)}</span></button>`).join('')}</div>`;
    return [
      { id: 'again', title: 'Dreams with things in common', tab: 'In common', ask: 'Which dreams have things in common?', count: again.length,
        badge: pl(again.length, '1 group', '{n} groups'), tile: again.length === 1 ? 'group with things in common' : 'groups with things in common',
        sub: '',
        fact: again.length ? I18n.t('{n} dreams mention {w}.', { n: again[0].dreams.length, w: again[0].words.slice(0, 2).map(word).join(zh ? '、' : ' and ') }) : I18n.t('None yet. When two dreams mention two of the same things, they appear here.'),
        body: again.length ? again.map(g => `<div class="again"><p class="aw"><small>In common</small> <span translate="no">${g.words.slice(0, 5).map(w => esc(word(w))).join(' · ')}</span></p>
          ${strip(g.dreams)}<small>${I18n.t('{n} dreams', { n: g.dreams.length })} · ${span(g)}</small></div>`).join('')
          : `<p class="note">None yet. When two dreams mention two of the same things, they appear here.</p>` },
      { id: 'kinds', title: 'Dream types', tab: 'Types', ask: 'What kinds of dreams were they?', count: marked,
        badge: pl(marked, '1 marked', '{n} marked'), tile: marked === 1 ? 'dream marked with a type' : 'dreams marked with a type',
        sub: ty.rows.length ? '' : 'No dreams marked yet. Open a dream, tap Edit, and choose under “What kind of dream?”.',
        fact: marked ? (topTypes.length === 1 ? I18n.t('You marked {n} of {total} dreams. Most often: {t}.', { n: marked, total, t: I18n.t(topTypes[0].l) }) : I18n.t('You marked {n} of {total} dreams.', { n: marked, total })) : I18n.t('You have not marked any dreams yet.'),
        body: ty.rows.length ? `<div class="tyrows"><span></span>${ty.months.map(m => `<em>${D.fmt(m + '-01', { month: 'short' })}</em>`).join('')}<em>All</em>
          ${ty.rows.map(r => `<b>${r.l}</b>${r.per.map((c, i) => `<i role="img" aria-label="${esc(D.fmt(ty.months[i] + '-01', { month: 'long' }))}: ${c}">${'<s></s>'.repeat(Math.min(c, 4))}${c > 4 ? `<small>+${c - 4}</small>` : ''}</i>`).join('')}<em>${r.all}</em>`).join('')}</div>` : '' },
      { id: 'threads', title: 'Most common tags', tab: 'Tags', ask: 'Which tags come up most?', count: rows.length,
        badge: pl(rows.length, '1 tag', '{n} tags'), tile: 'most common tags', top: topThreads.map(r => r[0]),
        sub: '',
        fact: rows.length ? I18n.t(topThreads.length === 1 ? '{k} appears in {c} of {n} dreams.' : '{k} each appear in {c} of {n} dreams.', { k: join(topThreads.slice(0, 3).map(r => r[0])), c: rows[0][1], n: total }) : I18n.t('Save a few dreams and their tags will gather here.'),
        body: rows.length ? `<div class="trows"><div class="trhead" aria-hidden="true"><em>Dreams</em></div>${rows.map(([k, c]) => `<div class="tgroup${pthread === k ? ' open' : ''}">
          <button class="trow" data-a="pthread:${k}" aria-expanded="${pthread === k}" aria-label="${esc(I18n.t(k))}, ${esc(pl(c, '1 dream', '{n} dreams'))}">${I.swatch(k)}<b>${k}</b><span class="bar"><i style="width:${c / max * 100}%;background:${I.THREAD[k].c}"></i></span><em>${c}</em><span class="chev" aria-hidden="true">${CHEV}</span></button>
          ${pthread === k ? strip(D.dreams.filter(d => I.threadsOf(d).includes(k))) : ''}</div>`).join('')}</div>`
          : `<p class="empty">Save a few dreams and their tags will gather here.</p>` },
      ...(others.length ? [{ id: 'other', title: 'Unsorted tags', minor: true,
        sub: '',
        body: `<div class="chips">${others.map(([k, c]) => `<span class="chip x">${I.swatch(k)}<span translate="no">${esc(k)}</span><small>${c}</small></span>`).join('')}</div>` }] : []),
      { id: 'key', title: 'Petal key', tab: 'Key', ask: 'How to read the petals', minor: true,
        sub: 'A petal only shows that a dream has that tag, not what it means.',
        body: `<div class="pkey">${Object.keys(I.THREAD).map(k => `<span class="${rows.some(r => r[0] === k) ? '' : 'unseen'}">${I.swatch(k)}${k}</span>`).join('')}</div>
          <p class="note">Faded ones have not appeared in your dreams yet. <a href="petals.html" target="_blank" rel="noopener">See every rule</a></p>` }
    ];
  }
  function patterns() {
    const S = pSections(), by = Object.fromEntries(S.map(x => [x.id, x])), main = S.filter(x => !x.minor), minor = S.filter(x => x.minor);
    const head = `<header class="top"><button data-a="home">‹ Home</button><span>Patterns</span></header><h1 class="ptitle">Patterns</h1>`;
    const sub = x => x.sub ? `<p class="sub">${x.sub}</p>` : '';
    const plain = x => `<h2 class="khead">${x.title}</h2>${sub(x)}${x.body}`;
    /* Option 1 · tabs: one section at a time, so each one has the whole screen. */
    if (PL === 'tabs') {
      const cur = by[ptab] ? ptab : 'again', panes = { key: minor };
      return `${head}<p class="psum">${I18n.t('{n} dreams kept', { n: D.dreams.length })}</p>
        <div class="ptabs" role="tablist">${[...main, by.key].map(x => `<button role="tab" aria-selected="${cur === x.id}" data-a="ptab:${x.id}">${x.tab}${x.id !== 'key' ? `<small>${x.count}</small>` : ''}</button>`).join('')}</div>
        <section class="ppane" role="tabpanel" aria-label="${esc(I18n.t(by[cur].title))}">
          ${(panes[cur] || [by[cur]]).map(x => `${minor.length > 1 && cur === 'key' ? `<h2 class="khead">${x.title}</h2>` : ''}${sub(x)}${x.body}`).join('')}</section>`;
    }
    /* Option 2 · overview (default): three numbers on top that jump to their cards; the key and other words fold away. */
    if (PL === 'cards') {
      const t = by.threads;
      return `${head}<div class="ptiles">
          ${[by.again, by.kinds].map(x => `<button data-a="pjump:${x.id}"><b>${x.count}</b><span>${x.tile}</span></button>`).join('')}
          <button data-a="pjump:threads">${t.top.length ? `<span class="sws">${t.top.slice(0, 3).map(k => I.swatch(k)).join('')}</span><b class="tw${t.top.length > 1 ? ' many' : ''}">${t.top.slice(0, 3).map(k => `<span>${k}</span>`).join(' · ')}${t.top.length > 3 ? ` +${t.top.length - 3}` : ''}</b>` : '<b>–</b>'}<span>${t.tile}</span></button></div>
        ${main.map(x => `<section class="patcard" id="p-${x.id}"><header><h2>${x.title}</h2><em>${x.badge}</em></header>${sub(x)}${x.body}</section>`).join('')}
        <details class="pmore"><summary><span>Petal key</span><span class="chev" aria-hidden="true">${CHEV}</span></summary>${sub(by.key)}${by.key.body}${minor.filter(x => x.id !== 'key').map(plain).join('')}</details>`;
    }
    /* Option 3 · questions: numbered chapters, each opens with a plain count and keeps the method folded. */
    if (PL === 'ask') {
      return `${head}<nav class="pindex" aria-label="${esc(I18n.t('Sections'))}">${main.map((x, i) => `<button data-a="pjump:${x.id}"><i>${i + 1}</i>${x.tab}</button>`).join('')}<button data-a="pjump:key">${by.key.tab}</button></nav>
        ${main.map((x, i) => `<section class="pchap" id="p-${x.id}"><span class="pnum">0${i + 1}</span><h2>${x.ask}</h2><p class="pfact">${esc(x.fact)}</p>
          ${x.body}${x.sub ? `<details class="phow"><summary>How this is counted</summary><p>${x.sub}</p></details>` : ''}</section>`).join('')}
        <section class="pchap appendix" id="p-key"><h2>${by.key.ask}</h2>${minor.map(plain).join('')}</section>`;
    }
    return head + S.map(plain).join('');
  }


  /* ---------- Circle ----------
     A post is a separate public copy (11.14 addPost). It holds only what you saw in the preview;
     editing or deleting the dream later does not change it, and it never carries people or places as threads. */
  const ago = iso => { const m = Math.round((Date.now() - Date.parse(iso)) / 6e4); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : D.fmt(iso.slice(0, 10), { day: 'numeric', month: 'short' }); };
  /* The post's imprint is drawn from what is public (its words or threads), not from the private dream. */
  const postSeed = p => ({ original: p.text || p.tags.join(' ') || 'dream', tags: p.tags });
  function postCard(p, { own = false, preview = false, fresh = false } = {}) {
    const src = postSeed(p), img = p.imageId ? BStore.pictureUrl(p.imageId) : p.imgUrl || '';
    return `<article class="post${own ? ' own' : ''}${fresh ? ' fresh' : ''}">${I.petals(src)}<div>
      <p class="who"><b>${own ? 'You' : esc(p.name)}</b> · ${preview ? 'now' : own ? ago(p.at) : esc(p.when)}</p>
      ${p.text ? `<p translate="no">${atify(esc(p.text))}</p>` : '<p class="dim">Shared tags only.</p>'}
      ${threadChips(p.tags)}
      ${img ? `<img class="ppic" src="${img}" alt="Picture shared with this post">` : ''}
      ${p.card ? `<div class="pcard">${cardFace(p.card, src)}</div>` : ''}
      ${own && !preview ? `<button class="tlink pdel" data-a="delPost:${p.id}">Delete post</button>` : ''}
      ${preview ? '' : replies(p)}</div></article>`;
  }
  /* Replies (11.14 comments) open under the post. Only posts kept in the store can take replies. */
  let openPost = '';
  const replyDraft = {};
  function replies(p) {
    if (!Array.isArray(p.comments)) return '';
    const n = p.comments.length, open = openPost === p.id;
    const toggle = `<button class="tlink rtoggle" data-a="replies:${p.id}" aria-expanded="${open}">${open ? 'Hide replies' : n ? plural(n, 'reply', 'replies') : 'Reply'}</button>`;
    if (!open) return toggle;
    return `${toggle}<div class="replies">
      ${p.comments.map((c, i) => `<div class="reply"><b>${c.name === 'You' ? 'You' : esc(c.name)}</b><p translate="no">${atify(esc(c.text))}</p>${c.name === 'You' ? `<button class="tlink" data-a="delReply:${i}:${p.id}">Delete</button>` : ''}</div>`).join('') || '<p class="dim">No replies yet.</p>'}
      <div class="composer"><textarea data-r="${p.id}" rows="2" maxlength="500" aria-label="Write a reply" placeholder="Write a reply">${esc(replyDraft[p.id] || '')}</textarea>
        <div class="row"><button class="tlink" data-a="mention:${p.id}">@ Mention</button><button class="pill" data-a="sendReply:${p.id}">Send</button></div></div></div>`;
  }
  async function sendPostReply(id) {
    const text = (replyDraft[id] || '').trim();
    if (!text) { toast('Write a reply first.'); document.querySelector(`[data-r="${id}"]`)?.focus(); return; }
    const b = document.querySelector(`[data-a="sendReply:${id}"]`); if (b) b.disabled = true;
    try { await BStore.comment(id, text); replyDraft[id] = ''; render(); toast('Reply kept in this browser’s Circle'); }
    catch (e) { if (b) b.disabled = false; toast([e.message || 'Could not send.', 'Your reply is still in the box.']); }
  }
  /* @ inserts a sample neighbour's name where you are typing; nobody is notified. */
  let mentionFor = '';
  function insertMention(name) {
    const sel = mentionFor === 'pub' ? '[data-p="text"]' : `[data-r="${mentionFor}"]`, ta = document.querySelector(sel);
    const cur = mentionFor === 'pub' ? pub.text : (replyDraft[mentionFor] || '');
    const at = ta && document.activeElement === ta ? ta.selectionStart : (ta?.dataset.caret ? Number(ta.dataset.caret) : cur.length);
    const before = cur.slice(0, at), after = cur.slice(at), ins = (before && !/\s$/.test(before) ? ' ' : '') + '@' + name + (/^\s/.test(after) ? '' : ' '), next = before + ins + after;
    if (mentionFor === 'pub') pub.text = next.slice(0, 2000); else replyDraft[mentionFor] = next.slice(0, 500);
    closeSheet(); mentionFor === 'pub' ? redrawPub(false) : render();
    const t = document.querySelector(sel); if (t) { t.focus({ preventScroll: true }); const pos = Math.min(t.value.length, (before + ins).length); t.setSelectionRange(pos, pos); }
  }
  function circle() {
    const all = BStore.posts(), mine = all.filter(p => p.name === 'You'), kept = all.filter(p => p.name !== 'You');
    /* An older preview without the sample posts in its store shows them read-only. */
    const others = kept.length ? kept.map(p => ({ ...p, when: POSTS.find(x => x.id === p.id)?.when || ago(p.at) })) : POSTS.map(p => ({ ...p, comments: null }));
    return `
      <header class="top"><button data-a="home">‹ Home</button><span>Dream circle</span></header>
      <p class="c-intro">A little of last night, shared today.</p>
      <div class="posts">${mine.map(p => postCard(p, { own: true, fresh: p.id === freshPost })).join('')}${others.map(p => postCard(p)).join('')}</div>
      <div class="row"><button class="pill big" data-a="shareFromCircle">Share one of yours</button></div>
      <p class="note">${sentences(mine.length && 'Your posts are kept in this browser only — nobody else sees them in this demo.', 'Hazel, Floyd and Diana are fictional posts for the demo, and so are their replies.', !kept.length && 'Start over in Settings to reply to them.')}</p>`;
  }

  /* Sharing: choose what goes in → see exactly what others will see → share. Nothing is posted before that. */
  let pub = null, pubFrom = '', freshPost = '';
  const pubSnap = p => JSON.stringify([p.from, p.mode, p.text.trim(), [...p.tags].sort(), p.picId, p.cardId]);
  function startPublish(dreamId, back) {
    pub = { back, from: '', mode: 'words', text: '', tags: [], picId: '', cardId: '' };
    setPubSource(dreamId || ''); pubFrom = pubSnap(pub); go('publish');
  }
  function setPubSource(id) {
    const d = id && D.byId(id);
    Object.assign(pub, { from: d ? id : '', text: d ? d.body : '', tags: d ? d.tags.filter(t => D.THEMES[t]) : [], picId: '', cardId: '', mode: d ? pub.mode : 'words' });
  }
  const pubChanged = () => pub && pubSnap(pub) !== pubFrom;
  /* Themes you can show: the dream's own, or for free writing, those matched by rule in your words. */
  const pubThemes = () => { const d = (pub.from ? D.byId(pub.from) : null); return [...new Set([...(d ? d.tags.filter(t => D.THEMES[t]) : Object.keys(D.themeHits(pub.text))), ...pub.tags])]; };
  /* Names you added to this dream that also appear in the public words — worth a second look. */
  const pubNames = () => { const d = (pub.from ? D.byId(pub.from) : null); if (!d || pub.mode !== 'words') return []; const t = pub.text.toLowerCase(); return d.tags.filter(x => !D.THEMES[x] && t.includes(x.toLowerCase())); };
  const namesNote = (names, d) => names.length ? I18n.t(names.length === 1 ? 'Mentions {names} — you added this name to the dream. Remove it here if you’d rather not share.' : 'Mentions {names} — you added these names to the dream. Remove them here if you’d rather not share.', { names: names.join(I18n.t(', ')) })
    : d ? I18n.t('Changing these words here does not change your dream.') : '';
  const pubPost = () => {
    const d = (pub.from ? D.byId(pub.from) : null), pic = d?.pictures.find(p => p.id === pub.picId), card = d?.cards.find(c => c.id === pub.cardId);
    return { text: pub.mode === 'words' ? pub.text.trim() : '', tags: pub.tags.filter(t => D.THEMES[t]), imgUrl: pic ? BStore.pictureUrl(pic.id) : '', pictureId: pic?.id || '', card: card ? { guide: card.guide, date: card.date, fields: card.fields } : null };
  };
  const pubReady = () => { const p = pubPost(); return !!(p.text || (pub.mode === 'threads' && p.tags.length) || p.imgUrl || p.card); };
  function publishV() {
    const d = (pub.from ? D.byId(pub.from) : null), names = pubNames(), themes = pubThemes();
    return `
      <header class="top"><button data-a="pubBack">‹ ${pub.back === 'circle' ? 'Circle' : 'Dream'}</button><span>Share to Circle</span></header>
      <section class="paper">
        <span class="lbl">From</span>
        <div class="srcstrip" role="group" aria-label="Choose a dream or free writing">
          <button aria-pressed="${!pub.from}" data-a="pubSrc:"><span class="free" aria-hidden="true">✎</span><small>Free writing</small></button>
          ${D.dreams.filter(x => !x.unfinished).map(x => `<button aria-pressed="${pub.from === x.id}" data-a="pubSrc:${x.id}" aria-label="${esc(x.title || I18n.t('Untitled'))}, ${long(x.date)}">${I.art(x)}<small${x.title ? ' translate="no"' : ''}>${esc(x.title || 'Untitled')}</small></button>`).join('')}
        </div>
        ${d ? `<span class="lbl">What to share</span><div class="seg"><button aria-pressed="${pub.mode === 'words'}" data-a="pubMode:words">Words</button><button aria-pressed="${pub.mode === 'threads'}" data-a="pubMode:threads">Tags only</button></div>` : ''}
        ${pub.mode === 'words' ? `<span class="lbl">Public words · check for names and private details</span>
          <textarea class="reading edit" data-p="text" maxlength="2000" aria-label="Public words" placeholder="${d ? '' : 'Write what you would like to share.'}">${esc(pub.text)}</textarea>
          <div class="row" style="margin-top:4px"><button class="tlink" data-a="mention:pub">@ Mention a neighbour</button></div>
          <p class="note" id="pubNames">${namesNote(names.map(esc), d)}</p>`
        : ''}
        <span class="lbl">Tags to show</span>
        <div class="chips" id="pubThreads">${themes.length ? themes.map(k => `<button class="chip" aria-pressed="${pub.tags.includes(k)}" data-a="pubTag:${k}">${I.swatch(k)}${k}</button>`).join('') : '<span class="note">None matched yet</span>'}</div>
        ${d && d.tags.some(t => !D.THEMES[t]) ? '<p class="note">People and places you added are never shared as tags.</p>' : ''}
        ${d && d.pictures.length ? `<span class="lbl">Add a picture</span><div class="pickrow">${[{ id: '' }, ...d.pictures.slice().reverse()].map(p => p.id ? `<button aria-pressed="${pub.picId === p.id}" data-a="pubPic:${p.id}" aria-label="${p.style} picture"><img src="${BStore.pictureUrl(p.id)}" alt=""><small>${p.style}</small></button>` : `<button aria-pressed="${!pub.picId}" data-a="pubPic:"><span class="none">None</span></button>`).join('')}</div>` : ''}
        ${d && d.cards.length ? `<span class="lbl">Add a reflection card</span><div class="list">${[{ id: '' }, ...d.cards].map(c => c.id ? `<button class="pill light pickcard" aria-pressed="${pub.cardId === c.id}" data-a="pubCard:${c.id}">${c.guide} · ${esc(c.fields.title || 'Reflection')}</button>` : `<button class="pill light pickcard" aria-pressed="${!pub.cardId}" data-a="pubCard:">No card</button>`).join('')}</div>
          ${pub.cardId ? '<p class="note">The card goes as it is, including the dream detail and your associations.</p>' : ''}` : ''}
        <div class="row"><button class="pill big" data-a="pubPreview" id="pubGo" ${pubReady() ? '' : 'disabled'}>Preview what others see</button></div>
        <p class="note" id="pubMsg">${pubReady() ? '' : pub.mode === 'words' ? 'Write a few words, or add a picture or card.' : 'Choose at least one tag, or add a picture or card.'}</p>
      </section>`;
  }
  function pubPreviewV() {
    const p = pubPost();
    return `
      <header class="top"><button data-a="back:publish">‹ Edit</button><span>What others will see</span></header>
      <div class="posts">${postCard(p, { own: true, preview: true })}</div>
      <p class="note">Only what is shown above is shared — not your first words, earlier versions, people and places you added, or any conversation.</p>
      <div class="row"><button class="pill big" data-a="pubShare">Share · demo</button><button class="tlink" data-a="back:publish">Back to edit</button></div>
      <p class="note">Demo: the post is kept in this browser’s Circle only. Nobody else receives it.</p>`;
  }
  async function sharePost() {
    if (!pub || !pubReady()) return;
    const b = document.querySelector('[data-a="pubShare"]'); if (b) { b.disabled = true; b.textContent = 'Sharing…'; }
    try {
      const p = pubPost();
      freshPost = await BStore.addPost({ text: p.text, tags: p.tags, pictureId: p.pictureId, card: p.card });
      pub = null; go('circle'); toast('Shared to this browser’s Circle');
    } catch (e) {
      if (b) { b.disabled = false; b.textContent = 'Share · demo'; }
      toast([e.message || 'Could not share.', 'Nothing was posted.']);
    }
  }
  function redrawPub(focus) {
    const ta = document.querySelector('[data-p="text"]'), at = ta ? [ta.selectionStart, ta.selectionEnd] : null;
    render(); if (focus && at) { const t = document.querySelector('[data-p="text"]'); t?.focus({ preventScroll: true }); t?.setSelectionRange(...at); }
  }

  function record() {
    const d = S.draft, voice = d.mode === 'voice', live = voice && rec === 'recording', empty = !d.text.trim();
    let body, controls;
    if (live) {
      body = `<p class="transcript" id="live" aria-live="polite" translate="no"></p>`;
      controls = `<button class="pill big" data-a="stop">I’m done</button>`;
    } else if (voice && empty && !d.secs && !voiceErr) {
      body = '';
      controls = `<button class="pill big" data-a="more"><span class="ring" style="width:14px;height:14px;border-radius:50%;background:var(--coral)"></span>Start speaking</button>`;
    } else if (voice && empty) {
      body = voiceErr ? `<p class="notice" role="status"><b>Couldn’t listen.</b> <span>${VOICE_ERR[voiceErr] || VOICE_ERR.failed}</span></p>` : `<p class="notice"><b>Nothing came through.</b></p>`;
      controls = `<button class="pill" data-a="more">Speak again</button><button class="pill light" data-a="mode:text">Write instead</button>`;
    } else {
      body = `<textarea data-f="text" aria-label="Dream text" placeholder="Anything — a place, a face, a feeling you had there.">${esc(d.text)}</textarea>`;
      const none = D.words(d.text) ? '' : 'disabled';
      controls = `<button class="pill big" id="tidyBtn" data-a="tidy" ${none}>Gather it</button><button class="tlink" id="rawBtn" data-a="keepRaw" ${none}>Keep as written</button></div>
        <div class="row more">${voice ? `<button class="tlink" data-a="more">Keep talking</button>` : `<button class="tlink" data-a="mode:voice">Speak instead</button>`}<button class="tlink" data-a="discard">Discard</button>`;
    }
    return `
      <header class="top rec-top"><button data-a="home">‹ Back</button>${whenBtn(d.date)}<span id="timer">${live ? 'Listening · ' + D.mmss(d.secs) : voice ? (d.secs ? 'Paused · ' + D.mmss(d.secs) : 'Ready') : 'Writing'}</span></header>
      <div class="stage rec-stage" id="stage"><div class="tlabels" id="tlabels" aria-hidden="true"></div><div class="livepetals" id="livep" aria-hidden="true"></div>${cue ? `<p class="cue-show">${esc(cue)}</p>` : ''}</div>
      <div class="cuebar">
        <p class="cue-lbl" id="cueLbl">Stuck?</p>
        <div class="cues" role="group" aria-labelledby="cueLbl">${CUES.map(c => `<button class="cue" data-a="cue:${c}" aria-pressed="${cue === c}">${c}</button>`).join('')}</div>
      </div>
      <section class="paper">
        <div class="pmeta"><input data-f="title" value="${esc(d.title)}" placeholder="Title — later is fine" aria-label="Title" autocomplete="off"></div>
        ${body}
        <div class="row">${controls}</div>
        ${BAI.live && !live ? '<p class="note">Gather it sends this note to the AI tidy-up (OpenAI) through this app’s server. Keep as written sends nothing.</p>' : ''}
        ${voice && voiceErr && !empty ? `<p class="note warn" role="status">${VOICE_ERR[voiceErr] || VOICE_ERR.failed}</p>` : ''}
        ${voice ? voiceNote() : ''}
      </section>`;
  }

  /* Under the Speak page: what turns speech into text, said plainly, and the way to the other voice. */
  const inApp = V.kind === 'native';
  const VOICE_ERR = {
    denied: inApp ? 'Allow Microphone and Speech Recognition for Dreamstragm in the Settings app, or write instead.' : 'Allow the microphone for this site, or write instead.',
    restricted: 'Speech recognition is turned off on this device. Write instead, or use the simulated voice.',
    network: 'Speech recognition needs a connection right now. Try again, or write instead.',
    nomic: 'No microphone was found. Write instead, or use the simulated voice.',
    lang: 'Speech recognition isn’t available for this language here. Write instead, or use the simulated voice.',
    unavailable: 'Speech recognition isn’t available right now. Try again, or write instead.',
    failed: 'Listening stopped. Try again, or write instead.'
  };
  function voiceNote() {
    if (!realVoice()) return `<p class="note" id="vnote"><span>${sig.note ? esc(sig.note) + '. ' : ''}${D.useMic ? 'Light follows your microphone level (not recorded).' : 'Light follows a simulated voice.'}</span> <button data-a="mic">${D.useMic ? 'Use simulation' : 'Use microphone'}</button> <span>· Transcript is simulated.</span>${V.kind ? ` <button data-a="voice:real">Use real voice</button>` : ''}</p>`;
    const how = inApp
      ? (V.onDevice === false ? 'Apple’s speech service turns your voice into text. Dreamstragm doesn’t keep the audio.' : 'Your voice becomes text on this iPhone. The audio isn’t recorded or sent.')
      : 'Your browser turns your voice into text and may send the audio to its speech service (Google in Chrome, Apple in Safari). Dreamstragm doesn’t keep the audio.';
    const lang = I18n.locale() === 'zh-CN' ? 'Listens for Chinese, the app language.' : 'Listens for English, the app language.';
    return `<p class="note" id="vnote"><span>${how}</span> <span>${lang}</span> <button data-a="voice:sim">Use simulated voice</button></p>`;
  }

  /* Which night the dream belongs to: a soft chip instead of a raw date field. */
  const nightBefore = () => D.iso(Date.now() - 864e5);
  const whenLabel = date => date === D.today ? 'Last night' : date === nightBefore() ? 'Night before last' : 'Night of ' + D.fmt(date, { weekday: 'short', day: 'numeric', month: 'short' });
  const CHEV = '<svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const whenBtn = date => `<button class="when" id="when" data-a="sheet:date" aria-label="Which night: ${whenLabel(date)}. Change">${whenLabel(date)}${CHEV}</button>`;
  function setWhen(date) {
    if (!S.draft || !date || date > D.today) return;
    S.draft.date = date; closeSheet();
    const w = document.getElementById('when'); if (w) w.outerHTML = whenBtn(date);
  }

  /* Seeded by the dream's first words, like every kept dream, so this is the flower you will keep. */
  const preview = d => I.petals({ original: d.heldOriginal || d.text.trim(), tags: [...d.chosen, ...(d.extra || []).map(e => e.name)], kinds: Object.fromEntries((d.extra || []).map(e => [e.name, e.type])) }, 'pv grow');
  /* Dream types you mark yourself (optional). Stored ids stay English; only the labels translate. */
  const DTYPES = [['nightmare', 'Nightmare'], ['recurring', 'Recurring'], ['vivid', 'Vivid'], ['lucid', 'Lucid']];
  const DTYPE_LABEL = Object.fromEntries(DTYPES);
  const typeBlock = d => `<span class="lbl">What kind of dream? <small>optional</small></span>
    <div class="chips dtypes" role="group" aria-label="${esc(I18n.t('What kind of dream?'))}">${DTYPES.map(([k, l]) => `<button class="chip" aria-pressed="${(d.types || []).includes(k)}" data-a="dtype:${k}">${l}</button>`).join('')}</div>`;
  /* People, places and things you add yourself; kept as tags with their kind. Each gets a petal by the
     library's rules, and you can file a word under a family (kept in this browser, used for every dream). */
  const KINDS = ['person', 'place', 'thing'];
  /* Stored kinds are 11.14's tag types; "thing" is stored as its "unknown". */
  const kindOf = t => t === 'place' ? 'place' : t === 'person' ? 'person' : 'thing';
  const KIND_LABEL = { person: 'Person', place: 'Place', thing: 'Something else' };
  const kindWord = t => t === 'place' ? 'place' : t === 'thing' ? 'thing' : 'person';
  /* One row per added word: its petal, its kind, a family to file it under, and remove. */
  function petalRow(e, i) {
    const yours = PetalLibrary.yours()[e.name.toLowerCase()] || '', auto = PetalLibrary.resolve(e.name, { type: e.type, user: {} }).fam;
    return `<div class="filed">${I.swatch(e.name, 'sw', e.type)}<b translate="no">${esc(e.name)}</b><small>${kindWord(e.type)}</small>
      <select data-file="${i}" aria-label="${esc(I18n.t('Petal for {name}', { name: e.name }))}">
        <option value="">${esc(I18n.t('Automatic: {family}', { family: I18n.t(auto.is === 'other' ? 'Other' : auto.id) }))}</option>
        ${PetalLibrary.FAMILIES.map(x => `<option value="${x.id}" ${yours === x.id ? 'selected' : ''}>${esc(I18n.t(x.id))}</option>`).join('')}
      </select><button class="x" data-a="unextra:${i}" aria-label="${esc(I18n.t('Remove {name}', { name: e.name }))}">×</button></div>`;
  }
  function extraBlock(d) {
    const list = d.extra || [], k = d.xtype || 'person';
    return `<span class="lbl">People, places and things</span>
      ${list.length ? `<div class="filedlist">${list.map(petalRow).join('')}</div><p class="note">The family you choose applies in every dream.</p>` : ''}
      <div class="addrow"><input id="xname" maxlength="40" placeholder="Add a person, place or thing" aria-label="Name of a person, place or thing" autocomplete="off">
        <div class="seg">${KINDS.map(x => `<button aria-pressed="${k === x}" data-a="xtype:${x}">${KIND_LABEL[x]}</button>`).join('')}</div>
        <button class="tlink" data-a="addextra">Add</button></div>
      ${d === S.draft && view === 'review' && d.suggested?.length ? `<p class="note sugnote">${BAI.live ? 'Suggested by the AI' : 'Suggested by the stand-in’s word list'}</p>
        <div class="chips">${d.suggested.map((s, i) => `<button class="chip sug" data-a="sugAdd:${i}" aria-label="${esc(I18n.t('Add {name} ({kind})', { name: s.name, kind: I18n.t(s.type) }))}"><span translate="no">${esc(s.name)}</span><small>${s.type === 'place' ? 'place' : 'person'}</small><span aria-hidden="true">+</span></button>`).join('')}</div>` : ''}`;
  }
  /* The threads controls serve both the new dream and a kept dream being edited. */
  const tgt = () => view === 'edit' ? ed : S.draft;
  function addExtra() {
    const t = tgt(), inp = document.getElementById('xname'), name = (inp?.value || '').replace(/\s+/g, ' ').trim(); if (!name || !t) return;
    const list = t.extra = t.extra || [];
    if (!list.some(e => e.name.toLowerCase() === name.toLowerCase()) && !t.chosen.includes(name)) list.push({ name, type: t.xtype || 'person' });
    redrawExtra(); document.getElementById('xname')?.focus();
  }
  function redrawExtra() {
    const el = document.getElementById('extra'); if (el) el.innerHTML = extraBlock(tgt());
    const pv = document.getElementById('pv'); if (pv && tgt()) pv.innerHTML = preview(tgt());
    edDirty();
  }
  function reviewV() {
    const d = S.draft;
    if (review.state === 'processing') return `
      <header class="top"><span>Gathering</span><button data-a="edit">Cancel</button></header>
      <div class="stage" style="height:40vh"><div class="gather" role="status"><b>Gathering your words…</b><span>${BAI.live ? 'AI tidy-up · sent through this app’s server' : 'Stand-in tidy-up · nothing sent'}</span></div></div>
      <section class="paper"><p class="threads"><span style="font-size:13px;color:var(--soft)">Your words, kept as they are</span></p><div class="reading dim" translate="no">${esc(d.text)}</div></section>`;
    if (review.state === 'failed' && review.why) return `
      <header class="top"><span>Paused</span><button data-a="edit">Edit</button></header>
      <div class="stage" style="height:22vh"></div>
      <section class="paper"><p class="notice"><b>Your words couldn’t be saved first.</b>${esc(review.why)} Nothing was sent, and your words are still here.</p><div class="reading dim" translate="no">${esc(d.text)}</div>
        <div class="row"><button class="pill big" data-a="retry">Try again</button><button class="tlink" data-a="edit">Back to writing</button></div></section>`;
    if (review.state === 'failed') {
      /* Retry only where waiting can help; a note that is too long or refused goes back to writing. */
      const c = review.code, back = ['INPUT_TOO_LONG', 'REFUSED', 'BAD_INPUT'].includes(c);
      const again = !back && !['MISSING_CONFIG', 'AUTH_FAILED', 'BILLING_REQUIRED', 'MODEL_UNAVAILABLE', 'CONFIG_INVALID', 'BAD_ORIGIN'].includes(c);
      const why = review.msg || 'AI tidy-up is temporarily unavailable. Your original is safe.';
      return `
      <header class="top"><span>Paused</span><button data-a="edit">Edit</button></header>
      <div class="stage" style="height:22vh"></div>
      <section class="paper"><p class="notice"><b>${c === 'INPUT_TOO_LONG' ? 'Too long to gather in one go.' : 'The tidy-up didn’t come back.'}</b>${esc(sentences(why, review.unsent && 'Nothing was sent.', BStore.persistent && !review.unsent && 'You can also come back to it from Home.'))}</p><div class="reading dim" translate="no">${esc(d.text)}</div>
        <div class="row">${again ? '<button class="pill big" data-a="retry">Try again</button>' : ''}${back ? '<button class="pill big" data-a="edit">Back to writing</button>' : ''}<button class="${again || back ? 'tlink' : 'pill big'}" data-a="keepRaw">Keep as written</button></div></section>`;
    }
    if (review.state === 'empty') return `
      <header class="top"><span>Almost</span><button data-a="edit">Back</button></header>
      <div class="stage" style="height:30vh"></div>
      <section class="paper"><p class="notice"><b>A little more, please.</b>Even a colour or a place is enough.</p><div class="row"><button class="pill big" data-a="edit">Back to writing</button></div></section>`;
    const r = review.result;
    return `
      <header class="top"><button data-a="edit">‹ Edit</button><span>Ready to keep</span></header>
      <div class="stage" style="height:14vh"></div>
      <section class="paper">
        <div class="tabs"><button aria-pressed="${rtab === 'gathered'}" data-a="rtab:gathered">Gathered</button><button aria-pressed="${rtab === 'original'}" data-a="rtab:original">Your words</button></div>
        ${rtab === 'gathered' ? `<textarea class="reading edit" data-f="gathered" aria-label="Gathered text — you can edit it">${esc(d.gathered ?? r.text)}</textarea>
`
        : `<div class="reading" translate="no">${r.removed.length ? D.markFillers(d.text) : esc(d.text)}</div>${r.removed.length ? `<p class="note">Struck through: filler words the tidy-up removes.</p>` : ''}`}
        <div class="pmeta" style="margin-top:12px;border-top:1px solid var(--line);border-bottom:0;padding-top:6px"><input data-f="title" value="${esc(d.title)}" placeholder="Give it a title — or later" aria-label="Title" autocomplete="off"></div>
        <div class="threads">
          <div class="th-head"><span id="pv">${preview(d)}</span><p>Tags to keep</p></div>
          <div class="chips">${Object.entries(r.hits).map(([k, w]) => `<button class="chip" aria-pressed="${d.chosen.includes(k)}" data-a="tag:${k}">${I.swatch(k)}${k}<small>${esc(w.join(', '))}</small></button>`).join('') || '<span class="note">None matched</span>'}</div>
        </div>
        <div class="extra" id="dtypes">${typeBlock(d)}</div>
        <div class="extra" id="extra">${extraBlock(d)}</div>
        <div class="row"><button class="pill big" data-a="save">Keep this dream</button><button class="tlink" data-a="keepRaw">Keep my words only</button></div>
        <p class="note">${BAI.live ? 'Tidied by AI. It can change a detail — compare it with your words before keeping.' : 'Stand-in tidy-up: rules in this browser, nothing sent.'}</p>
      </section>`;
  }

  /* What the imprint shows: a picture you are deciding on, else the latest kept picture, else petals. */
  const artOf = d => ({ ...d, picStyle: picDrafts.get(d.id)?.style || '', picUrl: picDrafts.get(d.id)?.url || '' });
  /* Whether the picture in the circle was made by the AI image service (a draft from it, or the latest kept one). */
  const realPic = d => { const dr = picDrafts.get(d.id); return dr ? !!dr.url : d.pictures.at(-1)?.isDemo === false; };
  function detail() {
    const d = D.byId(curId), { i, older, newer } = D.neighbours(curId), n = D.dreams.length, busy = painting.has(d.id), draft = !busy && picDrafts.get(d.id);
    /* Tabs only for what this dream has: the gathered text you confirmed, your first words, the transcript. */
    /* "Gathered" while the kept text is still the one you confirmed after gathering; "Edited" once you changed it later. */
    const firstKept = d.versions.find(v => v.text !== d.original)?.text;
    const tabs = [d.gathered && ['gathered', firstKept && d.gathered !== firstKept ? 'Edited' : 'Gathered'], ['original', 'Your words'], d.transcript && ['transcript', 'Transcript']].filter(Boolean);
    const cur = tabs.some(t => t[0] === tab) ? tab : tabs[0][0];
    const reading = cur === 'gathered' ? esc(d.gathered) : cur === 'transcript' ? esc(d.transcript) : D.markFillers(d.original);
    return `
      <header class="top"><button data-a="archive">‹ Imprints</button><span>${n - i} of ${n}</span></header>
      <div class="d-head" id="swipe">
        <div class="d-imp" id="dimp" role="button" tabindex="0" aria-label="Enlarge the ${draft || d.picture ? 'picture' : 'imprint'}">${I.art(artOf(d), swapIn ? 'imprint grow' : 'imprint')}</div>
        <div class="d-meta"><span class="date">${long(d.date)}</span><div class="ttl"><h1 class="d-title" id="dtitle" contenteditable="plaintext-only" spellcheck="false" role="textbox" aria-label="Title — tap to edit" data-ph="${I18n.t('Untitled')}" translate="no">${esc(d.title)}</h1><span class="edit-hint" data-a="focusTitle" aria-hidden="true">${ICON.pencil}</span></div><small>${D.words(d.original)} words</small></div>
      </div>
      <p class="dstatus" id="dstatus" role="status">${busy ? 'Painting your dream…' : ''}</p>
      ${draft ? `<div class="pdraft" role="group" aria-label="New picture, not kept yet"><p><b>New picture · ${draft.style}</b>${draft.url ? 'Not kept yet. Made by an AI image service (OpenAI) from your scene.' : 'Not kept yet. Demo — the same sample scene, styled by rule.'}</p>
        <div class="row"><button class="pill" data-a="keepPic">Keep this picture</button><button class="tlink" data-a="picture">Try another</button><button class="tlink" data-a="dropPic">Let it go</button></div></div>` : ''}
      ${d.unfinished ? `<p class="unfin">Not finished — your words were saved before gathering. <button data-a="resumeHeld:${d.id}">Continue</button></p>` : ''}
      <section class="paper">
        ${tabs.length > 1 ? `<div class="tabs">${tabs.map(([k, l]) => `<button aria-pressed="${cur === k}" data-a="tab:${k}">${l}</button>`).join('')}</div>` : ''}
        <div class="reading" translate="no">${reading}</div>
        ${cur === 'transcript' ? `<p class="note">${D.sampleWords.join(' ').startsWith(d.transcript.trim()) ? 'Simulated transcript.' : 'What speech recognition heard, before any edits.'}</p>` : ''}
        ${threadChips(d.tags, d.kinds)}
        ${d.types?.length ? `<p class="dtypes-line">${d.types.map(t => `<span>${DTYPE_LABEL[t]}</span>`).join('')}</p>` : ''}
        <div class="acts"><button data-a="picture" ${busy ? 'disabled' : ''}>${ICON.picture}<span>${busy ? 'Painting…' : d.pictures.length ? 'New picture' : 'Make a picture'}</span></button><button data-a="interpret">${ICON.interpret}<span>Interpret</span></button><button data-a="sheet:share">${ICON.share}<span>Share</span></button></div>
      </section>
      ${d.unfinished ? '' : `<nav class="dtools" aria-label="This dream"><button data-a="editDream">Edit</button><button data-a="sheet:history">History · ${d.versions.length} ${d.versions.length === 1 ? 'version' : 'versions'}</button><button data-a="sheet:export">Export</button><button data-a="sheet:delete" class="danger">Delete</button></nav>`}
      ${d.pictures.length ? `<section class="reflections" id="pictures"><h2>Pictures · ${d.pictures.length}</h2><div class="pgrid">${d.pictures.slice().reverse().map(p => `
        <button class="pmini" data-a="viewPic:${p.id}" aria-label="${p.style} picture, made from version ${p.from}"><img src="${BStore.pictureUrl(p.id)}" alt=""><small>${p.style}<br>v${p.from} · ${short(p.at.slice(0, 10))}</small></button>`).join('')}</div></section>` : ''}
      ${d.cards.length ? `<section class="reflections" id="reflections"><h2>Reflections</h2>${d.cards.map(c => `
        <button class="rmini" data-a="viewCard:${c.id}" style="--gc:${(GUIDES[c.guide] || GUIDES.Freud).c}"><small>${c.guide} · ${short(c.date)}</small><b${c.fields.title ? ' translate="no"' : ''}>${esc(c.fields.title || 'Reflection')}</b><span translate="no">${esc(c.fields.reading)}</span></button>`).join('')}</section>` : ''}
      <nav class="pager"><button data-a="nav:${older ? older.id : ''}" ${older ? '' : 'disabled'} aria-label="Older dream">‹</button><span></span><button data-a="nav:${newer ? newer.id : ''}" ${newer ? '' : 'disabled'} aria-label="Newer dream">›</button></nav>
      <p class="caption">${draft || d.picture ? (realPic(d) ? 'AI picture, made from your scene. The petal badge is this dream’s imprint.' : 'Demo picture — the same sample scene for every dream, styled by rule.') : 'Petals drawn by rule from this dream’s tags — not an interpretation.'}</p>`;
  }


  /* ---------- Edit a kept dream ----------
     Through the 11.14 store: your first words never change; the text you save becomes a new version,
     and earlier versions stay in History. Nothing is written until you tap Save. */
  let ed = null, edFrom = '';
  const edSnap = e => JSON.stringify([e.text.trim(), e.title.trim(), e.date, [...e.chosen].sort(), e.extra.map(x => x.name + ':' + x.type).sort(), [...(e.types || [])].sort()]);
  function startEdit() {
    const d = D.byId(curId); if (!d) return;
    ed = { id: d.id, text: d.body, title: d.title, date: d.date, heldOriginal: d.original,
      chosen: d.tags.filter(t => D.THEMES[t]), extra: d.tags.filter(t => !D.THEMES[t]).map(name => ({ name, type: kindOf(d.kinds[name]) })), types: (d.types || []).slice(), xtype: 'person', saving: false };
    edFrom = edSnap(ed); go('edit'); document.querySelector('[data-e="text"]')?.focus({ preventScroll: true });
  }
  const edChanged = () => ed && edSnap(ed) !== edFrom;
  function edDirty() {
    if (view !== 'edit' || !ed) return;
    const b = document.getElementById('edSave'), ok = D.words(ed.text) > 0 && ed.date && edChanged();
    if (b) b.disabled = !ok || ed.saving;
    const m = document.getElementById('edMsg'); if (m) m.textContent = !D.words(ed.text) ? 'Write at least a few words to save.' : !ed.date ? 'Choose the night of the dream.' : '';
  }
  function edThreads() {
    const hits = D.themeHits(ed.text), keys = [...new Set([...Object.keys(hits), ...ed.chosen])].filter(k => D.THEMES[k]);
    return keys.map(k => `<button class="chip" aria-pressed="${ed.chosen.includes(k)}" data-a="tag:${k}">${I.swatch(k)}${k}<small>${esc((hits[k] || []).join(', ') || 'kept before')}</small></button>`).join('') || '<span class="note">None matched</span>';
  }
  function editV() {
    const d = D.byId(ed.id), next = d ? d.versions.length + 1 : 1;
    return `
      <header class="top"><button data-a="editCancel">Cancel</button><span>Edit dream</span></header>
      <div class="stage" style="height:10vh"></div>
      <section class="paper">
        <div class="pmeta"><input data-e="title" value="${esc(ed.title)}" placeholder="Title — later is fine" aria-label="Title" autocomplete="off" maxlength="80"></div>
        <span class="lbl">Night of the dream</span><input type="date" class="datepick on" data-e="date" value="${ed.date}" max="${D.today}" aria-label="Night of the dream">
        <span class="lbl">The dream</span>
        <textarea class="reading edit" data-e="text" aria-label="Dream text">${esc(ed.text)}</textarea>
        <div class="threads">
          <div class="th-head"><span id="pv">${preview(ed)}</span><p>Tags</p></div>
          <div class="chips" id="edchips">${edThreads()}</div>
        </div>
        <div class="extra" id="dtypes">${typeBlock(ed)}</div>
        <div class="extra" id="extra">${extraBlock(ed)}</div>
        <div class="row"><button class="pill big" id="edSave" data-a="editSave" disabled>Save changes</button><button class="tlink" data-a="editCancel">Cancel</button></div>
        <p class="note" id="edMsg" role="status"></p>
      </section>`;
  }
  async function saveEdit() {
    if (!ed || ed.saving || !edChanged() || !D.words(ed.text)) return;
    ed.saving = true; edDirty();
    try {
      const d = await BStore.edit(ed.id, ed);
      ed = null; tab = 'gathered'; go('detail'); toast(I18n.t('Saved as version {n}', { n: d.versions.length }));
    } catch (e) {
      /* Nothing changed in the store; your edits stay on the page. */
      if (ed) { ed.saving = false; edDirty(); }
      const m = document.getElementById('edMsg'), why = e.message || 'Could not save.';
      if (m) m.textContent = sentences(why, /not been saved/.test(why) ? 'They are still on this page.' : 'Nothing was saved; your changes are still on this page.');
    }
  }
  function leaveEdit() { ed = null; closeSheet(); go(D.byId(curId) ? 'detail' : 'archive'); }

  /* Counts and lists in the interface language: "{n} versions" → "{n} 个版本". */
  const plural = (n, one, many) => I18n.t(n === 1 ? '{n} ' + one : '{n} ' + many, { n });
  const listOf = parts => parts.length > 1 ? parts.slice(0, -1).join(I18n.t(', ')) + I18n.t(' and ') + parts.at(-1) : parts[0] || '';
  /* Two sentences, each translated: a space between them in English, none in Chinese. */
  const sentences = (...xs) => xs.filter(Boolean).map(x => I18n.t(x)).join(I18n.locale() === 'zh-CN' ? '' : ' ');
  /* What leaves with a deletion, counted from what is actually kept. */
  function deleteSummary(d) {
    const parts = [plural(d.versions.length, 'version', 'versions')];
    if (d.pictures.length) parts.push(plural(d.pictures.length, 'picture', 'pictures'));
    if (d.cards.length) parts.push(plural(d.cards.length, 'reflection card', 'reflection cards'));
    return listOf(parts);
  }
  async function deleteDream() {
    const id = curId, d = D.byId(id); if (!d) return;
    const btn = sheetEl.querySelector('[data-a="deleteYes"]'); if (btn) { btn.disabled = true; btn.textContent = 'Deleting…'; }
    try {
      await BStore.remove(id);
      closeSheet(); dropChat(); picDrafts.delete(id); curId = null; go('archive'); toast('Deleted from this browser');
    } catch (e) {
      if (btn) { btn.disabled = false; btn.textContent = 'Delete'; }
      toast([e.message || 'Could not delete.', 'Nothing was removed.']);
    }
  }

  /* Backup and restore (11.14 format). The file is made in the browser; restoring asks first. */
  let restorePending = null;
  /* Real AI sheet: checking a code, and what went wrong last time. */
  let aiBusy = false, aiNote = '';
  const AI_CODE_ERR = { ACCESS_REQUIRED: 'That code didn’t work. Check it and try again.', RATE_LIMITED: 'Too many tries. Wait a few minutes, then try again.',
    MISSING_CONFIG: 'Real AI isn’t available on this server.', UNAVAILABLE: 'Couldn’t reach the server. Check your connection and try again.' };
  async function aiOn() {
    if (aiBusy) return; const v = document.getElementById('aiCode')?.value || '';
    aiBusy = true; aiNote = ''; openSheet('ai');
    try { await BAI.useCode(v); aiBusy = false; closeSheet(); render(); toast('Real AI is on'); }
    catch (e) { aiBusy = false; aiNote = AI_CODE_ERR[e.code] || AI_CODE_ERR.UNAVAILABLE; openSheet('ai'); const box = document.getElementById('aiCode'); if (box) { box.value = v; box.focus(); } }
  }
  async function backupNow() {
    const b = sheetEl.querySelector('[data-a="backupNow"]'); if (b) { b.disabled = true; b.textContent = 'Preparing…'; }
    try {
      const url = URL.createObjectURL(new Blob([await BStore.backup()], { type: 'application/json' }));
      const a = document.createElement('a'); a.href = url; a.download = `dreamstragm-backup-${D.today}.json`;
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast('Backup file ready in your downloads');
    } catch (e) { toast(e.message || 'Could not make a backup.'); }
    if (b && b.isConnected) { b.disabled = false; b.textContent = 'Download backup'; }
  }
  document.addEventListener('change', async e => {
    /* Filing a word under a family: kept in this browser for every dream (petal-library.js step 1). */
    if (e.target.dataset.file !== undefined) {
      const x = tgt()?.extra?.[Number(e.target.dataset.file)]; if (!x) return;
      PetalLibrary.fileUnder(x.name, e.target.value); redrawExtra();
      document.querySelector(`[data-file="${e.target.dataset.file}"]`)?.focus();
      toast(e.target.value ? I18n.t('{name} is now filed under {family}', { name: x.name, family: I18n.t(e.target.value) }) : I18n.t('{name} uses the automatic petal again', { name: x.name }));
      return;
    }
    if (e.target.id !== 'restoreFile') return;
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
    if (f.size > 30 * 1024 * 1024) { toast('This backup is too large (maximum 30 MB). Nothing was replaced.'); return; }
    try { const text = await f.text(); restorePending = { text, name: f.name, info: BStore.peek(text) }; openSheet('restore'); }
    catch (err) { toast(err.message || 'This file could not be read. Nothing was replaced.'); }
  });
  async function restoreNow() {
    if (!restorePending) return;
    const b = sheetEl.querySelector('[data-a="restoreYes"]'); if (b) { b.disabled = true; b.textContent = 'Restoring…'; }
    try {
      await BStore.restore(restorePending.text);
      restorePending = null; closeSheet(); ed = null; pub = null; dropChat(); picDrafts.clear(); curId = null;
      go('home'); toast(I18n.t('Restored {what} from the backup', { what: plural(D.dreams.length, 'dream', 'dreams') }));
    } catch (e) {
      if (b && b.isConnected) { b.disabled = false; b.textContent = 'Replace'; }
      toast(e.message || 'Could not restore. Nothing was replaced.');
    }
  }

  /* Export as Markdown: built here from what is kept, downloaded by your browser. Nothing is uploaded. */
  const xopt = { original: true, versions: false, cards: true };
  /* Earlier texts worth exporting: skip a version whose text the next one kept unchanged (a rename, say). */
  const earlier = d => d.versions.slice(0, -1).filter((v, i) => v.text !== d.versions[i + 1].text);
  const stamp = iso => new Date(iso).toLocaleString(I18n.intl(), { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  function markdown(d) {
    const L = [`# ${d.title || 'Untitled dream'}`, '', `Night of ${D.fmt(d.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`];
    if (d.tags.length) L.push(`Tags: ${d.tags.map(t => d.kinds[t] === 'person' || d.kinds[t] === 'place' ? `${t} (${d.kinds[t]})` : t).join(', ')}`);
    L.push('', `## The dream · version ${d.versions.length}`, '', d.body);
    if (xopt.original && d.original !== d.body) L.push('', '## Your first words', '', d.original);
    if (xopt.versions && earlier(d).length) {
      L.push('', '## Earlier texts');
      earlier(d).reverse().forEach(v => L.push('', `### Version ${v.n} · ${stamp(v.at)}`, '', v.text));
    }
    if (xopt.cards && d.cards.length) {
      L.push('', '## Reflections');
      d.cards.forEach(c => {
        L.push('', `### ${c.guide} · ${D.fmt(c.date, { day: 'numeric', month: 'short', year: 'numeric' })}${c.fields.title ? ' · ' + c.fields.title : ''}`);
        [...CARD_PARTS, ['fortune', 'Today’s fortune (demo line)']].filter(([k]) => c.fields[k]).forEach(([k, l]) => L.push('', `**${l}**`, '', c.fields[k]));
      });
      L.push('', '_The guide replies were demo questions and the fortune is a demo line, for fun._');
    }
    L.push('', '---', '_Exported from Dreamstragm._', '');
    return L.join('\n');
  }
  function exportMd() {
    const d = D.byId(curId); if (!d) return;
    const url = URL.createObjectURL(new Blob([markdown(d)], { type: 'text/markdown' }));
    const a = document.createElement('a'); a.href = url; a.download = `${d.date}-${(d.title || 'dream').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'dream'}.md`;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    closeSheet(); toast('Markdown file ready in your downloads');
  }

  /* ---------- Interpret: choose a guide → talk it through → keep a reflection card ----------
     The steps follow the 11.14 app. Here the guide does not call any AI: its replies are fixed
     questions built from your own words, labelled as demo, and it never says what the dream means.
     A card holds a quote from the dream, your own answers, and a reading you write yourself. */
  const GUIDES = {
    Freud: { c: '#ff7f66', line: 'Wishes and inner tensions', intro: 'Inspired by Freud. For personal reflection, not therapy.',
      opener: 'Which moment from this dream has stayed with you?', sub: 'Psychoanalytic reflection',
      asks: ['When you think of “{f}”, what did you want in that moment?', 'Does “{f}” remind you of anyone in your waking life?', 'What would you have done next, if nothing had stopped you?', 'Which part of this would you rather not look at?'] },
    Jung: { c: '#8f6cf0', line: 'Symbols and your own associations', intro: 'Inspired by Jung. Explore your own associations with the images.',
      opener: 'Which image stands out, and what does it bring to mind?', sub: 'Symbolic reflection',
      asks: ['If “{i}” could speak, what might it say to you?', 'Where else in your life has something like “{i}” appeared?', 'What comes up for you with “{f}”?', 'If you met this image again tonight, what would you ask it?'] },
    Folklore: { c: '#ffb08a', line: 'Chinese folk imagery and sayings', intro: 'Chinese folklore and imagery, for reflection and fun.',
      opener: 'Which image would you like to explore through Chinese folklore?', sub: 'Cultural entertainment',
      asks: ['Is there a story you grew up with that has “{i}” in it?', 'What does “{i}” bring to mind from festivals, sayings or old tales you know?', 'Would you like “{i}” to be a good sign or a warning — and why?', 'Is there a saying in your family that fits this dream?'] }
  };
  /* Fixed lines for the card's fortune, picked by date. Shown as a demo, for fun. */
  const FORTUNES = ['A small door opens where you did not expect one.', 'Keep a little light on for someone today.', 'Something you set down will be easy to pick up again.', 'Go slowly near water; listen more than you speak.', 'An old friend’s name may come up — answer it kindly.'];
  const CHAT_LIMIT = GuideAI.MAX_TURNS;
  let chat = null, cardDraft = null;
  /* Live (?ai=live) asks the server's guides; otherwise the stand-in below answers in the same shape. */
  const GAI = GuideAI.create({ live: () => BAI.live, fetcher: BAI.fetch, fail: P.get('fail') || '', wait: D.reduced ? 300 : 1100 });
  const dreamText = d => (d.body || d.original || '').trim();
  /* The dream as the chat shows it, cut into sentences exactly as written (joined back they give the same text),
     so one can be tapped and quoted. Chinese and English both split on their own full stops. */
  const roomText = d => d.body || d.original || '';
  function sentencesOf(text) {
    if (window.Intl?.Segmenter) return [...new Intl.Segmenter(undefined, { granularity: 'sentence' }).segment(text)].map(s => s.segment);
    return text.match(/[^.!?。！？\n]+[.!?。！？]*\s*|\n+/g) || [text];
  }
  /* What went wrong, in words; codes that need a server change share one line. */
  const SETUP = 'The AI guide isn’t set up on this server yet.';
  const CHAT_ERR = { TIMEOUT: 'The guide took too long to answer.', RATE_LIMITED: 'The guide is busy. Wait a moment, then try again.',
    INPUT_TOO_LONG: 'Keep each answer within 1,500 characters.', DREAM_TOO_LONG: 'This dream is too long for the guide: 8,000 characters at most.',
    CHAT_LIMIT: 'This conversation has reached 12 answers. Make a card, or start again.', REFUSED: 'The guide can’t answer this. Change your words and send again.',
    BILLING_REQUIRED: 'The AI account needs more credit.', ACCESS_REQUIRED: 'Real AI needs a valid access code. Check it in Settings.', MISSING_CONFIG: SETUP, AUTH_FAILED: SETUP, MODEL_UNAVAILABLE: SETUP, CONFIG_INVALID: SETUP };
  const chatError = code => CHAT_ERR[code] || 'The guide didn’t answer.';
  /* Leaving the dream or starting over stops anything still on its way. */
  function dropChat() { chat?.ctrl?.abort(); cardDraft?.ctrl?.abort(); chat = null; cardDraft = null; }
  const newChat = (dreamId, guide) => ({ dreamId, guide, msgs: [{ who: 'guide', text: I18n.t(GUIDES[guide].opener) }], typing: '', quote: '', open: true });
  /* Answers that got a reply (a failed or waiting one does not count yet). */
  const answered = c => c.msgs.filter(m => m.who === 'you' && !m.failed).length - (c.waiting ? 1 : 0);

  /* A short piece of your own reply, and an image word from it (or from the dream), for the next question. */
  function shortBit(text) {
    const first = text.replace(/\s+/g, ' ').trim().split(/[.!?;\n]/)[0].split(' ').slice(0, 7).join(' ');
    return first.replace(/[,:;—-]+$/, '');
  }
  function imageWord(text, dreamText) {
    for (const t of [text, dreamText]) { const h = D.themeHits(t); const k = Object.keys(h)[0]; if (k) return h[k][0]; }
    return shortBit(text).split(' ').slice(-2).join(' ');
  }
  function demoReply(c, said, quote = '') {
    const g = GUIDES[c.guide], d = D.byId(c.dreamId), n = c.msgs.filter(m => m.who === 'guide').length - 1;
    /* Only a quote: the demo picks up an image from it rather than half a sentence. */
    const img = imageWord(quote || said, d.body || d.original);
    return I18n.t(g.asks[n % g.asks.length]).replace('{f}', said ? shortBit(said) : img).replace('{i}', img);
  }

  function guides() {
    const d = D.byId(curId);
    return `
      <header class="top"><button data-a="back:detail">‹ ${esc(d.title || 'This dream')}</button><span>Interpret</span></header>
      <div class="stage short" id="stage"></div>
      <h1 class="g-h">Choose a guide</h1>
      <div class="guides">${Object.entries(GUIDES).map(([k, g]) => `
        <button class="gcard" data-a="guide:${k}" style="--gc:${g.c}">${AV === 'orb' ? '<span class="orb" aria-hidden="true"></span>' : `<span class="av av-${AV}">${GuideArt.draw(AV, k, g.c)}</span>`}<span><b>${k}</b><span>${g.line}</span></span></button>`).join('')}</div>
      <p class="note">${GAI.live ? 'Perspectives inspired by these traditions, not the people themselves. Replies are written by AI (OpenAI) from this dream and your answers, sent through this app’s server.' : 'Perspectives inspired by these traditions, not the people themselves. Demo: replies are questions built from your own words; nothing is sent anywhere.'}</p>`;
  }

  function room() {
    const c = chat, g = GUIDES[c.guide], d = D.byId(c.dreamId), replies = answered(c), full = replies >= CHAT_LIMIT && !c.failed;
    const canQuote = !c.waiting && !c.failed && !full, used = new Set(c.msgs.filter(m => m.who === 'you' && m.quote).map(m => m.quote));
    /* Each sentence is a button; the spaces between them stay plain text so the dream reads as it was written. */
    const sents = sentencesOf(roomText(d)).map((s, i) => {
      const t = s.trim(); if (!t) return esc(s);
      const lead = s.match(/^\s*/)[0], tail = s.slice(lead.length + t.length);
      return `${esc(lead)}<button class="sent${used.has(t) ? ' used' : ''}${c.flash === t ? ' flash' : ''}" data-a="quote:${i}" aria-pressed="${c.quote === t}" ${canQuote ? '' : 'disabled'}>${esc(t)}</button>${esc(tail)}`;
    }).join('');
    return `
      <header class="top"><button data-a="back:guides">‹ Guides</button><span>${c.guide}</span><button data-a="restart">Start again</button></header>
      <div class="stage room-stage" id="stage" style="--gc:${g.c}"></div>
      <p class="r-intro">${g.intro} <span>${GAI.live ? 'AI replies through this app’s server · cleared when you leave the dream.' : 'Demo · stays on this page and is cleared when you leave the dream.'}</span></p>
      <details class="r-dream" style="--gc:${g.c}" ${c.open ? 'open' : ''}><summary>${esc(d.title || I18n.t('This dream'))} · ${short(d.date)}</summary>${canQuote ? '<p class="r-hint">Tap a sentence to answer about it.</p>' : ''}<p class="r-sents" translate="no">${sents}</p></details>
      <div class="msgs" id="msgs" aria-live="polite" style="--gc:${g.c}">${c.msgs.map((m, i) => `<div class="msg ${m.who}${m.failed ? ' failed' : ''}">${m.who === 'guide' ? `<small>${c.guide}</small>` : ''}${m.quote ? `<button class="mq" data-a="seeQuote:${i}" translate="no">“${esc(m.quote)}”</button>` : ''}${m.text ? `<p translate="no">${esc(m.text)}</p>` : ''}${m.failed ? '<small class="unsent">Not sent</small>' : ''}</div>`).join('')}
        ${c.waiting ? `<div class="msg guide wait"><small>${c.guide}</small><p>Waiting for a reply…</p></div>` : ''}</div>
      ${c.failed ? `<div class="chaterr" role="alert"><p>${esc(I18n.t(chatError(c.failed.code)))}</p><div class="row">${c.failed.retry ? '<button class="pill" data-a="retryReply">Try again</button>' : ''}<button class="${c.failed.retry ? 'tlink' : 'pill'}" data-a="editFailed">Edit your answer</button></div></div>`
        : full ? `<p class="note">${esc(I18n.t(chatError('CHAT_LIMIT')))}</p>` : `
      ${c.note ? `<p class="note" role="alert">${esc(I18n.t(c.note))}</p>` : ''}
      ${c.quote ? `<div class="qchip" style="--gc:${g.c}"><span translate="no">“${esc(c.quote)}”</span><button class="x" data-a="unquote" aria-label="Remove quote">×</button></div>` : ''}
      <div class="say"><textarea id="say" rows="2" placeholder="Answer in your own words" aria-label="Your answer" ${c.waiting ? 'disabled' : ''}>${esc(c.typing || '')}</textarea>
        ${c.waiting ? `<button class="tlink" data-a="cancelReply">Cancel</button>` : `<button class="pill" data-a="send">Send</button>`}</div>`}
      ${replies > 0 ? `<div class="row"><button class="pill big" data-a="makeCard" ${c.waiting ? 'disabled' : ''}>Make a reflection card</button></div>` : ''}`;
  }

  /* The card face: guide colour, the dream's petals as a stamp, and only the parts that are filled in. */
  const CARD_PARTS = [['detail', 'Dream detail'], ['association', 'Your associations'], ['reading', 'One possible reading'], ['basis', 'What supports it'], ['question', 'A question to keep']];
  function cardFace(card, d) {
    const g = GUIDES[card.guide] || GUIDES.Freud, f = card.fields, ai = card.ai ?? card.isDemo === false;
    return `<article class="rcard" style="--gc:${g.c}">
      <header><span class="stamp" aria-hidden="true">${I.petals(d)}</span><small>${card.guide} · ${g.sub}</small><h3${f.title ? ' translate="no"' : ''}>${esc(f.title || 'Reflection')}</h3><time>${long(card.date)}</time></header>
      ${CARD_PARTS.filter(([k]) => (f[k] || '').trim()).map(([k, l]) => `<section><h4>${l}</h4><p translate="no">${esc(f[k])}</p></section>`).join('')}
      ${(f.fortune || '').trim() ? `<section class="fortune"><h4>Today’s fortune <small>${ai ? 'for fun' : 'for fun · demo line'}</small></h4><p translate="no">${esc(f.fortune)}</p></section>` : ''}
      ${ai ? '<footer class="rsrc">Drafted with AI</footer>' : ''}
    </article>`;
  }
  /* What a card needs before it can be kept; the reading is optional. */
  const CARD_NEEDS = { detail: 'dream detail', question: 'a question', fortune: 'a fortune' };
  const cardMissing = f => Object.keys(CARD_NEEDS).filter(k => !(f[k] || '').trim());
  const missingText = m => m.length ? I18n.t('To keep it, fill in: {list}.', { list: m.map(k => I18n.t(CARD_NEEDS[k])).join(I18n.t(', ')) }) : '';
  /* Sentence starters for the reading: an opening only, never a meaning. */
  const READ_STARTERS = ['Maybe it’s about…', 'It could stand for…', 'It reminds me of…', 'Part of me might be…'];
  function addStarter(i) {
    const ta = document.querySelector('[data-c="reading"]'), s = READ_STARTERS[Number(i)]; if (!ta || !s || !cardDraft) return;
    const zh = I18n.locale() === 'zh-CN', line = I18n.t(s).replace(/…+$/, zh ? '' : ' '), cur = ta.value.replace(/\s+$/, '');
    const sep = /[.!?。！？]$/.test(cur) ? (zh ? '' : ' ') : (zh ? '。' : '. ');
    ta.value = (cur ? cur + sep : '') + line;
    ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
    updateCard('reading', ta.value);
  }
  function cardV() {
    const c = cardDraft, d = D.byId(c.dreamId);
    const head = `<header class="top"><button data-a="leaveCard">‹ Conversation</button><span>Reflection card</span></header><div class="stage short" id="stage"></div>`;
    if (!c.fields && !c.error) return `${head}
      <section class="paper"><div class="drafting" role="status"><b>Drafting your card…</b><span>${GAI.live ? 'AI · from this conversation, through this app’s server' : 'Stand-in · from your own words, nothing sent'}</span></div>
        <div class="row"><button class="tlink" data-a="leaveCard">Cancel</button></div></section>`;
    if (!c.fields) return `${head}
      <section class="paper"><p class="notice" role="alert"><b>${esc(I18n.t(chatError(c.error.code)))}</b>Your conversation is still here.</p>
        <div class="row">${c.error.retry ? '<button class="pill big" data-a="retryCard">Try again</button>' : ''}<button class="${c.error.retry ? 'tlink' : 'pill big'}" data-a="rulesCard">Fill it in from my words</button><button class="tlink" data-a="leaveCard">Back to the conversation</button></div></section>`;
    const f = c.fields, missing = cardMissing(f);
    const field = (k, label, ph, hint, after = '') => `<label class="cf"><span>${label}${hint ? ` <small>${hint}</small>` : ''}</span><textarea data-c="${k}" rows="${k === 'title' ? 1 : 3}" maxlength="${k === 'title' ? 80 : 400}" placeholder="${ph}">${esc(f[k] || '')}</textarea></label>${after}`;
    const starters = `<div class="chips starters" role="group" aria-label="${I18n.t('Start the reading with')}">${READ_STARTERS.map((s, i) => `<button class="chip x" data-a="starter:${i}">${s}</button>`).join('')}</div>`;
    return `
      ${head}
      <div id="cardface">${cardFace(c, d)}</div>
      <section class="paper cedit">
        ${c.ai ? '<p class="note" style="margin-top:0">Drafted by AI from this conversation. Change anything before you keep it.</p>' : ''}
        ${field('title', 'Card title', 'A name for this card')}
        ${field('detail', 'Dream detail', 'A moment or image from the dream')}
        ${field('association', 'Your associations', 'What it brings to mind')}
        ${field('reading', 'One possible reading', 'In your own words — one way it could be read', 'optional', starters)}
        ${field('basis', 'What supports it', 'What in the dream or your answers points there', 'optional')}
        ${field('question', 'A question to keep', 'Something to carry into today')}
        ${field('fortune', 'Today’s fortune', 'A line for fun', c.ai ? 'for fun' : 'demo line, for fun')}
        <div class="row"><button class="pill big" data-a="keepCard" id="keepCard" ${missing.length ? 'disabled' : ''}>Keep with this dream</button><button class="tlink" data-a="toCircle">Share to Circle</button></div>
        <p class="note" id="cardMissing">${missingText(missing)}</p>
      </section>`;
  }
  function startCard() {
    const c = chat; if (!c || c.waiting || answered(c) < 1) return;
    cardDraft = { dreamId: c.dreamId, guide: c.guide, date: D.today, ai: GAI.live, fields: null, error: null };
    go('card'); draftCard();
  }
  async function draftCard() {
    const k = cardDraft, c = chat; if (!k || !c || k.ctrl) return;
    const d = D.byId(k.dreamId), ctrl = k.ctrl = new AbortController(); k.error = null; if (view === 'card') render();
    try {
      const f = await GAI.card({ guide: k.guide, dream: dreamText(d), msgs: c.msgs, signal: ctrl.signal, standIn: () => rulesCard(c, d) });
      if (cardDraft !== k || k.ctrl !== ctrl) return;
      k.fields = f; k.date = D.today;
    } catch (e) {
      if (cardDraft !== k || k.ctrl !== ctrl || GuideAI.isCancel(e)) return;
      k.error = { code: e.code || 'UNAVAILABLE', retry: !!e.retry };
    } finally {
      if (cardDraft === k && k.ctrl === ctrl) { k.ctrl = null; if (view === 'card') render(); }
    }
  }
  /* The stand-in's card: your own words and the dream's, placed by rule; the reading is left for you. */
  function rulesCard(c, d) {
    const mine = c.msgs.filter(m => m.who === 'you' && !m.failed), yours = mine.map(m => m.text.trim()).filter(Boolean), quoted = mine.find(m => m.quote)?.quote;
    const asked = c.msgs.filter(m => m.who === 'guide').map(m => m.text), text = d.body || d.original;
    /* Detail: the dream's own sentence that holds the image you talked about. */
    const img = imageWord(yours[0] || '', text).toLowerCase(), sentences = D.tidy(text).sentences;
    const detail = quoted || sentences.find(x => x.toLowerCase().includes(img)) || sentences[0] || '';
    return { title: d.title || '', detail: detail.slice(0, 400), association: yours.join(' ').slice(0, 400), reading: '', basis: '',
      question: (asked[asked.length - 1] || '').slice(0, 400), fortune: I18n.t(FORTUNES[D.hash(D.today + c.guide) % FORTUNES.length]) };
  }
  async function keepCard() {
    const c = cardDraft; if (!c) return;
    const fields = {}; for (const [k, v] of Object.entries(c.fields)) { const t = v.trim(); if (t) fields[k] = t; }
    try { await BStore.addCard(c.dreamId, c.guide, fields, c.date, !c.ai); }
    catch (e) { toast(e.message || 'The card could not be kept.'); return; }
    cardDraft = null; chat = null; field.clearThreads(); curId = c.dreamId; go('detail');
    toast('Kept with this dream'); document.getElementById('reflections')?.scrollIntoView({ block: 'center', behavior: D.reduced ? 'auto' : 'smooth' });
  }
  function sendReply() {
    const c = chat, box = document.getElementById('say'), raw = box?.value || '', text = raw.trim(), quote = c?.quote || '';
    /* A tapped sentence alone is an answer too: "this one". */
    if (!c || (!text && !quote) || c.waiting || c.failed) return;
    /* Too long never leaves the page: the words stay in the box to shorten. */
    if (GuideAI.said({ text, quote }).length > GuideAI.MAX_MESSAGE) { c.typing = raw; c.note = chatError('INPUT_TOO_LONG'); renderRoom(true); return; }
    c.msgs.push({ who: 'you', text, quote }); c.typing = ''; c.quote = ''; c.note = '';
    ask(c, text, quote);
  }
  /* Sends the last answer and waits. Only a reply that arrives adds anything; a failed answer stays, marked, to retry or edit. */
  async function ask(c, text, quote = '') {
    const ctrl = c.ctrl = new AbortController();
    c.waiting = true; field.kick = .8; renderRoom();
    try {
      const reply = await GAI.reply({ guide: c.guide, dream: dreamText(D.byId(c.dreamId)), msgs: c.msgs, signal: ctrl.signal, standIn: () => demoReply(c, text, quote) });
      if (chat !== c || c.ctrl !== ctrl) return;
      c.msgs.push({ who: 'guide', text: reply, demo: !GAI.live }); field.kick = 1;
    } catch (e) {
      if (chat !== c || c.ctrl !== ctrl || GuideAI.isCancel(e)) return;
      const last = c.msgs[c.msgs.length - 1]; if (last?.who === 'you') last.failed = true;
      c.failed = { code: e.code || 'UNAVAILABLE', retry: !!e.retry };
    } finally {
      if (chat === c && c.ctrl === ctrl) { c.ctrl = null; c.waiting = false; if (view === 'room') renderRoom(true); }
    }
  }
  function renderRoom(focus) {
    render(); const m = document.getElementById('msgs');
    m?.lastElementChild?.scrollIntoView({ block: 'nearest', behavior: D.reduced ? 'auto' : 'smooth' });
    if (focus) document.getElementById('say')?.focus({ preventScroll: true });
  }

  /* ---------- Render ---------- */
  let swapIn = false, firstHome = true;
  function render() {
    clearInterval(liveTimer);
    document.body.className = 'v-' + view + (field.mode === 'grey' ? ' grey' : '');
    app.innerHTML = ({ home, archive, patterns, circle, record, review: reviewV, detail, edit: editV, publish: publishV, pubPreview: pubPreviewV, guides, room, card: cardV })[view]();
    swapIn = false; if (view === 'home') firstHome = false;
    requestAnimationFrame(() => field.resize());
    bindStage(); greet.mount();
    if (view === 'record') { growPetals(S.draft.text, true); requestAnimationFrame(centreOnStage); }
    if (view === 'record' && rec === 'recording') liveTranscript();
    if (view === 'detail') bindSwipe();
    if (view === 'room') document.querySelector('.r-dream')?.addEventListener('toggle', e => { if (chat) chat.open = e.target.open; });
    if (view === 'edit') edDirty();
  }
  /* On the record page the light fills the screen; keep its heart on the petals. */
  function centreOnStage() {
    const s = document.getElementById('stage'), c = cv.getBoundingClientRect(); if (!s || !c.height) return;
    const r = s.getBoundingClientRect();
    field.center = { x: .5, y: (r.top + r.height * .5 - c.top) / c.height }; if (D.reduced) field.still();
  }
  const DEPTH = { home: 0, archive: 1, patterns: 1, circle: 1, record: 1, review: 2, detail: 2, edit: 3, publish: 3, pubPreview: 4, guides: 3, room: 4, card: 5 };
  const go = v => {
    const from = view; view = v; placeField(); render(); window.scrollTo(0, 0);
    if (D.reduced || from === v) return;
    const dir = (DEPTH[v] ?? 1) >= (DEPTH[from] ?? 1) ? 1 : -1;
    /* Animate the page's own children, not #app, so the fixed dock is not dragged along. */
    [...app.children].filter(el => !el.classList.contains('doors-dock')).forEach((el, i) =>
      el.animate([{ opacity: 0, transform: `translateX(${dir * 22}px)` }, { opacity: 1, transform: 'none' }],
        { duration: 360, delay: Math.min(i, 4) * 25, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
  };
  function placeField() {
    if (view === 'home') field.set('idle', { x: .62, y: .45 }, .3);
    if (view === 'record') field.set(rec === 'recording' ? 'listen' : 'idle', { x: .5, y: .24 }, .2);
    if (['detail', 'edit', 'archive', 'patterns', 'circle', 'publish', 'pubPreview'].includes(view)) field.set('idle', { x: .3, y: .35 }, .18);
    if (['guides', 'room', 'card'].includes(view)) field.set('idle', { x: .5, y: .3 }, .2);
  }

  /* Live transcript. If no new words arrive for 6 s, a recall question floats up in the light —
     at most twice per dream, so it nudges without interrupting. */
  function liveTranscript() {
    if (V.on) return liveHeard();
    const el = document.getElementById('live'), timer = document.getElementById('timer');
    let shown = 0, lastNew = performance.now();
    if (S.draft.textBase) el.innerHTML = esc(S.draft.textBase) + ' ';
    const tick = () => {
      const r = D.liveText(S.draft, sig);
      timer.textContent = 'Listening · ' + D.mmss(r.secs);
      if (r.added.length > shown) { lastNew = performance.now(); if (cue && performance.now() > cueHold) setCue(''); growPetals(r.text); }
      else if (!cue && autoCues < 2 && performance.now() - lastNew > 6000) { autoCues++; lastNew = performance.now(); setCue(CUES[cueIdx++ % CUES.length]); }
      if (!r.added.length && !S.draft.textBase) { el.innerHTML = `<span class="wait">${I18n.t('Listening… start anywhere.')}</span>`; return; }
      if (shown === 0 && !S.draft.textBase) el.innerHTML = '';
      while (shown < r.added.length) { const s = document.createElement('span'); s.className = 'w'; s.textContent = r.added[shown++] + ' '; el.append(s); }
      el.scrollTop = el.scrollHeight;
    };
    tick(); liveTimer = setInterval(tick, 120);
  }
  function liveHeard() {
    const el = document.getElementById('live'), timer = document.getElementById('timer'), base = S.draft.textBase;
    let last = null, lastNew = performance.now();
    const tick = () => {
      timer.textContent = 'Listening · ' + D.mmss(S.draft.secs + V.elapsed());
      const h = V.heard(), said = V.join(h.final, h.interim), now = performance.now();
      if (said === last) {
        if (!cue && autoCues < 2 && now - lastNew > 6000) { autoCues++; lastNew = now; setCue(CUES[cueIdx++ % CUES.length]); }
        return;
      }
      if (last !== null) { lastNew = now; if (cue && now > cueHold) setCue(''); }
      last = said; growPetals(V.join(base, said));
      if (!said && !base) { el.innerHTML = `<span class="wait">${I18n.t('Listening… start anywhere.')}</span>`; return; }
      el.innerHTML = esc(V.join(base, h.final)) + (h.interim ? (base || h.final ? ' ' : '') + `<span class="interim">${esc(h.interim)}</span>` : '');
      el.scrollTop = el.scrollHeight;
    };
    tick(); liveTimer = setInterval(tick, 120);
  }
  function setCue(text) {
    cue = text;
    app.querySelectorAll('.cue').forEach(c => c.setAttribute('aria-pressed', c.dataset.a === 'cue:' + text));
    const st = document.getElementById('stage'); if (!st) return;
    const old = st.querySelector('.cue-show');
    if (old) { old.classList.add('out'); setTimeout(() => old.remove(), D.reduced ? 0 : 400); }
    if (text) { st.insertAdjacentHTML('beforeend', `<p class="cue-show">${esc(text)}</p>`); field.kick = 1; }
  }

  function bindSwipe() {
    const el = document.getElementById('swipe'); let x0 = null;
    el.addEventListener('pointerdown', e => { if (!e.target.closest('#dtitle')) x0 = e.clientX; });
    el.addEventListener('pointerup', e => {
      if (x0 === null) return; const dx = e.clientX - x0; x0 = null;
      if (Math.abs(dx) < 8 && e.target.closest('#dimp')) { zoom(D.byId(curId)); return; }
      const { older, newer } = D.neighbours(curId);
      if (dx < -50 && older) nav(older.id); if (dx > 50 && newer) nav(newer.id);
    });
  }
  function nav(id) { curId = id; swapIn = !D.reduced; render(); }

  /* Tap the imprint or picture: it grows out of its place to fill the screen; tap anywhere to put it back. */
  function zoom(d) {
    if (!d || painting.has(d.id) || document.querySelector('.zoom')) return;
    const from = document.getElementById('dimp').getBoundingClientRect();
    const z = document.createElement('div');
    z.className = 'zoom'; z.setAttribute('role', 'dialog'); z.setAttribute('aria-modal', 'true'); z.setAttribute('aria-label', d.picture || picDrafts.has(d.id) ? 'Picture' : 'Imprint');
    z.innerHTML = `<figure>${I.art(artOf(d), 'zbig')}<figcaption><b${d.title ? ' translate="no"' : ''}>${esc(d.title || 'Untitled')}</b><span>${picDrafts.has(d.id) ? (realPic(d) ? 'Not kept yet — AI picture, made from your scene.' : 'Not kept yet — demo picture, styled by rule.') : d.picture ? (realPic(d) ? 'AI picture, made from your scene.' : 'Demo picture — the same sample scene for every dream.') : 'Petals drawn by rule from this dream’s tags.'}</span></figcaption></figure><button class="zx" aria-label="Close">Tap anywhere to close</button>`;
    document.body.append(z);
    const art = z.querySelector('svg'), to = art.getBoundingClientRect();
    const fromT = `translate(${from.left + from.width / 2 - (to.left + to.width / 2)}px,${from.top + from.height / 2 - (to.top + to.height / 2)}px) scale(${from.width / to.width})`;
    const ease = { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' };
    if (!D.reduced) { art.animate([{ transform: fromT }, { transform: 'none' }], ease); z.animate([{ backgroundColor: 'transparent' }, {}], ease); }
    z.querySelector('.zx').focus({ preventScroll: true });
    const close = () => {
      removeEventListener('keydown', esc_);
      if (D.reduced) { z.remove(); return; }
      art.animate([{ transform: 'none' }, { transform: fromT }], { ...ease, duration: 340, fill: 'forwards' });
      z.animate([{}, { backgroundColor: 'transparent' }], { duration: 340, fill: 'forwards' }).onfinish = () => z.remove();
      z.querySelector('figcaption').style.opacity = 0; z.querySelector('.zx').style.opacity = 0;
    };
    const esc_ = e => { if (e.key === 'Escape') close(); };
    z.addEventListener('click', close, { once: true }); addEventListener('keydown', esc_);
  }

  async function startRec() {
    D.beginRec(S.draft); rec = 'recording'; view = 'record'; cue = ''; voiceErr = '';
    if (realVoice()) {
      V.start({ lang: I18n.locale() === 'zh-CN' ? 'zh-CN' : 'en-US', onError: voiceStopped, onMode: () => { if (view === 'record') document.getElementById('vnote')?.replaceWith(htmlEl(voiceNote())); } });
      placeField(); render(); return;
    }
    await sig.start(D.useMic); placeField(); render();
  }
  function stopRec() {
    if (V.on && S.draft) {
      const d = S.draft, secs = V.elapsed(), said = V.stop();
      d.secs += secs;
      if (said) { d.text = V.join(d.textBase, said); d.transcript = V.join(d.transcript, said); }
    } else if (V.on) V.stop();
    if (sig.on) { D.endRec(S.draft, sig); S.draft.transcript = D.sampleWords.slice(0, S.draft.wordIdx).join(' '); }
    rec = 'stopped'; if (view === 'record') field.set('idle');
  }
  /* Listening ended on its own (permission, connection, no microphone): keep what was heard, say why. */
  function voiceStopped(code) {
    if (rec !== 'recording') return;
    stopRec(); voiceErr = code; cue = '';
    if (view === 'record') render();
  }
  const htmlEl = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
  /* Leaving the app mid-sentence stops listening; what was heard stays. */
  document.addEventListener('visibilitychange', () => { if (document.hidden && V.on) { stopRec(); if (view === 'record') render(); } });

  async function startTidy() {
    const my = ++token; review = { state: 'processing' }; rtab = 'gathered'; view = 'review';
    field.set('gather', { x: .5, y: .45 }); render(); window.scrollTo(0, 0);
    if (D.words(S.draft.text) < 4) { review = { state: 'empty' }; field.set('idle'); render(); return; }
    /* Write the words down first, as this dream's unfinished input, then gather. */
    try {
      S.draft.dreamId = await BStore.hold(S.draft);
      S.draft.held = S.draft.text.trim(); S.draft.heldOriginal = S.draft.heldOriginal || D.byId(S.draft.dreamId)?.original || S.draft.held;
    } catch (e) {
      if (my !== token || view !== 'review') return;
      review = { state: 'failed', why: e.message || 'Local storage refused the save.' }; field.set('grey'); render(); return;
    }
    if (my !== token || view !== 'review') return;
    /* Tidy-up through 11.14's client (ai.js): the app's server with ?ai=live, otherwise the stand-in. */
    const sent = S.draft.text;
    if (sent.length > BAI.MAX) { review = { state: 'failed', code: 'INPUT_TOO_LONG', msg: BAI.messages.INPUT_TOO_LONG, unsent: true }; field.set('grey'); render(); return; }
    if (BAI.busy()) { BAI.cancel(); for (let i = 0; i < 50 && BAI.busy(); i++) await new Promise(r => setTimeout(r, 20)); }
    if (my !== token || view !== 'review') return;
    S.draft.suggested = [];
    BAI.tidy(sent).then(data => {
      if (my !== token || view !== 'review') return;
      /* Threads (the petals' colours) still come from the words by rule, so each one can be traced to a word. */
      const r = { text: data.organizedText, hits: D.themeHits(sent), removed: BAI.live ? [] : D.tidy(sent).removed };
      /* Every matched thread starts kept; tap one to let it go. */
      S.draft.chosen = S.draft.chosen.filter(k => r.hits[k]);
      if (!S.draft.chosen.length) S.draft.chosen = Object.keys(r.hits);
      /* Suggested people and places wait, unchosen, until you add them. Other kinds are not used in B. */
      const have = new Set((S.draft.extra || []).map(e => e.name.toLowerCase()));
      S.draft.suggested = data.suggestedTags.filter(t => (t.type === 'person' || t.type === 'place') && !have.has(t.name.toLowerCase())).map(t => ({ name: t.name, type: t.type }));
      S.draft.gathered = r.text; S.draft.reviewed = true;
      review = { state: 'result', result: r };
      field.set('idle', { x: .5, y: .35 }, .2); render();
    }, e => {
      if (my !== token || view !== 'review') return;
      review = { state: 'failed', code: BAI.codeOf(e.message), msg: e.message }; field.set('grey'); render();
    });
  }

  /* Keeping a dream: the light condenses, the imprint blooms out of it, then settles
     into its place on the dream's page. No overlay — one continuous movement. */
  let saving = false;
  async function doSave(asWritten) {
    if (saving || !S.draft) return;
    saving = true; token++;
    /* Kept without reaching the confirm page (from writing, or after a failed tidy-up):
       the matched themes come along, as they would have started there. */
    if (!S.draft.reviewed) S.draft.chosen = D.themes(S.draft.text);
    const gathered = !asWritten && view === 'review' && review.state === 'result' ? (S.draft.gathered || '').trim() || null : null;
    let dream;
    /* Nothing blooms until the store has written the dream; on failure the draft stays as it was. */
    try { stopRec(); dream = await BStore.keep(S.draft, gathered); S.draft = null; }
    catch (e) { toast(e.message || 'Could not keep this dream. Your words are still here.'); return; }
    finally { saving = false; }
    const where = BStore.persistent ? 'Saved on this browser' : 'Not kept after a refresh';
    if (D.reduced) { field.clearThreads(); curId = dream.id; tab = 'gathered'; go('detail'); toast(I18n.t('Kept · {where}', { where: I18n.t(where) })); return; }
    field.set('condense', { x: .5, y: .45 });
    window.scrollTo(0, 0);
    app.classList.add('leaving');
    /* Bloom exactly where the light condenses. */
    const fr = cv.getBoundingClientRect(), size = 180, x0 = fr.left + fr.width * .5 - size / 2, y0 = fr.top + fr.height * .45 - size / 2;
    const fly = document.createElement('div');
    fly.className = 'fly'; fly.setAttribute('role', 'status');
    fly.style.cssText = `left:${x0}px;top:${y0}px;width:${size}px;height:${size}px`;
    /* Rings and sparks take the dream's own thread colours. */
    const cols = I.threadsOf(dream).map(k => I.look(k).c);
    if (!cols.length) cols.push(I.NONE.c);
    const rings = [0, 1].map(i => `<i class="burst" style="--bc:${cols[i % cols.length]};--bd:${.75 + i * .28}s"></i>`).join('');
    const sparks = Array.from({ length: 12 }, (_, i) => `<i class="spark" style="--a:${i * 30 + (i % 2) * 11}deg;--r:${84 + (i % 3) * 18}px;--bc:${cols[i % cols.length]};--sd:${.72 + (i % 4) * .04}s"></i>`).join('');
    fly.innerHTML = `${rings}${sparks}<div class="spin">${I.petals(dream, 'imprint grow')}</div><b>Kept.<small>${where}</small></b>`;
    setTimeout(() => { document.body.append(fly); field.kick = 1.6; }, 500);
    setTimeout(() => { field.kick = 1.2; }, 1250);
    setTimeout(() => {
      field.clearThreads(); curId = dream.id; tab = 'gathered';
      app.classList.remove('leaving');
      view = 'detail'; placeField(); render(); document.body.classList.add('arriving');
      const t = document.getElementById('dimp').getBoundingClientRect();
      fly.classList.add('go');
      fly.style.transform = `translate(${t.left - x0}px,${t.top - y0}px) scale(${t.width / size})`;
      setTimeout(() => { fly.remove(); document.body.classList.remove('arriving'); }, 750);
    }, 2500);
  }

  /* The picture develops in place, inside the imprint. It finishes even if you look elsewhere. */
  /* When it has developed, you decide: keep it, try another, or let it go. Only Keep writes anything. */
  /* With real AI on, the scene and style go to the image service through this app's server, and the
     picture that comes back develops in the circle. Otherwise the sample scene is styled by rule. */
  const PIC_ERR = {
    ACCESS_REQUIRED: 'The access code was not accepted. Check it in Settings → Real AI.',
    RATE_LIMITED: 'Too many pictures just now. Try again in a few minutes.',
    REFUSED: 'The image service declined this scene. Try describing it another way.',
    TIMEOUT: 'The picture took too long. Try again.',
    OFFLINE: 'No connection. Try again when you are online.',
    SERVER: 'Pictures aren’t available on this server right now.',
    UNAVAILABLE: 'The picture could not be made. Try again.'
  };
  async function fetchPicture(scene, style) {
    let r;
    try {
      r = await BAI.fetch('/api/image', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ description: scene, style }) });
    } catch { throw Object.assign(new Error('OFFLINE'), { code: 'OFFLINE' }); }
    if (!r.ok) {
      let code = ''; try { const j = await r.json(); code = j.error?.code || j.error || ''; } catch { /* not JSON */ }
      if (['MISSING_CONFIG', 'AUTH_FAILED', 'MODEL_UNAVAILABLE', 'BILLING_REQUIRED', 'CONFIG_INVALID', 'BAD_ORIGIN'].includes(code)) code = 'SERVER';
      throw Object.assign(new Error(code || 'UNAVAILABLE'), { code: PIC_ERR[code] ? code : r.status === 401 ? 'ACCESS_REQUIRED' : 'UNAVAILABLE' });
    }
    const blob = await r.blob();
    if (!blob.size || !/^image\//.test(blob.type)) throw Object.assign(new Error('UNAVAILABLE'), { code: 'UNAVAILABLE' });
    return blob;
  }
  function paint(id) {
    const d = D.byId(id); if (!d || painting.has(id)) return;
    const style = pstyle, scene = (sheetEl.querySelector('.scene')?.value || '').trim() || d.body.slice(0, 1200);
    const real = BAI.live;
    let got = {};
    const until = real ? fetchPicture(scene, style).then(blob => { got = { blob, url: URL.createObjectURL(blob) }; return got.url; }) : null;
    picDrafts.delete(id); painting.add(id); closeSheet(); render();
    const say = t => { const s = document.getElementById('dstatus'); if (s && view === 'detail' && curId === id) s.textContent = I18n.t(t); };
    I.develop(document.getElementById('dimp'), d, {
      style, until,
      phase: p => say(p === 'dev' ? 'Developing…' : real ? 'Painting your dream — this can take a minute…' : 'Painting your dream…'),
      fail: e => {
        painting.delete(id);
        if (view === 'detail' && curId === id) render();
        toast([PIC_ERR[e.code] || PIC_ERR.UNAVAILABLE, 'Nothing was kept.']);
      },
      done: () => {
        painting.delete(id); picDrafts.set(id, { style, scene, ...got });
        if (view === 'detail' && curId === id) { render(); document.querySelector('[data-a="keepPic"]')?.focus({ preventScroll: true }); }
        else toast('Your picture is ready — open the dream to keep it');
      }
    });
  }
  async function keepPic() {
    const id = curId, d = D.byId(id), p = picDrafts.get(id); if (!d || !p) return;
    const b = document.querySelector('[data-a="keepPic"]'); if (b) { b.disabled = true; b.textContent = 'Keeping…'; }
    try {
      if (p.blob) await BStore.addPhoto(id, p.blob, p.style, p.scene);
      else await BStore.addPicture(id, I.picture(d, 'big', p.style), p.style, p.scene);
      picDrafts.delete(id); if (view === 'detail' && curId === id) render(); toast('Picture kept with this dream');
    } catch (e) {
      /* Not written: the picture stays on offer. */
      if (b) { b.disabled = false; b.textContent = 'Keep this picture'; }
      toast([e.message || 'The picture could not be kept.', 'It is still here.']);
    }
  }

  /* Editing the card updates its face and whether it can be kept, without re-rendering the fields. */
  function updateCard(k, v) {
    cardDraft.fields[k] = v;
    const face = document.getElementById('cardface'); if (face) face.innerHTML = cardFace(cardDraft, D.byId(cardDraft.dreamId));
    const missing = cardMissing(cardDraft.fields);
    const b = document.getElementById('keepCard'); if (b) b.disabled = !!missing.length;
    const m = document.getElementById('cardMissing'); if (m) m.textContent = missingText(missing);
  }
  function letGo() { S.draft = null; cue = ''; field.clearThreads(); go('home'); toast('Let go of that draft'); }
  /* Pick up a dream whose words were saved before gathering (e.g. after a refresh). */
  function resumeHeld(id) {
    const x = D.byId(id), p = x?.pendingDraft; if (!p) return;
    S.draft = {
      id: 'n' + Date.now(), dreamId: id, date: p.date, title: p.title, text: p.text, mode: 'text', secs: 0, wordIdx: 0,
      chosen: p.tags.filter(t => D.THEMES[t]), extra: p.tags.filter(t => !D.THEMES[t]).map(name => ({ name, type: kindOf(x.kinds[name]) })),
      transcript: p.transcriptText, held: p.text.trim(), heldOriginal: x.original
    };
    autoCues = 0; rec = 'stopped'; cue = ''; go('record');
  }
  /* Leaving the page with words that were never written down: let the browser ask first. */
  addEventListener('beforeunload', e => { const d = S.draft; if ((d && d.text.trim() && d.text.trim() !== d.held) || edChanged() || picDrafts.size || pubChanged()) { e.preventDefault(); e.returnValue = ''; } });

  function toast(m) { document.querySelectorAll('.toast').forEach(x => x.remove()); const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = Array.isArray(m) ? sentences(...m) : m; document.body.append(t); setTimeout(() => t.remove(), 1800); }

  /* ---------- Sleep sound ---------- */
  let chipTimer;
  function soundChip() {
    document.querySelector('.sndchip')?.remove();
    const s = Sound.state(); if (!s.on) return;
    const c = document.createElement('div'); c.className = 'sndchip'; c.setAttribute('role', 'status');
    c.innerHTML = `<span>${esc(s.label)}${s.minutes ? ` · off in ${s.minutes} min` : ''}</span><button data-a="sheet:sound">Change</button>`;
    document.body.append(c); clearTimeout(chipTimer); chipTimer = setTimeout(() => c.remove(), 5000);
  }
  Sound.onChange(s => {
    const b = document.getElementById('soundBtn'); if (b) { b.classList.toggle('on', s.on); b.setAttribute('aria-label', I18n.t(s.on ? 'Sleep sound, playing' : 'Sleep sound')); }
    if (!s.on) document.querySelector('.sndchip')?.remove();
    if (sheetKind === 'sound' && !sheetEl.hidden) openSheet('sound');
  });

  /* ---------- Sheets ---------- */
  function closeSheet() { sheetEl.hidden = true; sheetKind = ''; }
  function openSheet(kind, extra) {
    const d = curId && D.byId(curId); let body = '';
    if (kind === 'paint') body = `<h3>${picDrafts.has(d.id) ? 'Try another picture' : 'Make a picture'}</h3>
      <span class="lbl">Scene</span><textarea class="scene" aria-label="Scene description">${esc((picDrafts.get(d.id)?.scene || d.body).slice(0, 1200))}</textarea>
      <span class="lbl">Style</span><div class="seg">${STYLES.map(s => `<button aria-pressed="${pstyle === s}" data-a="pstyle:${s}">${s}</button>`).join('')}</div>
      <div class="row"><button class="pill big" data-a="paint">Paint it</button></div>
      ${picDrafts.has(d.id) ? '<p class="note">This replaces the picture you have not kept yet.</p>' : ''}
      <p class="note">${BAI.live ? 'Paint it sends this scene and the style to an AI image service (OpenAI) through this app’s server. It can take a minute.' : 'Demo: a sample scene, the same for every dream, styled by rule.'}</p>`;
    if (kind === 'pic' && d) { const p = d.pictures.find(x => x.id === extra); if (p) body = `<h3>Picture</h3><div class="art"><img class="big" src="${BStore.pictureUrl(p.id)}" alt="${p.style} picture of this dream"></div>
      <p><b>${p.style}</b> · ${I18n.t(p.from < d.versions.length ? 'made from version {n} (the text has changed since)' : 'made from version {n}', { n: p.from })} · ${I18n.t('kept {when}', { when: stamp(p.at) })}</p>
      ${p.scene ? `<span class="lbl">Scene</span><p class="pscene" translate="no">${esc(p.scene)}</p>` : ''}
      <p class="note">${p.isDemo === false ? 'Made by an AI image service (OpenAI) from the scene above.' : 'Demo picture — the same sample scene for every dream, styled by rule.'}</p>
      <div class="list"><button class="pill light" data-a="shared">Save to photos</button><button class="tlink" data-a="delPic:${p.id}">Remove this picture</button></div>`; }
    if (kind === 'delPic' && d) { const p = d.pictures.find(x => x.id === extra); if (p) body = `<h3>Remove this picture?</h3>
      <p>${sentences(I18n.t('The {style} picture is removed from this dream in this browser. It cannot be undone.', { style: I18n.t(p.style) }), I18n.t('Your dream, its versions and cards stay as they are; a copy you posted to Circle stays in Circle.'))}</p>
      <div class="list"><button class="pill danger" data-a="delPicYes:${p.id}">Remove</button><button class="pill light" data-a="viewPic:${p.id}">Keep it</button></div>`; }
    if (kind === 'card') { const c = d?.cards.find(x => x.id === extra); if (c) body = `<h3>Reflection</h3><div class="cardsheet">${cardFace(c, d)}</div>`; }
    if (kind === 'share') body = `<h3>Share</h3><div class="list"><button class="pill light" data-a="shared">Send the words</button><button class="pill light" data-a="shared">Send the ${d && d.picture ? 'picture' : 'imprint'}</button><button class="pill light" data-a="toCircle">Post to Circle</button></div>`;
    if (kind === 'date' && S.draft) {
      const dd = S.draft.date, nb = nightBefore(), other = dd !== D.today && dd !== nb;
      body = `<h3>Which night?</h3><div class="list">
        <button class="pill ${dd === D.today ? '' : 'light'}" data-a="when:${D.today}">Last night</button>
        <button class="pill ${dd === nb ? '' : 'light'}" data-a="when:${nb}">Night before last</button></div>
        <span class="lbl">Another night</span><input type="date" class="datepick${other ? ' on' : ''}" data-f="when" value="${other ? dd : ''}" max="${D.today}" aria-label="Pick another night">`;
    }
    if (kind === 'settings') body = `<h3>Settings</h3><div class="list">
        <button class="pill light" data-a="sheet:lang">Language · ${I18n.locale() === 'zh-CN' ? '简体中文' : 'English'}</button>
        <button class="pill light" data-a="sheet:ai">${BAI.live ? 'Real AI · On' : 'Real AI · Off'}</button>
        <button class="pill light" data-a="sheet:backup">Backup &amp; restore</button>
        <button class="pill light" data-a="sheet:privacy">Privacy</button>
        <button class="pill light" data-a="sheet:reset">Start over with sample dreams</button></div>`;
    if (kind === 'lang') body = `<h3>Language</h3><div class="opts">
        <button aria-pressed="${I18n.locale() === 'en'}" data-a="setLang:en" lang="en">English</button>
        <button aria-pressed="${I18n.locale() === 'zh-CN'}" data-a="setLang:zh-CN" lang="zh-CN">简体中文</button></div>
      <p class="note">Only the app’s own words change. Your dreams, titles, cards, conversations and posts stay as you wrote them.</p>`;
    /* Real AI: a code from the app's owner turns it on in this browser; the server checks it without any AI call. */
    if (kind === 'ai') body = BAI.hasCode() ? `<h3>Real AI</h3>
      <p>Real AI is on in this browser. The guides, reflection cards, tidy-up and pictures use AI (OpenAI) through this app’s server. Text is sent only when you use them.</p>
      <div class="list"><button class="pill light" data-a="aiOff">Turn off real AI</button></div>`
      : BAI.live ? `<h3>Real AI</h3><p>Real AI is on for this visit (?ai=live).</p>` : `<h3>Real AI</h3>
      <p>Without a code, the guides, reflection cards, tidy-up and pictures use a stand-in in this browser, and nothing is sent.</p>
      <span class="lbl">Access code</span><input class="datepick" id="aiCode" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" aria-label="Access code">
      <div class="row"><button class="pill big" data-a="aiOn" ${aiBusy ? 'disabled' : ''}>${aiBusy ? 'Checking…' : 'Turn on'}</button></div>
      ${aiNote ? `<p class="note" role="alert">${esc(I18n.t(aiNote))}</p>` : ''}`;
    if (kind === 'backup') body = `<h3>Backup &amp; restore</h3>
      <p>Keep the file private: it contains your dreams.</p>
      <div class="row"><button class="pill big" data-a="backupNow">Download backup</button></div>
      <span class="lbl">Restore from a backup</span>
      <label class="pill light filepick"><input type="file" id="restoreFile" accept="application/json,.json"><span>Choose a backup file</span></label>`;
    if (kind === 'restore' && restorePending) { const r = restorePending.info; body = `<h3>Replace with this backup?</h3>
      <p>${I18n.t('“{file}” holds {what}. Everything now in this browser will be replaced. This can’t be undone — download a backup first if you want to keep it.', { file: esc(restorePending.name), what: listOf([plural(r.dreams, 'dream', 'dreams'), r.posts && plural(r.posts, 'Circle post', 'Circle posts')].filter(Boolean)) })}</p>
      <div class="list"><button class="pill danger" data-a="restoreYes">Replace</button><button class="pill light" data-a="sheet:backup">Cancel</button></div>`; }
    if (kind === 'privacy') body = `<h3>Privacy</h3>
      <p>Your dreams, pictures, reflection cards and Circle posts are stored only in this browser, on this device. There is no account and no sync.</p>
      <p>${V.kind
        ? (BAI.live ? 'Text goes to OpenAI through this app’s server only when you ask: your note when you tap Gather it, the dream with your answers when you talk with a guide or make a card, and the scene when you paint a picture. Nothing else is sent. Circle is local too; nobody else sees your posts.' : 'This app’s server receives nothing: tidy-up, pictures and the guides are simulated here. Circle is local too; nobody else sees your posts.')
        : (BAI.live ? 'Text goes to OpenAI through this app’s server only when you ask: your note when you tap Gather it, the dream with your answers when you talk with a guide or make a card, and the scene when you paint a picture. Nothing else is sent. Voice is simulated here. Circle is local too; nobody else sees your posts.' : 'Nothing is sent anywhere: tidy-up, voice, pictures and the guides are simulated here. Circle is local too; nobody else sees your posts.')}</p>
      ${V.kind ? `<p>${V.kind === 'native' ? 'Voice: when you speak, Apple’s speech recognition turns it into text, on this iPhone when it can. The audio is never recorded or kept.' : 'Voice: when you speak, your browser turns it into text and may send the audio to its speech service (Google in Chrome, Apple in Safari). Dreamstragm never records or keeps the audio.'}</p>` : ''}
      <p class="note">Clearing this browser’s data removes them. Download a backup if you want to keep them.</p>`;
    if (kind === 'history' && d) {
      const mark = n => [...d.pictures.filter(p => p.from === n).map(p => I18n.t('{style} picture', { style: I18n.t(p.style) })), ...d.cards.filter(c => c.from === n).map(c => I18n.t('{guide} card', { guide: I18n.t(c.guide) }))];
      body = `<h3>History</h3>
        <div class="hist">${d.versions.slice().reverse().map((v, i, all) => {
          const prev = all[i + 1], same = prev && prev.text === v.text, made = mark(v.n);
          return `<details${i === 0 ? ' open' : ''}><summary><b>Version ${v.n}</b>${i === 0 ? '<em>current</em>' : ''}<small>${stamp(v.at)}</small></summary>
            ${same ? `<p class="note">Same text as version ${prev.n} — the title, night or tags changed.</p>` : `<div class="htext" translate="no">${esc(v.text)}</div>`}
            ${made.length ? `<p class="note">${I18n.t('Made from this version: {list}.', { list: made.join(I18n.t(', ')) })}</p>` : ''}</details>`; }).join('')}
          <details><summary><b>Your first words</b><small>${d.original === d.versions[0]?.text ? 'same as version 1' : ''}</small></summary><div class="htext" translate="no">${esc(d.original)}</div></details></div>
        ${d.isDemo ? '<p class="note">Sample dream: version 1 is its rule-based gathered text.</p>' : ''}`;
    }
    if (kind === 'export' && d) body = `<h3>Export</h3>
      <span class="lbl">Include</span><div class="opts">
        <button aria-pressed="${xopt.original}" data-a="xopt:original">Your first words</button>
        <button aria-pressed="${xopt.versions}" data-a="xopt:versions" ${earlier(d).length ? '' : 'disabled'}>Earlier texts${earlier(d).length ? ' · ' + earlier(d).length : ''}</button>
        <button aria-pressed="${xopt.cards}" data-a="xopt:cards" ${d.cards.length ? '' : 'disabled'}>Reflection cards${d.cards.length ? ' · ' + d.cards.length : ''}</button></div>
      <div class="row"><button class="pill big" data-a="exportMd">Download .md</button></div>
      <p class="note">The current text is always included. Pictures are not part of the file.</p>`;
    if (kind === 'delete' && d) body = `<h3>Delete this dream?</h3>
      <p>${I18n.t('“{title}”, with its {what}, will be removed from this browser. This can’t be undone. Anything already posted to Circle is managed there.', { title: esc(d.title || I18n.t('Untitled')), what: deleteSummary(d) })}</p>
      <div class="list"><button class="pill danger" data-a="deleteYes">Delete</button><button class="pill light" data-a="close">Keep it</button></div>`;
    if (kind === 'leavePub') body = `<h3>Leave without sharing?</h3><p>Nothing has been posted. What you chose here will be lost; your dream is not touched.</p>
      <div class="list"><button class="pill" data-a="leavePub">Leave</button><button class="pill light" data-a="close">Keep editing</button></div>`;
    if (kind === 'mention') body = `<h3>Mention a neighbour</h3><p>Sample neighbours only. Nobody is notified.</p>
      <div class="list">${NEIGHBOUR_NAMES.map(n => `<button class="pill light" data-a="mentionPick:${n}">@${n}</button>`).join('')}</div>`;
    if (kind === 'delPost') body = `<h3>Delete this post?</h3><p>It is removed from Circle in this browser. Your dream and its pictures and cards stay as they are.</p>
      <div class="list"><button class="pill danger" data-a="delPostYes:${extra}">Delete post</button><button class="pill light" data-a="close">Keep it</button></div>`;
    if (kind === 'leaveEdit') body = `<h3>Leave without saving?</h3><p>Your changes on this page will be lost. The kept dream is not touched.</p>
      <div class="list"><button class="pill" data-a="leaveEdit">Leave</button><button class="pill light" data-a="close">Keep editing</button></div>`;
    if (kind === 'restart') body = `<h3>Start again?</h3><p>This conversation will be cleared. Nothing from it has been kept.</p>
      <div class="list"><button class="pill" data-a="restartYes">Start again</button><button class="pill light" data-a="close">Keep talking</button></div>`;
    if (kind === 'discard') body = `<h3>Let go of this dream?</h3>
      <p>${S.draft?.dreamId ? 'Your words, and the copy saved before gathering, will be deleted from this browser.' : 'Your words won’t be kept.'}</p>
      <div class="list"><button class="pill" data-a="letgo">Let it go</button><button class="pill light" data-a="close">Keep writing</button></div>`;
    if (kind === 'reset') body = `<h3>Start over?</h3>
      <p>This deletes every dream kept in this browser and brings back the sample dreams. It can’t be undone.</p>
      <div class="list"><button class="pill" data-a="resetPreview">Delete and start over</button><button class="pill light" data-a="sheet:settings">Cancel</button></div>`;
    if (kind === 'sound') {
      const s = Sound.state();
      body = `<h3>Sleep sounds</h3>
        <div class="opts">${Object.entries(Sound.KINDS).map(([k, l]) => `<button aria-pressed="${s.kind === k}" data-a="skind:${k}">${l}</button>`).join('')}</div>
        <span class="lbl">Turn off after</span><div class="seg">${[15, 30, 60, 0].map(m => `<button aria-pressed="${s.minutes === m}" data-a="smin:${m}">${m ? m + ' min' : 'Never'}</button>`).join('')}</div>
        <div class="row"><button class="pill big" data-a="sound">${s.on ? 'Stop' : 'Play'}</button></div>`;
    }
    sheetKind = kind;
    sheetEl.innerHTML = `<div class="in" role="dialog" aria-modal="true"><div class="grab" aria-hidden="true"></div><button class="x" data-a="close">Close</button>${body}</div>`;
    sheetEl.hidden = false;
    bindSheetDrag(sheetEl.querySelector('.in'));
  }
  /* Pull a sheet down to close it. Short sheets drag from anywhere; tall ones from the handle and title. */
  let dragged = false;
  function bindSheetDrag(inEl) {
    const fits = inEl.scrollHeight <= inEl.clientHeight + 1;
    inEl.classList.toggle('dragall', fits);
    let y0 = null, t0 = 0, dy = 0;
    inEl.addEventListener('pointerdown', e => {
      if (e.button > 0 || e.target.closest('input,textarea,.seg,.opts')) return;
      if (!fits && !e.target.closest('.grab,h3')) return;
      y0 = e.clientY; t0 = performance.now(); dy = 0; dragged = false;
    });
    inEl.addEventListener('pointermove', e => {
      if (y0 === null) return;
      dy = Math.max(0, e.clientY - y0);
      if (dy > 6 && !dragged) { dragged = true; inEl.setPointerCapture(e.pointerId); inEl.style.animation = 'none'; }
      if (dragged) { inEl.style.transform = `translateY(${dy}px)`; sheetEl.style.background = `rgba(43,24,56,${.25 * Math.max(0, 1 - dy / 320)})`; }
    });
    const end = () => {
      if (y0 === null) return; y0 = null;
      if (!dragged) return;
      const fast = dy / Math.max(1, performance.now() - t0) > .6;
      if (dy > 90 || (fast && dy > 30)) {
        inEl.style.transition = 'transform .22s ease-in'; inEl.style.transform = 'translateY(105%)';
        setTimeout(() => { inEl.style.cssText = ''; sheetEl.style.background = ''; closeSheet(); }, 220);
      } else {
        inEl.style.transition = 'transform .3s cubic-bezier(.2,.8,.2,1)'; inEl.style.transform = ''; sheetEl.style.background = '';
        setTimeout(() => { inEl.style.transition = ''; }, 300);
      }
      setTimeout(() => { dragged = false; }, 0);
    };
    inEl.addEventListener('pointerup', end); inEl.addEventListener('pointercancel', end);
    /* A drag should not also count as a tap on whatever it started on. */
    inEl.addEventListener('click', e => { if (dragged) { e.stopPropagation(); e.preventDefault(); } }, true);
  }

  /* ---------- Events ---------- */
  document.addEventListener('click', e => {
    if (e.target === sheetEl) { closeSheet(); return; }
    const b = e.target.closest('[data-a]'); if (!b) return;
    const i = b.dataset.a.indexOf(':'), a = i < 0 ? b.dataset.a : b.dataset.a.slice(0, i), v = i < 0 ? '' : b.dataset.a.slice(i + 1);
    switch (a) {
      case 'home': stopRec(); cue = ''; field.clearThreads(); go('home'); break;
      case 'archive': go('archive'); break;
      case 'patterns': go('patterns'); break;
      case 'pthread': pthread = pthread === v ? '' : v; render(); break;
      case 'ptab': ptab = v; render(); break;
      case 'focusTitle': document.getElementById('dtitle')?.focus(); break;
      case 'pjump': document.getElementById('p-' + v)?.scrollIntoView({ behavior: D.reduced || document.hidden ? 'auto' : 'smooth', block: 'start' }); break;
      case 'circle': go('circle'); break;
      case 'shareFromCircle': startPublish('', 'circle'); break;
      case 'toCircle': closeSheet(); startPublish(curId, 'detail'); break;
      case 'pubSrc': setPubSource(v); redrawPub(); break;
      case 'pubMode': pub.mode = v; redrawPub(); break;
      case 'pubTag': { const k = pub.tags.indexOf(v); k < 0 ? pub.tags.push(v) : pub.tags.splice(k, 1); redrawPub(); break; }
      case 'pubPic': pub.picId = v; redrawPub(); break;
      case 'pubCard': pub.cardId = v; redrawPub(); break;
      case 'pubPreview': if (pubReady()) go('pubPreview'); break;
      case 'pubShare': sharePost(); break;
      case 'pubBack': if (pubChanged()) openSheet('leavePub'); else { const to = pub.back; pub = null; go(to); } break;
      case 'leavePub': { closeSheet(); const to = pub?.back || 'circle'; pub = null; go(to === 'detail' && !D.byId(curId) ? 'archive' : to); break; }
      case 'delPic': openSheet('delPic', v); break;
      case 'delPicYes': {
        const btn = sheetEl.querySelector('[data-a^="delPicYes"]'); if (btn) btn.disabled = true;
        BStore.removePicture(v).then(() => { closeSheet(); render(); toast('Picture removed. The dream is unchanged.'); },
          e => { if (btn) btn.disabled = false; toast([e.message || 'Could not remove.', 'The picture is still there.']); });
        break;
      }
      case 'replies': openPost = openPost === v ? '' : v; render(); if (openPost) document.querySelector(`[data-r="${v}"]`)?.closest('.post')?.querySelector('.replies')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); break;
      case 'sendReply': sendPostReply(v); break;
      case 'mention': { mentionFor = v; const ta = document.querySelector(v === 'pub' ? '[data-p="text"]' : `[data-r="${v}"]`); if (ta) ta.dataset.caret = ta.selectionStart; openSheet('mention'); break; }
      case 'mentionPick': insertMention(v); break;
      case 'delReply': {
        const i = v.indexOf(':'), idx = Number(v.slice(0, i)), id = v.slice(i + 1);
        BStore.deleteComment(id, idx).then(() => { render(); toast('Reply deleted'); }, e => toast([e.message || 'Could not delete.', 'Nothing was removed.']));
        break;
      }
      case 'delPost': openSheet('delPost', v); break;
      case 'delPostYes': {
        const btn = sheetEl.querySelector('[data-a^="delPostYes"]'); if (btn) btn.disabled = true;
        BStore.deletePost(v).then(() => { closeSheet(); render(); toast('Post deleted. Your journal is unchanged.'); },
          e => { if (btn) btn.disabled = false; toast([e.message || 'Could not delete.', 'The post is still there.']); });
        break;
      }
      case 'speak': if (!S.draft) { D.newDraft('voice'); autoCues = 0; } S.draft.mode = 'voice'; startRec(); break;
      case 'write': if (!S.draft) { D.newDraft('text'); autoCues = 0; } S.draft.mode = 'text'; rec = 'stopped'; cue = ''; go('record'); app.querySelector('textarea')?.focus(); break;
      case 'resume': rec = 'stopped'; cue = ''; go('record'); break;
      case 'mode': stopRec(); S.draft.mode = v; cue = ''; go('record'); break;
      case 'stop': stopRec(); cue = ''; render(); break;
      case 'more': startRec(); break;
      case 'mic': D.useMic = !D.useMic; if (sig.on) { stopRec(); startRec(); } else render(); break;
      case 'voice': { const again = rec === 'recording'; stopRec(); simVoice = v === 'sim'; voiceErr = ''; if (again) startRec(); else render(); break; }
      case 'cue': {
        /* Writing: the question starts a new line for you. Speaking: it shows large in the light. */
        const ta = app.querySelector('textarea');
        if (ta && S.draft.mode === 'text') {
          S.draft.text = (S.draft.text.trim() ? S.draft.text.trim() + '\n' : '') + I18n.t(STARTERS[v]);
          ta.value = S.draft.text; ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
          const t = document.getElementById('tidyBtn'); if (t) t.disabled = false;
          growPetals(S.draft.text);
        }
        cueHold = performance.now() + 6000; setCue(v); break;
      }
      case 'discard': stopRec(); if (S.draft && (S.draft.text.trim() || S.draft.dreamId)) openSheet('discard'); else letGo(); break;
      case 'letgo': {
        closeSheet();
        const id = S.draft?.dreamId;
        (id && D.byId(id)?.unfinished ? BStore.removeUnfinished(id) : Promise.resolve()).then(letGo, e => toast(e.message || 'Could not let it go.'));
        break;
      }
      case 'keepRaw': doSave(true); break;
      case 'resumeHeld': resumeHeld(v); break;
      case 'xtype': if (tgt()) { tgt().xtype = v; b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); } break;
      case 'addextra': addExtra(); break;
      case 'dtype': {
        const t = tgt(); if (!t) break; t.types = t.types || [];
        const k = t.types.indexOf(v); k < 0 ? t.types.push(v) : t.types.splice(k, 1);
        const el = document.getElementById('dtypes'); if (el) el.innerHTML = typeBlock(t);
        document.querySelector(`[data-a="dtype:${v}"]`)?.focus(); edDirty(); break;
      }
      case 'sugAdd': {
        const t = S.draft, s = t?.suggested?.[Number(v)]; if (!s) break;
        t.extra = t.extra || [];
        if (!t.extra.some(e => e.name.toLowerCase() === s.name.toLowerCase())) t.extra.push({ name: s.name, type: s.type });
        t.suggested.splice(Number(v), 1); redrawExtra(); break;
      }
      case 'unextra': if (tgt()?.extra) { tgt().extra.splice(Number(v), 1); redrawExtra(); } break;
      case 'tidy': stopRec(); cue = ''; startTidy(); break;
      case 'retry': startTidy(); break;
      case 'edit': token++; BAI.cancel(); S.draft.mode = 'text'; rec = 'stopped'; cue = ''; go('record'); break;
      case 'rtab': rtab = v; render(); break;
      case 'tag': {
        const c = tgt().chosen, k = c.indexOf(v); k < 0 ? c.push(v) : c.splice(k, 1); b.setAttribute('aria-pressed', k < 0);
        const pv = document.getElementById('pv'); if (pv) pv.innerHTML = preview(tgt()); edDirty();
        break;
      }
      case 'save': doSave(false); break;
      case 'open': curId = v; tab = 'gathered'; swapIn = !D.reduced; go('detail'); break;
      case 'tab': tab = v; render(); break;
      case 'nav': if (v) nav(v); break;
      case 'picture': openSheet('paint'); break;
      case 'keepPic': keepPic(); break;
      case 'dropPic': picDrafts.delete(curId); render(); toast('Let go — nothing was kept'); break;
      case 'viewPic': openSheet('pic', v); break;
      case 'pstyle': pstyle = v; sheetEl.querySelectorAll('[data-a^="pstyle:"]').forEach(x => x.setAttribute('aria-pressed', x === b)); break;
      case 'paint': paint(curId); break;
      case 'sheet': openSheet(v); break;
      case 'when': setWhen(v); break;
      case 'interpret': dropChat(); go('guides'); break;
      case 'guide': {
        if (!chat || chat.guide !== v || chat.dreamId !== curId) { dropChat(); chat = newChat(curId, v); }
        field.clearThreads(); field.addThread(GUIDES[v].c); go('room'); break;
      }
      case 'send': sendReply(); break;
      case 'cancelReply': if (chat?.waiting) { chat.ctrl?.abort(); chat.ctrl = null; chat.waiting = false; const last = chat.msgs.pop(); chat.typing = last?.text || ''; chat.quote = last?.quote || ''; renderRoom(true); } break;
      case 'retryReply': if (chat?.failed) { const last = chat.msgs[chat.msgs.length - 1]; chat.failed = null; last.failed = false; ask(chat, last.text, last.quote); } break;
      case 'editFailed': if (chat?.failed) { const last = chat.msgs.pop(); chat.failed = null; chat.typing = last?.text || ''; chat.quote = last?.quote || ''; renderRoom(true); } break;
      /* Quoting: tap a sentence to put it above your answer (tap it again to take it back); words already typed stay. */
      case 'quote': if (chat && !chat.waiting && !chat.failed) {
        const t = (sentencesOf(roomText(D.byId(chat.dreamId)))[Number(v)] || '').trim(); if (!t) break;
        chat.typing = document.getElementById('say')?.value ?? chat.typing; chat.quote = chat.quote === t ? '' : t; chat.flash = ''; renderRoom(true);
      } break;
      case 'unquote': if (chat) { chat.typing = document.getElementById('say')?.value ?? chat.typing; chat.quote = ''; renderRoom(true); } break;
      /* A quote in the chat leads back to its place in the dream. */
      case 'seeQuote': if (chat) {
        const q = chat.msgs[Number(v)]?.quote; if (!q) break;
        chat.typing = document.getElementById('say')?.value ?? chat.typing; chat.open = true; chat.flash = q; render();
        document.querySelector('.r-dream .sent.flash')?.scrollIntoView({ block: 'center', behavior: D.reduced ? 'auto' : 'smooth' });
        const c = chat; setTimeout(() => { if (c.flash === q) c.flash = ''; }, 1600);
      } break;
      case 'restart': if (chat && chat.msgs.length > 1) openSheet('restart'); break;
      case 'restartYes': { closeSheet(); const { dreamId, guide } = chat; dropChat(); chat = newChat(dreamId, guide); renderRoom(); break; }
      case 'makeCard': startCard(); break;
      case 'retryCard': draftCard(); break;
      case 'rulesCard': if (cardDraft && !cardDraft.ctrl && chat) { cardDraft.fields = rulesCard(chat, D.byId(cardDraft.dreamId)); cardDraft.ai = false; cardDraft.error = null; render(); } break;
      case 'leaveCard': if (cardDraft?.ctrl) { cardDraft.ctrl.abort(); cardDraft = null; } go('room'); break;
      case 'keepCard': keepCard(); break;
      case 'starter': addStarter(v); break;
      case 'viewCard': openSheet('card', v); break;
      case 'back': if (v === 'detail') { dropChat(); field.clearThreads(); } go(v); break;
      case 'shared': closeSheet(); toast('Demo — nothing was sent'); break;
      case 'soon': toast('Same as the current app'); break;
      case 'setLang': I18n.set(v); closeSheet(); render(); openSheet('lang'); break;
      case 'backupNow': backupNow(); break;
      case 'aiOn': aiOn(); break;
      case 'aiOff': BAI.forgetCode(); aiNote = ''; closeSheet(); render(); toast('Real AI is off'); break;
      case 'restoreYes': restoreNow(); break;
      case 'resetPreview': BStore.reset().catch(e => toast(e.message || 'Could not reset.')); break;
      case 'close': closeSheet(); break;
      case 'editDream': startEdit(); break;
      case 'editSave': saveEdit(); break;
      case 'editCancel': if (edChanged()) openSheet('leaveEdit'); else leaveEdit(); break;
      case 'leaveEdit': leaveEdit(); break;
      case 'deleteYes': deleteDream(); break;
      case 'xopt': xopt[v] = !xopt[v]; b.setAttribute('aria-pressed', xopt[v]); break;
      case 'exportMd': exportMd(); break;
      case 'theme': {
        night = !night; applyTheme(); if (D.reduced) greet.frame(performance.now());
        b.innerHTML = night ? ICON.sun : ICON.moon; b.setAttribute('aria-label', night ? 'Switch to day' : 'Switch to night');
        break;
      }
      case 'sound': Sound.toggle().then(() => { if (Sound.state().on && sheetKind !== 'sound') soundChip(); }).catch(() => toast('Sound could not start in this browser')); break;
      case 'skind': Sound.setKind(v).then(() => openSheet('sound')); break;
      case 'smin': Sound.setMinutes(Number(v)); openSheet('sound'); break;
    }
  });
  document.addEventListener('input', e => {
    if (e.target.id === 'say' && chat) { chat.typing = e.target.value; return; }
    if (e.target.dataset.c && cardDraft) { updateCard(e.target.dataset.c, e.target.value); return; }
    if (e.target.dataset.r) { replyDraft[e.target.dataset.r] = e.target.value; return; }
    if (e.target.dataset.p && pub) {
      pub.text = e.target.value;
      const go_ = document.getElementById('pubGo'); if (go_) go_.disabled = !pubReady();
      const m = document.getElementById('pubMsg'); if (m) m.textContent = pubReady() ? '' : 'Write a few words, or add a picture or card.';
      clearTimeout(typeTimer); typeTimer = setTimeout(() => {
        if (view !== 'publish' || !pub) return;
        const n = document.getElementById('pubNames'), names = pubNames(), d = (pub.from ? D.byId(pub.from) : null);
        if (n) n.textContent = namesNote(names, d);
        if (!pub.from) { const c = document.getElementById('pubThreads'), th = pubThemes(); if (c) c.innerHTML = th.length ? th.map(k => `<button class="chip" aria-pressed="${pub.tags.includes(k)}" data-a="pubTag:${k}">${I.swatch(k)}${k}</button>`).join('') : '<span class="note">None matched yet</span>'; }
      }, 350);
      return;
    }
    if (e.target.dataset.e && ed) {
      const k = e.target.dataset.e; ed[k] = e.target.value; edDirty();
      if (k === 'text') { clearTimeout(typeTimer); typeTimer = setTimeout(() => { const c = document.getElementById('edchips'); if (view === 'edit' && ed && c) c.innerHTML = edThreads(); }, 350); }
      return;
    }
    const f = e.target.dataset.f; if (!f || !S.draft) return;
    if (f === 'when') { setWhen(e.target.value); return; }
    S.draft[f] = e.target.value;
    if (f === 'text') {
      const none = !D.words(S.draft.text); ['tidyBtn', 'rawBtn'].forEach(x => { const t = document.getElementById(x); if (t) t.disabled = none; });
      clearTimeout(typeTimer); typeTimer = setTimeout(() => { if (view === 'record' && S.draft) growPetals(S.draft.text); }, 350);
    }
  });
  let typeTimer;
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeSheet();
    if (e.target.id === 'dtitle' && e.key === 'Enter') { e.preventDefault(); e.target.blur(); }
    if (e.target.id === 'xname' && e.key === 'Enter') { e.preventDefault(); addExtra(); }
    if (e.target.id === 'aiCode' && e.key === 'Enter') { e.preventDefault(); aiOn(); }
    if (e.target.id === 'say' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendReply(); }
    if (e.target.id === 'dimp' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); zoom(D.byId(curId)); }
  });
  /* Renaming a dream in place: Enter or tapping away saves it (once, not per keystroke). */
  document.addEventListener('input', e => {
    if (e.target.id !== 'dtitle') return;
    const d = D.byId(curId); if (d) d.title = e.target.textContent.replace(/\s+/g, ' ').trim().slice(0, 80);
  });
  document.addEventListener('focusout', e => {
    if (e.target.id !== 'dtitle') return;
    const d = D.byId(curId); if (!d) return;
    const was = e.target.dataset.was || '', title = d.title, el = e.target;
    el.textContent = title; window.getSelection()?.removeAllRanges();
    if (title === was) return;
    BStore.rename(d.id, title).then(() => toast(title ? 'Renamed' : 'Title cleared'))
      .catch(err => { d.title = was; if (el.isConnected) el.textContent = was; toast(err.message || 'Could not rename.'); });
  });
  document.addEventListener('focusin', e => { if (e.target.id === 'dtitle') e.target.dataset.was = D.byId(curId)?.title || ''; });

  /* Open the store first, so the first screen already shows the kept dreams. */
  placeField();
  BStore.ready.then(() => {
    /* Preview only (?at=guides): open "Choose a guide" for the latest dream, for the avatar comparison page. */
    if (P.get('at') === 'patterns') { view = 'patterns'; placeField(); }
    if (P.get('at') === 'guides' && D.dreams[0]) { curId = D.dreams[0].id; view = 'guides'; placeField(); }
    render(); if (BStore.problem) toast('Local storage unavailable — dreams reset on refresh'); });
})();
