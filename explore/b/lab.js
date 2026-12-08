/* B · Afterglow — imprint lab. Two candidate effects for review; not wired into the prototype yet.
   1. Distinct petals: shape, colour, count and layers follow simple public rules from the dream's text.
   2. Develop: the petals open and a picture develops inside them (demo picture, no AI call). */
(function () {
  'use strict';
  const D = window.DS, esc = D.esc;

  const SAMPLE_TEXT = D.sampleWords.join(' ');
  const sample = { id: 's', date: D.today, title: 'The sideways elevator', original: SAMPLE_TEXT };
  const list = [sample, ...D.dreams];

  /* ---------- current rule (for comparison) ---------- */
  function oldImprint(d) {
    const r = D.rng(D.hash(d.original)), n = 5 + D.words(d.original) % 4, rot = r() * 360;
    const cols = ['#ff7f66', '#8f6cf0', '#ffb08a', '#b996ff', '#ff9ec4'];
    let s = '';
    for (let i = 0; i < n; i++) {
      const a = rot + i * 360 / n + (r() - .5) * 16, rx = 20 + r() * 10, ry = 8 + r() * 7, off = 11 + r() * 8;
      s += `<ellipse cx="${(50 + off).toFixed(1)}" cy="50" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${cols[(i + ((r() * 5) | 0)) % 5]}" opacity=".6" transform="rotate(${a.toFixed(1)} 50 50)"/>`;
    }
    return `<svg class="imp" viewBox="0 0 100 100" aria-hidden="true">${s}<circle cx="50" cy="50" r="${(2.5 + r() * 2.5).toFixed(1)}" fill="#2b1838"/></svg>`;
  }

  /* ---------- new rule ---------- */
  const THREAD = {
    Water: { c: '#4c8fe0', shape: 'drop', zh: '水' },
    Rooms: { c: '#8f6cf0', shape: 'square', zh: '房间' },
    Doors: { c: '#e7a23b', shape: 'arch', zh: '门' },
    School: { c: '#2fa585', shape: 'leaf', zh: '学校' },
    Travel: { c: '#ff7f66', shape: 'fan', zh: '旅途' },
    Family: { c: '#f08bb8', shape: 'heart', zh: '家人' },
    Flight: { c: '#5cbde6', shape: 'blade', zh: '飞翔' },
    Animals: { c: '#b9825a', shape: 'dot', zh: '动物' }
  };
  const NONE = { c: '#b9a9bf', shape: 'oval', zh: '没有线索' };
  const SIZE = { oval: [30, 9], drop: [30, 11], square: [26, 9], arch: [30, 7], leaf: [31, 10], fan: [28, 12], heart: [29, 11], blade: [34, 5.5], dot: [30, 8.5] };

  const f = n => n.toFixed(1);
  function petalPath(shape, b, L, W) {
    const t = b + L, y0 = 50;
    switch (shape) {
      case 'drop': return `M${f(b)} ${y0} C${f(b + L * .35)} ${f(y0 - W * 1.25)} ${f(t)} ${f(y0 - W)} ${f(t)} ${y0} C${f(t)} ${f(y0 + W)} ${f(b + L * .35)} ${f(y0 + W * 1.25)} ${f(b)} ${y0}Z`;
      case 'square': { const r = W * .5; return `M${f(b)} ${f(y0 - W)}H${f(t - r)}Q${f(t)} ${f(y0 - W)} ${f(t)} ${f(y0 - W + r)}V${f(y0 + W - r)}Q${f(t)} ${f(y0 + W)} ${f(t - r)} ${f(y0 + W)}H${f(b)}Z`; }
      case 'arch': return `M${f(b)} ${f(y0 - W)}H${f(t - W)}A${f(W)} ${f(W)} 0 0 1 ${f(t - W)} ${f(y0 + W)}H${f(b)}Z`;
      case 'leaf': return `M${f(b)} ${y0} C${f(b + L * .4)} ${f(y0 - W * 1.7)} ${f(b + L * .9)} ${f(y0 - W * .5)} ${f(t)} ${y0} C${f(b + L * .7)} ${f(y0 + W * .7)} ${f(b + L * .3)} ${f(y0 + W * .9)} ${f(b)} ${y0}Z`;
      case 'fan': return `M${f(b)} ${y0} L${f(t)} ${f(y0 - W)} Q${f(t + W * .5)} ${y0} ${f(t)} ${f(y0 + W)}Z`;
      case 'heart': return `M${f(b)} ${y0} C${f(b + L * .25)} ${f(y0 - W * 1.4)} ${f(t + L * .1)} ${f(y0 - W * 1.1)} ${f(t)} ${f(y0 - W * .25)} L${f(b + L * .82)} ${y0} L${f(t)} ${f(y0 + W * .25)} C${f(t + L * .1)} ${f(y0 + W * 1.1)} ${f(b + L * .25)} ${f(y0 + W * 1.4)} ${f(b)} ${y0}Z`;
      case 'blade': return `M${f(b)} ${y0} Q${f(b + L * .55)} ${f(y0 - W * 2)} ${f(t)} ${y0} Q${f(b + L * .55)} ${f(y0 + W * 2)} ${f(b)} ${y0}Z`;
      case 'dot': { const R = W * 1.2, cx = t - R; return `M${f(b)} ${f(y0 - 1.2)}H${f(cx)}V${f(y0 + 1.2)}H${f(b)}Z M${f(cx - R)} ${y0} a${f(R)} ${f(R)} 0 1 0 ${f(2 * R)} 0 a${f(R)} ${f(R)} 0 1 0 ${f(-2 * R)} 0Z`; }
      default: return `M${f(b)} ${y0} a${f(L / 2)} ${f(W)} 0 1 0 ${f(L)} 0 a${f(L / 2)} ${f(W)} 0 1 0 ${f(-L)} 0Z`;
    }
  }

  /* Threads ordered by how many words matched, then by the fixed theme order. */
  function threadsOf(text) {
    const hits = D.themeHits(text), order = Object.keys(D.THEMES);
    return Object.keys(hits).sort((a, b) => hits[b].length - hits[a].length || order.indexOf(a) - order.indexOf(b));
  }

  function spec(d) {
    const th = threadsOf(d.original), info = th.length ? th.map(k => THREAD[k]) : [NONE];
    const sentences = D.tidy(d.original).sentences.length, words = D.words(d.original);
    const n = Math.max(3, Math.min(10, sentences + th.length));
    const r = D.rng(D.hash(d.original)), rot = r() * 360;
    /* Small text-driven variation so two dreams with the same threads still differ. */
    const lenK = .86 + r() * .28, widK = .85 + r() * .35, tilt = (r() - .5) * 44;
    const petals = [];
    const outer = info[0], [L, W] = SIZE[outer.shape];
    const outerCols = info.slice(0, 2).map(x => x.c);
    for (let i = 0; i < n; i++) petals.push({ d: petalPath(outer.shape, 54, L * lenK, W * widK), a: rot + i * 360 / n, t: tilt, b: 54, fill: outerCols[i % outerCols.length], ring: 0 });
    let inner = null;
    if (words >= 40 && info.length > 1) {
      inner = info[1];
      const [l2, w2] = SIZE[inner.shape], m = Math.max(3, Math.round(n / 2));
      for (let i = 0; i < m; i++) petals.push({ d: petalPath(inner.shape, 52, l2 * .5, w2 * .6), a: rot + (i + .5) * 360 / m, t: 0, b: 52, fill: (info[2] || info[1]).c, ring: 1 });
    }
    return { th, n, sentences, words, inner, petals };
  }
  const rt = (p, extra = 0) => `rotate(${f(p.a + extra)} 50 50) rotate(${f(p.t)} ${p.b} 50)`;

  function newImprint(d, cls = 'imp') {
    const s = spec(d);
    return `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true">${s.petals.map(p => `<path d="${p.d}" fill="${p.fill}" opacity="${p.ring ? .92 : .72}" transform="${rt(p)}"/>`).join('')}<circle cx="50" cy="50" r="3.4" fill="#2b1838"/></svg>`;
  }

  /* ---------- section 1 ---------- */
  const short = d => D.fmt(d, { day: 'numeric', month: 'short' });
  const why = d => {
    const s = spec(d), th = s.th.map(k => THREAD[k].zh);
    return `${th.length ? th.join(' · ') : '没有线索'}<br>${s.sentences} 句 + ${s.th.length} 线索 = ${s.n} 瓣${s.inner ? ' · 内圈' : ''}`;
  };
  document.getElementById('compare').innerHTML = `
    <div class="cmp-row"><h3>现在</h3><div class="strip">${list.map(d => `<figure>${oldImprint(d)}<figcaption>${esc(short(d.date))}</figcaption></figure>`).join('')}</div></div>
    <div class="cmp-row"><h3>新规则</h3><div class="strip">${list.map(d => `<figure>${newImprint(d)}<figcaption>${esc(short(d.date))}</figcaption></figure>`).join('')}</div></div>
    <div class="cards">${list.map(d => `<div class="card">${newImprint(d, 'imp big')}<div><b>${esc(d.title || 'Untitled')}</b><small>${why(d)}</small></div></div>`).join('')}</div>`;

  document.getElementById('legend').innerHTML = Object.entries(THREAD).map(([k, v]) => {
    const [L, W] = SIZE[v.shape];
    return `<span class="lg"><svg viewBox="40 30 50 40" aria-hidden="true"><path d="${petalPath(v.shape, 50, L, W)}" fill="${v.c}"/></svg>${v.zh}<small>${k}</small></span>`;
  }).join('');

  /* ---------- section 2: develop ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  const scene = `
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b1838"/><stop offset=".48" stop-color="#7d5fd8"/><stop offset=".8" stop-color="#ffb08a"/></linearGradient>
      <radialGradient id="moonGlow"><stop offset="0" stop-color="#fff3d6" stop-opacity=".9"/><stop offset="1" stop-color="#fff3d6" stop-opacity="0"/></radialGradient>
      <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4c6fc4"/><stop offset="1" stop-color="#22305e"/></linearGradient>
    </defs>
    <rect width="100" height="100" fill="url(#sky)"/>
    <g fill="#fff3d6"><circle cx="14" cy="14" r=".6"/><circle cx="30" cy="8" r=".5"/><circle cx="48" cy="18" r=".4"/><circle cx="88" cy="10" r=".6"/><circle cx="60" cy="6" r=".4"/></g>
    <circle cx="74" cy="24" r="16" fill="url(#moonGlow)"/><circle cx="74" cy="24" r="6.5" fill="#fff3d6"/>
    <path d="M0 66 Q25 62 50 66 T100 64 V100 H0Z" fill="url(#sea)"/>
    <g stroke="#fff3d6" stroke-width=".5" opacity=".55" fill="none"><path d="M66 72 h16"/><path d="M69 76 h10"/><path d="M71 80 h6"/><path d="M8 78 q6 -1.5 12 0"/><path d="M30 86 q8 -2 16 0"/></g>
    <g transform="rotate(-6 30 46)">
      <g stroke="#ffe0bf" stroke-width=".7" opacity=".7"><path d="M4 40 h10"/><path d="M2 46 h12"/><path d="M6 52 h8"/></g>
      <rect x="17" y="32" width="24" height="28" rx="1.5" fill="#ffcf9a"/>
      <rect x="19" y="34" width="20" height="24" fill="#fff0dc"/>
      <path d="M29 34 V58" stroke="#e7a23b" stroke-width=".8"/>
      <circle cx="25" cy="47" r="2.2" fill="#2b1838"/><path d="M23 49.5 h4 v6 h-4z" fill="#2b1838"/>
      <circle cx="33.5" cy="46" r="2" fill="#7d5fd8"/><path d="M31.8 48.3 h3.4 v7 h-3.4z" fill="#7d5fd8"/>
    </g>
    <g transform="translate(58 62)"><path d="M0 6 H20 L16.5 10 H3.5Z" fill="#2b1838"/><path d="M10 6 V-6" stroke="#2b1838" stroke-width=".8"/><path d="M10.6 -5 L18 4.5 H10.6Z" fill="#fff0dc"/><path d="M9.4 -3 L4 4.5 H9.4Z" fill="#ffcf9a"/></g>`;

  const stageEl = document.getElementById('stage');
  const capEl = document.getElementById('devcap');
  const stripEl = document.getElementById('devstrip');
  const sp = spec(sample);
  let finalShape = 'flower', raf = 0, phase = 'idle';

  function buildStage() {
    stageEl.innerHTML = `<svg viewBox="0 0 100 100" role="img" aria-label="Imprint developing into a picture">
      <defs>
        <clipPath id="cp">${sp.petals.map((p, i) => `<path data-i="${i}" d="${p.d}"/>`).join('')}<circle cx="50" cy="50" r="12"/><circle id="cpc" cx="50" cy="50" r="0"/></clipPath>
        <filter id="dev" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur id="blur" stdDeviation="7"/><feColorMatrix id="sat" type="saturate" values="0"/></filter>
        <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="7"/><feColorMatrix type="saturate" values="0"/></filter>
        <radialGradient id="haloG"><stop offset="0" stop-color="#b996ff" stop-opacity=".55"/><stop offset="1" stop-color="#b996ff" stop-opacity="0"/></radialGradient>
      </defs>
      <circle id="halo" cx="50" cy="50" r="46" fill="url(#haloG)" opacity="0"/>
      <g clip-path="url(#cp)"><g id="pic" filter="url(#dev)" opacity="0">${scene}</g><rect id="grainR" width="100" height="100" filter="url(#grain)" opacity="0"/></g>
      <g id="tint">${sp.petals.map((p, i) => `<path data-i="${i}" d="${p.d}" fill="${p.fill}" opacity="${p.ring ? .92 : .72}"/>`).join('')}</g>
      <g id="outline" opacity="0">${sp.petals.filter(p => !p.ring).map(p => `<path d="${p.d}" fill="none" stroke="${p.fill}" stroke-width=".6" transform="${rt(p)}"/>`).join('')}</g>
      <circle id="core" cx="50" cy="50" r="3.4" fill="#2b1838"/>
      <g id="badge" opacity="0" transform="translate(73 73) scale(.25)"><circle cx="50" cy="50" r="48" fill="#fffaf3"/>${sp.petals.map(p => `<path d="${p.d}" fill="${p.fill}" opacity="${p.ring ? .92 : .72}" transform="${rt(p)}"/>`).join('')}<circle cx="50" cy="50" r="4" fill="#2b1838"/></g>
    </svg>`;
  }

  const $s = sel => stageEl.querySelector(sel);
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const clamp01 = t => Math.max(0, Math.min(1, t));

  /* Draw one frame: g = generating wobble (0..1 loop time), dv = develop progress 0..1. */
  function frame(gT, dv) {
    const shapeK = finalShape === 'flower' ? 1.32 : 1.15; /* circle: petals stay inside r=46 */
    const sc = 1 + (shapeK - 1) * ease(dv);
    const breathe = phase === 'gen' ? 1 + Math.sin(gT * 5) * .04 : 1;
    /* One petal-step of turn while painting, so the flower ends where it started. */
    const spin = phase === 'gen' ? 360 / sp.n * ease(clamp01(gT / 2.4)) : 0;
    sp.petals.forEach((p, i) => {
      const s = (p.ring ? 1 : sc) * breathe;
      const tf = `translate(50 50) scale(${s.toFixed(4)}) translate(-50 -50) ${rt(p, spin)}`;
      stageEl.querySelector(`#cp path[data-i="${i}"]`).setAttribute('transform', tf);
      stageEl.querySelector(`#tint path[data-i="${i}"]`).setAttribute('transform', tf);
    });
    const e = ease(dv);
    $s('#cpc').setAttribute('r', finalShape === 'circle' ? (46 * e).toFixed(2) : '0');
    $s('#pic').setAttribute('opacity', clamp01(dv * 2.2).toFixed(3));
    $s('#blur').setAttribute('stdDeviation', (7 * (1 - e)).toFixed(2));
    $s('#sat').setAttribute('values', e.toFixed(3));
    $s('#grainR').setAttribute('opacity', (dv > 0 ? .28 * (1 - e) : 0).toFixed(3));
    $s('#tint').setAttribute('opacity', (1 - clamp01(dv * 1.6)).toFixed(3));
    $s('#core').setAttribute('opacity', (1 - clamp01(dv * 2)).toFixed(3));
    $s('#halo').setAttribute('opacity', phase === 'gen' ? (.5 + Math.sin(gT * 3) * .35).toFixed(3) : (.6 * (1 - e)).toFixed(3));
    $s('#outline').setAttribute('opacity', finalShape === 'flower' ? (.4 * clamp01((dv - .7) / .3)).toFixed(3) : '0');
    $s('#badge').setAttribute('opacity', finalShape === 'circle' ? clamp01((dv - .75) / .25).toFixed(3) : '0');
    if (finalShape === 'flower') $s('#outline').setAttribute('transform', `translate(50 50) scale(${sc.toFixed(4)}) translate(-50 -50)`);
  }

  function setCap(t) { capEl.textContent = t; }
  function reset() {
    cancelAnimationFrame(raf); phase = 'idle'; buildStage(); frame(0, 0);
    setCap('Tap “Make a picture” to watch it develop.'); stripEl.innerHTML = strip(false);
    document.getElementById('go').disabled = false;
  }
  function run() {
    cancelAnimationFrame(raf);
    document.getElementById('go').disabled = true;
    buildStage();
    if (D.reduced) { phase = 'done'; frame(0, 1); setCap('Picture ready.'); stripEl.innerHTML = strip(true); document.getElementById('go').disabled = false; return; }
    phase = 'gen'; setCap('Painting your dream…');
    const t0 = performance.now(), GEN = 2400, DEV = 2600;
    const tick = now => {
      const t = now - t0;
      if (t < GEN) { phase = 'gen'; frame(t / 1000, 0); }
      else if (t < GEN + DEV) { if (phase !== 'dev') { phase = 'dev'; setCap('Developing…'); } frame(0, (t - GEN) / DEV); }
      else { phase = 'done'; frame(0, 1); setCap('Picture ready.'); stripEl.innerHTML = strip(true); document.getElementById('go').disabled = false; return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }

  /* What the home strip would look like with one developed imprint among plain ones. */
  function thumb() {
    const id = 'c' + Math.random().toString(36).slice(2, 7);
    const clip = finalShape === 'flower'
      ? sp.petals.filter(p => !p.ring).map(p => `<path d="${p.d}" transform="translate(50 50) scale(1.32) translate(-50 -50) ${rt(p)}"/>`).join('') + '<circle cx="50" cy="50" r="12"/>'
      : `<circle cx="50" cy="50" r="46"/>`;
    const extra = finalShape === 'flower'
      ? sp.petals.filter(p => !p.ring).map(p => `<path d="${p.d}" fill="none" stroke="${p.fill}" stroke-width="1" opacity=".5" transform="translate(50 50) scale(1.32) translate(-50 -50) ${rt(p)}"/>`).join('')
      : `<g transform="translate(70 70) scale(.3)"><circle cx="50" cy="50" r="48" fill="#fffaf3"/>${sp.petals.map(p => `<path d="${p.d}" fill="${p.fill}" opacity=".8" transform="${rt(p)}"/>`).join('')}</g>`;
    return `<svg class="imp" viewBox="0 0 100 100" aria-hidden="true"><defs><clipPath id="${id}">${clip}</clipPath></defs><g clip-path="url(#${id})">${scene.replace(/id="(sky|moonGlow|sea)"/g, `id="$1${id}"`).replace(/url\(#(sky|moonGlow|sea)\)/g, `url(#$1${id})`)}</g>${extra}</svg>`;
  }
  function strip(done) {
    return `<p class="hint">首页 Recent imprints 里的样子（第一个是生过图的梦）：</p><div class="strip">${list.slice(0, 5).map((d, i) => `<figure>${i === 0 && done ? thumb() : newImprint(d)}<figcaption>${esc(short(d.date))}</figcaption></figure>`).join('')}</div>`;
  }

  document.getElementById('go').addEventListener('click', run);
  document.getElementById('again').addEventListener('click', reset);
  document.querySelectorAll('[name=shape]').forEach(r => r.addEventListener('change', e => {
    finalShape = e.target.value;
    if (phase === 'done') { frame(0, 1); stripEl.innerHTML = strip(true); }
  }));
  reset();
})();
