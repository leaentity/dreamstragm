/* Greeting motion lab for B: four ways the home greeting can answer the light field. */
(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || /rm=1/.test(location.search);
  const GREETS = [['Sleep well.', 'If a dream wakes you, tell it here.'], ['Welcome back.', 'Where did you go last night?'], ['Evening.', 'Put on a sound and let the day go.']];
  let gi = 0;
  const OPTS = [
    { key: 'glow', name: 'A · Lit by the light', why: 'The words sit in the same light as the field. Where a glow drifts behind a letter, that letter brightens and lifts a little. Drag your finger and a small light follows it, so you can light the words yourself.' },
    { key: 'lean', name: 'B · Leaning to the light', why: 'Letters turn toward the light like flowers and cast a soft coloured shadow away from it. Quiet when idle, alive when you move. The subtlest of the four.' },
    { key: 'window', name: 'C · Words as a window', why: 'The words are cut out of the page and the light shows through them. When a glow drifts under a word, it fills with the field’s colour; elsewhere it stays ink.' },
    { key: 'ripple', name: 'D · Floating words', why: 'Letters float gently, as if on water. Your finger pushes them aside and they drift back. Tap anywhere and a ring spreads from your touch; each letter hops as it passes.' }
  ];
  const COLORS = ['#ff7f66', '#8f6cf0', '#ffb08a', '#c4a2ff', '#ff9ec4', '#7454e6', '#ffc9a8'];
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

  class Phone {
    constructor(opt) {
      this.opt = opt;
      const fig = document.createElement('figure');
      fig.innerHTML = `<figcaption><b>${opt.name}</b><p>${opt.why}</p></figcaption>
        <div class="phone ${opt.key === 'window' ? 'windowed' : ''}"><canvas class="field" aria-hidden="true"></canvas>
          <div class="bar"><span>dreamstragm</span><i>♪ ☾</i></div><div class="stage"></div>
          <p class="date">Tuesday 8 December</p><h2 class="q"></h2><p class="sub"></p>
          <div class="cta"><span class="speak">Speak</span><span class="write">Write</span></div>
          <p class="tip">${opt.key === 'ripple' ? 'Move over the words · tap anywhere' : 'Move or drag over the phone · tap for a pulse'}</p></div>`;
      this.fig = fig; this.el = fig.querySelector('.phone'); this.cv = fig.querySelector('canvas.field'); this.ctx = this.cv.getContext('2d');
      this.q = fig.querySelector('.q'); this.sub = fig.querySelector('.sub');
      this.blobs = COLORS.map((c, i) => ({ c, rgb: rgb(c), ph: i * 1.7, sp: .55 + i * .12, x: .5 + Math.cos(i) * .2, y: .5 + Math.sin(i) * .2, r: .2 + (i % 3) * .05 }));
      this.hand = { c: '#ffb08a', rgb: rgb('#ffb08a'), x: .5, y: .5, r: .13, rr: 0, hand: true };
      this.clock = 0; this.kick = 0; this.ptr = null; this.rings = [];
      this.bind();
    }
    mount() { document.getElementById('row').append(this.fig); this.size(); this.setText(); }
    size() { const r = this.cv.getBoundingClientRect(); this.W = r.width; this.H = r.height; this.cv.width = r.width * .5; this.cv.height = r.height * .5; }
    setText() {
      const [big, small] = GREETS[gi];
      this.q.setAttribute('aria-label', big);
      this.q.innerHTML = [...big].map(ch => ch === ' ' ? ' ' : `<span class="l" aria-hidden="true">${ch}</span>`).join('');
      this.sub.textContent = small;
      this.L = [...this.q.querySelectorAll('.l')].map((el, i) => ({ el, i, x: 0, y: 0, ox: 0, oy: 0, vx: 0, vy: 0, rot: 0, vr: 0, hit: new Set() }));
      const pr = this.el.getBoundingClientRect();
      this.L.forEach(l => { const r = l.el.getBoundingClientRect(); l.x = r.left - pr.left + r.width / 2; l.y = r.top - pr.top + r.height / 2; });
      if (this.opt.key === 'window') this.makeWindow();
    }
    bind() {
      const pos = e => { const r = this.el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
      this.el.addEventListener('pointermove', e => { this.ptr = pos(e); });
      this.el.addEventListener('pointerleave', () => { this.ptr = null; });
      this.el.addEventListener('pointerdown', e => {
        const p = pos(e); this.ptr = p; this.kick = 1;
        this.rings.push({ x: p.x, y: p.y, t: performance.now() });
        if (!reduced) { const ring = document.createElement('span'); ring.className = 'ring'; ring.style.left = p.x + 'px'; ring.style.top = p.y + 'px'; ring.addEventListener('animationend', () => ring.remove()); this.el.append(ring); }
        if (reduced) this.frame(performance.now());
      });
      this.el.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') this.ptr = null; });
    }
    /* Same drift rule as the app's field; the finger adds a small light of its own and nudges the others. */
    step(t, dt) {
      this.clock += dt;
      const c = this.clock, cx = .62, cy = .45, sp = .3;
      for (const b of this.blobs) {
        const tx = cx + sp * Math.cos(c * b.sp * .00035 + b.ph) * 1.15, ty = cy + sp * Math.sin(c * b.sp * .00028 + b.ph * 1.3) * .8;
        b.x += (tx - b.x) * .03; b.y += (ty - b.y) * .03;
        if (this.ptr) {
          const px = this.ptr.x / this.W, py = this.ptr.y / this.H, dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy) || .001;
          if (d < .3) { const f = (.3 - d) * .12; b.x += dx / d * f; b.y += dy / d * f; }
        }
        const target = b.r * (1 + this.kick * .4); b.rr = (b.rr ?? target) + (target - (b.rr ?? target)) * .08;
      }
      const h = this.hand;
      if (this.ptr) { h.x += (this.ptr.x / this.W - h.x) * .18; h.y += (this.ptr.y / this.H - h.y) * .18; }
      h.rr += ((this.ptr ? h.r * (1 + this.kick * .5) : 0) - h.rr) * .1;
      this.kick *= .93;
    }
    lights() { return [...this.blobs, this.hand]; }
    draw() {
      const { ctx } = this, W = this.cv.width, H = this.cv.height, m = Math.min(W, H) * 1.5;
      ctx.clearRect(0, 0, W, H);
      for (const b of this.lights()) {
        const x = b.x * W, y = b.y * H, r = Math.max(1, (b.rr || 0) * m); if (r < 2) continue;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, b.c + 'dd'); g.addColorStop(.55, b.c + '66'); g.addColorStop(1, b.c + '00');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      }
    }
    /* How much light reaches a point (phone px), its colour, and where it comes from. */
    lightAt(x, y) {
      const m = Math.min(this.W, this.H) * 1.5; let v = 0, R = 0, G = 0, B = 0, sx = 0, sy = 0;
      for (const b of this.lights()) {
        /* The canvas is blurred, so a glow reaches a little past its drawn edge. */
        const bx = b.x * this.W, by = b.y * this.H, r = (b.rr || 0) * m * 1.3; if (r < 2) continue;
        const d = Math.hypot(x - bx, y - by); if (d >= r) continue;
        const w = Math.pow(1 - d / r, 1.8) * (b.hand ? 2.4 : 1);
        v += w; R += b.rgb[0] * w; G += b.rgb[1] * w; B += b.rgb[2] * w; sx += bx * w; sy += by * w;
      }
      if (!v) return { v: 0, col: [143, 108, 240], sx: x, sy: y - 100 };
      return { v: 1 - Math.exp(-1.6 * v), col: [R / v, G / v, B / v].map(Math.round), sx: sx / v, sy: sy / v };
    }
    frame(t) {
      const dt = this.last ? Math.min(64, t - this.last) : 16; this.last = t;
      if (!reduced) this.step(t, dt); else if (!this.still) { for (let k = 0; k < 90; k++) this.step(4000 + k * 16, 16); this.still = true; }
      this.draw();
      this[this.opt.key](t, dt);
    }

    glow() {
      for (const l of this.L) {
        /* A lit letter takes on the light's colour and a pale halo, so it reads against the coloured field. */
        const { v, col } = this.lightAt(l.x, l.y), s = col.join(',');
        l.el.style.transform = `translateY(${(-6 * v).toFixed(2)}px) scale(${(1 + .06 * v).toFixed(3)})`;
        l.el.style.color = v > .02 ? `color-mix(in oklab, var(--ink), rgb(${s}) ${Math.round(55 * v)}%)` : '';
        l.el.style.textShadow = v > .02 ? `0 0 ${(6 + 14 * v).toFixed(1)}px rgba(255,250,242,${(.75 * v).toFixed(2)}),0 0 ${(2 + 4 * v).toFixed(1)}px rgba(${s},${(.8 * v).toFixed(2)})` : 'none';
      }
    }
    lean() {
      for (const l of this.L) {
        const { v, col, sx, sy } = this.lightAt(l.x, l.y);
        const dx = l.x - sx, dy = l.y - sy, d = Math.hypot(dx, dy) || 1, k = .25 + v;
        const lean = Math.max(-9, Math.min(9, (-dx / d) * 10 * k));
        l.rot += (lean - l.rot) * .08;
        l.el.style.transformOrigin = '50% 90%';
        l.el.style.transform = `rotate(${l.rot.toFixed(2)}deg)`;
        /* A deeper shade of the light, so the shadow still shows on the coloured field. */
        const off = 2 + 7 * v, s = col.map(c => Math.round(c * .55)).join(',');
        l.el.style.textShadow = `${(dx / d * off).toFixed(1)}px ${(dy / d * off).toFixed(1)}px ${(3 + 6 * v).toFixed(1)}px rgba(${s},${(.25 + .45 * v).toFixed(2)})`;
      }
    }
    makeWindow() {
      this.q.querySelector('canvas')?.remove();
      const c = document.createElement('canvas'), pad = [12, 14];
      const w = this.q.scrollWidth + pad[0] * 2 + 8, h = this.q.offsetHeight + pad[1] * 2, dpr = devicePixelRatio || 1;
      c.width = w * dpr; c.height = h * dpr; c.style.width = w + 'px'; c.style.height = h + 'px';
      this.q.append(c); this.win = { c, ctx: c.getContext('2d'), w, h, dpr, pad };
    }
    window() {
      const { ctx, w, h, dpr, pad } = this.win, cs = getComputedStyle(this.q), pr = this.el.getBoundingClientRect(), qr = this.q.getBoundingClientRect();
      const ox = qr.left - pr.left - pad[0], oy = qr.top - pr.top - pad[1], m = Math.min(this.W, this.H) * 1.5, size = parseFloat(cs.fontSize);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
      ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; if ('letterSpacing' in ctx) ctx.letterSpacing = cs.letterSpacing;
      ctx.fillStyle = cs.getPropertyValue('--ink') || getComputedStyle(document.documentElement).getPropertyValue('--ink');
      ctx.fillText(GREETS[gi][0], pad[0], pad[1] + size * .82);
      /* Light shows through the letters only. */
      ctx.globalCompositeOperation = 'source-atop';
      for (const b of this.lights()) {
        const r = (b.rr || 0) * m * 1.1; if (r < 2) continue;
        const x = b.x * this.W - ox, y = b.y * this.H - oy;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, b.c + 'ff'); g.addColorStop(.5, b.c + 'aa'); g.addColorStop(1, b.c + '00');
        ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    ripple(t, dt) {
      const k = Math.min(2, dt / 16);
      this.rings = this.rings.filter(r => t - r.t < 2200);
      this.L.forEach(l => {
        const bob = reduced ? 0 : Math.sin(t * .0012 + l.i * .55) * 1.6;
        let fx = -l.ox * .06, fy = (bob - l.oy) * .06;
        if (this.ptr) {
          const px = l.x + l.ox, py = l.y + l.oy, dx = px - this.ptr.x, dy = py - this.ptr.y, d = Math.hypot(dx, dy) || 1;
          if (d < 56) { const f = (56 - d) / 56 * 1.1; fx += dx / d * f; fy += dy / d * f; l.vr += (dx > 0 ? 1 : -1) * f * .3; }
        }
        for (const r of this.rings) {
          const R = (t - r.t) * .32, d = Math.hypot(l.x - r.x, l.y - r.y);
          if (!l.hit.has(r) && Math.abs(d - R) < 16) { l.hit.add(r); l.vy -= 6; l.vr += (l.i % 2 ? 7 : -7); }
        }
        l.vx = (l.vx + fx * k) * .86; l.vy = (l.vy + fy * k) * .86; l.vr = (l.vr - l.rot * .08 * k) * .86;
        /* Keep letters from sliding into their neighbours. */
        l.ox = Math.max(-7, Math.min(7, l.ox + l.vx * k)); l.oy = Math.max(-14, Math.min(14, l.oy + l.vy * k)); l.rot += l.vr * k * .5;
        l.el.style.transform = `translate(${l.ox.toFixed(2)}px,${l.oy.toFixed(2)}px) rotate(${l.rot.toFixed(2)}deg)`;
      });
    }
  }

  const phones = OPTS.map(o => new Phone(o));
  phones.forEach(p => p.mount());
  const loop = t => { if (!document.hidden) phones.forEach(p => p.frame(t)); requestAnimationFrame(loop); };
  if (reduced) phones.forEach(p => p.frame(performance.now())); else requestAnimationFrame(loop);

  const nt = document.getElementById('nt');
  nt.onclick = () => { const on = document.documentElement.classList.toggle('night'); nt.textContent = on ? 'Day' : 'Night'; if (reduced) phones.forEach(p => p.frame(performance.now())); };
  if (/theme=night/.test(location.search)) nt.click();
  document.getElementById('gr').onclick = () => { gi = (gi + 1) % GREETS.length; phones.forEach(p => p.setText()); if (reduced) phones.forEach(p => p.frame(performance.now())); };
  addEventListener('resize', () => phones.forEach(p => { p.size(); p.setText(); }));
})();
