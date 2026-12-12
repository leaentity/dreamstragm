/* B · Afterglow — imprints and pictures.
   Petals are drawn by public rules from a dream's threads, never as an interpretation.
   A picture develops inside a circle and keeps the petals as a badge. The picture here is a
   hand-drawn demo scene (the same for every dream); the real app would use its image result. */
(function () {
  'use strict';
  const D = window.DS, PL = window.PetalLibrary;

  /* Threads come from the petal library (petal-library.js): 16 families, the first 8 unchanged. */
  const THREAD = Object.fromEntries(PL.FAMILIES.map(x => [x.id, { c: x.c, shape: x.shape }]));
  const NONE = { c: '#b9a9bf', shape: 'oval' };
  const SIZE = { oval: [30, 9], drop: [30, 11], square: [26, 9], arch: [30, 7], leaf: [31, 10], fan: [28, 12], heart: [29, 11], blade: [34, 5.5], dot: [30, 8.5],
    hook: [30, 9], chevron: [30, 9], tooth: [28, 9], sprig: [32, 9], ray: [32, 7], crescent: [32, 6], diamond: [31, 9], hollow: [30, 9.5] };
  const INK = '#2b1838';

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
      case 'hook': return `M${f(b)} ${y0} C${f(b + L * .3)} ${f(y0 - W * 1.6)} ${f(t + W * .3)} ${f(y0 - W * 1.2)} ${f(t)} ${f(y0 + W * .3)} C${f(t - L * .12)} ${f(y0 - W * .15)} ${f(b + L * .5)} ${f(y0 + W * .9)} ${f(b)} ${y0}Z`;
      case 'chevron': return `M${f(b + L * .15)} ${f(y0 - W)} L${f(b + L * .58)} ${f(y0 - W)} L${f(t)} ${y0} L${f(b + L * .58)} ${f(y0 + W)} L${f(b + L * .15)} ${f(y0 + W)} L${f(b + L * .57)} ${y0}Z`;
      /* A tooth: two roots toward the centre, a flat crown outward. */
      case 'tooth': return `M${f(b)} ${f(y0 - W * .6)} Q${f(b + L * .45)} ${f(y0 - W * 1.15)} ${f(t - L * .15)} ${f(y0 - W)} Q${f(t)} ${f(y0 - W * .95)} ${f(t)} ${f(y0 - W * .5)} L${f(t)} ${f(y0 + W * .5)} Q${f(t)} ${f(y0 + W * .95)} ${f(t - L * .15)} ${f(y0 + W)} Q${f(b + L * .45)} ${f(y0 + W * 1.15)} ${f(b)} ${f(y0 + W * .6)} L${f(b + L * .3)} ${y0}Z`;
      case 'sprig': { const e = (cx, cy, rx, ry) => `M${f(cx - rx)} ${f(cy)} a${f(rx)} ${f(ry)} 0 1 0 ${f(2 * rx)} 0 a${f(rx)} ${f(ry)} 0 1 0 ${f(-2 * rx)} 0Z`;
        return `M${f(b)} ${f(y0 - .9)}H${f(t - W * 1.75)}V${f(y0 + .9)}H${f(b)}Z ` + e(b + L * .42, y0 - W * .62, W * .8, W * .48) + e(b + L * .64, y0 + W * .62, W * .8, W * .48) + e(t - W * .85, y0, W * .9, W * .52); }
      case 'ray': return `M${f(b)} ${f(y0 - W)} L${f(t)} ${y0} L${f(b)} ${f(y0 + W)}Z`;
      case 'crescent': return `M${f(b)} ${y0} Q${f(b + L * .5)} ${f(y0 - W * 2.6)} ${f(t)} ${y0} Q${f(b + L * .5)} ${f(y0 - W * .8)} ${f(b)} ${y0}Z`;
      case 'diamond': return `M${f(b)} ${y0} L${f(b + L * .55)} ${f(y0 - W)} L${f(t)} ${y0} L${f(b + L * .55)} ${f(y0 + W)}Z`;
      /* An outlined oval: the inner oval runs the other way, so it is cut out. */
      case 'hollow': return `M${f(b)} ${y0} a${f(L / 2)} ${f(W)} 0 1 0 ${f(L)} 0 a${f(L / 2)} ${f(W)} 0 1 0 ${f(-L)} 0Z M${f(b + L * .2)} ${y0} a${f(L * .3)} ${f(W * .45)} 0 1 1 ${f(L * .6)} 0 a${f(L * .3)} ${f(W * .45)} 0 1 1 ${f(-L * .6)} 0Z`;
      default: return `M${f(b)} ${y0} a${f(L / 2)} ${f(W)} 0 1 0 ${f(L)} 0 a${f(L / 2)} ${f(W)} 0 1 0 ${f(-L)} 0Z`;
    }
  }

  /* The dream's threads (kept ones if chosen, else keyword matches), most-matched first; ties go to what
     the dream mentions first. People, places and things you added get a petal by the library's rules:
     your own choice, the word lists, the kind (person / place), else a plain "Other" oval. */
  function threadsOf(d) {
    const hits = D.themeHits(d.original || ''), order = Object.keys(hits), kinds = d.kinds || {};
    const keys = [...new Set((d.tags || order).map(t => THREAD[t] ? t : PL.keyFor(t, kinds[t])).filter(Boolean))];
    const rank = k => { const i = order.indexOf(k); return i < 0 ? order.length + keys.indexOf(k) : i; };
    return keys.sort((a, b) => (hits[b] || []).length - (hits[a] || []).length || rank(a) - rank(b));
  }
  /* A thread's look: a family's shape and colour, or Other's plain oval coloured from the word. */
  const look = k => THREAD[k] || PL.other(String(k));

  /* Rules: outer shape = first thread; colours = first two threads; inner ring (40+ words) = second
     thread's shape in the third thread's colour; petals = sentences + threads (3–10); angle, tilt and
     petal size come from the text so two dreams with the same threads still differ. */
  function spec(d) {
    const th = threadsOf(d), info = th.length ? th.map(look) : [NONE];
    const sentences = D.tidy(d.original || ' ').sentences.length, words = D.words(d.original);
    const n = Math.max(3, Math.min(10, sentences + th.length));
    const r = D.rng(D.hash(d.seed || d.original || '')), rot = r() * 360;
    const lenK = .86 + r() * .28, widK = .85 + r() * .35, tilt = (r() - .5) * 44;
    const outer = info[0], [L, W] = SIZE[outer.shape], cols = info.slice(0, 2).map(x => x.c);
    const petals = [];
    for (let i = 0; i < n; i++) petals.push({ d: petalPath(outer.shape, 54, L * lenK, W * widK), a: rot + i * 360 / n, t: tilt, b: 54, fill: cols[i % cols.length], ring: 0 });
    if (words >= 40 && info.length > 1) {
      const inner = info[1], [l2, w2] = SIZE[inner.shape], m = Math.max(3, Math.round(n / 2));
      for (let i = 0; i < m; i++) petals.push({ d: petalPath(inner.shape, 52, l2 * .5, w2 * .6), a: rot + (i + .5) * 360 / m, t: 0, b: 52, fill: (info[2] || info[1]).c, ring: 1 });
    }
    return { th, n, petals };
  }
  const rt = (p, spin = 0) => `rotate(${f(p.a + spin)} 50 50) rotate(${f(p.t)} ${p.b} 50)`;
  const petalMarks = sp => sp.petals.map((p, i) => `<g class="pt" style="--d:${i}"><path d="${p.d}" fill="${p.fill}" opacity="${p.ring ? .92 : .72}" transform="${rt(p)}"/></g>`).join('') + `<circle class="core" cx="50" cy="50" r="3.4" fill="${INK}"/>`;
  const badge = sp => `<g class="badge" transform="translate(70 70) scale(.3)"><circle cx="50" cy="50" r="48" style="fill:var(--paper)"/>${petalMarks(sp)}</g>`;

  const petals = (d, cls = 'imprint') => `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true">${petalMarks(spec(d))}</svg>`;

  /* A single petal for a thread, or for a tag you added (pass its kind). */
  function swatch(k, cls = 'sw', kind) {
    const t = THREAD[k] || (kind !== undefined ? look(PL.keyFor(k, kind)) : NONE), [L, W] = SIZE[t.shape];
    return `<svg class="${cls}" viewBox="46 30 50 40" aria-hidden="true"><path d="${petalPath(t.shape, 50, L, W)}" fill="${t.c}"/></svg>`;
  }

  let uid = 0;
  function scene(id) {
    return `
    <defs>
      <linearGradient id="${id}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b1838"/><stop offset=".48" stop-color="#7d5fd8"/><stop offset=".8" stop-color="#ffb08a"/></linearGradient>
      <radialGradient id="${id}mg"><stop offset="0" stop-color="#fff3d6" stop-opacity=".9"/><stop offset="1" stop-color="#fff3d6" stop-opacity="0"/></radialGradient>
      <linearGradient id="${id}sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4c6fc4"/><stop offset="1" stop-color="#22305e"/></linearGradient>
    </defs>
    <rect width="100" height="100" fill="url(#${id}sky)"/>
    <g fill="#fff3d6"><circle cx="14" cy="14" r=".6"/><circle cx="30" cy="8" r=".5"/><circle cx="48" cy="18" r=".4"/><circle cx="88" cy="10" r=".6"/><circle cx="60" cy="6" r=".4"/></g>
    <circle cx="74" cy="24" r="16" fill="url(#${id}mg)"/><circle cx="74" cy="24" r="6.5" fill="#fff3d6"/>
    <path d="M0 66 Q25 62 50 66 T100 64 V100 H0Z" fill="url(#${id}sea)"/>
    <g stroke="#fff3d6" stroke-width=".5" opacity=".55" fill="none"><path d="M66 72 h16"/><path d="M69 76 h10"/><path d="M71 80 h6"/><path d="M8 78 q6 -1.5 12 0"/><path d="M30 86 q8 -2 16 0"/></g>
    <g transform="rotate(-6 30 46)">
      <g stroke="#ffe0bf" stroke-width=".7" opacity=".7"><path d="M4 40 h10"/><path d="M2 46 h12"/><path d="M6 52 h8"/></g>
      <rect x="17" y="32" width="24" height="28" rx="1.5" fill="#ffcf9a"/><rect x="19" y="34" width="20" height="24" fill="#fff0dc"/>
      <path d="M29 34 V58" stroke="#e7a23b" stroke-width=".8"/>
      <circle cx="25" cy="47" r="2.2" fill="#2b1838"/><path d="M23 49.5 h4 v6 h-4z" fill="#2b1838"/>
      <circle cx="33.5" cy="46" r="2" fill="#7d5fd8"/><path d="M31.8 48.3 h3.4 v7 h-3.4z" fill="#7d5fd8"/>
    </g>
    <g transform="translate(58 62)"><path d="M0 6 H20 L16.5 10 H3.5Z" fill="#2b1838"/><path d="M10 6 V-6" stroke="#2b1838" stroke-width=".8"/><path d="M10.6 -5 L18 4.5 H10.6Z" fill="#fff0dc"/><path d="M9.4 -3 L4 4.5 H9.4Z" fill="#ffcf9a"/></g>`;
  }

  /* The style you choose is applied by rule to the same sample scene: a filter, not a new painting. */
  const STYLE_FX = {
    Watercolour: '<feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.4"/><feGaussianBlur stdDeviation=".45"/><feColorMatrix type="saturate" values=".8"/>',
    Ink: '<feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="discrete" tableValues=".17 .17 .62 1"/><feFuncG type="discrete" tableValues=".09 .09 .52 .98"/><feFuncB type="discrete" tableValues=".22 .22 .68 .95"/></feComponentTransfer>',
    Collage: '<feTurbulence type="turbulence" baseFrequency=".06" numOctaves="1" seed="9" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.2"/><feComponentTransfer><feFuncR type="discrete" tableValues=".17 .49 .99 1"/><feFuncG type="discrete" tableValues=".09 .37 .69 .95"/><feFuncB type="discrete" tableValues=".22 .54 .85"/></feComponentTransfer>'
  };
  const fx = (id, style) => STYLE_FX[style] ? `<filter id="${id}fx" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">${STYLE_FX[style]}</filter>` : '';
  const styled = (id, style) => STYLE_FX[style] ? `<g filter="url(#${id}fx)">${scene(id)}</g>` : scene(id);
  function picture(d, cls = 'imprint', style = '') {
    const id = 'p' + (++uid);
    return `<svg class="${cls} pic" viewBox="0 0 100 100" aria-hidden="true"><defs><clipPath id="${id}c"><circle cx="50" cy="50" r="46"/></clipPath>${fx(id, style)}</defs><g clip-path="url(#${id}c)">${styled(id, style)}</g>${badge(spec(d))}</svg>`;
  }
  /* A real picture (made by the AI image service): the image itself in the circle, petals kept as a badge. */
  const attr = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  function photo(d, cls, url) {
    const id = 'q' + (++uid);
    return `<svg class="${cls} pic" viewBox="0 0 100 100" aria-hidden="true"><defs><clipPath id="${id}c"><circle cx="50" cy="50" r="46"/></clipPath></defs><g clip-path="url(#${id}c)"><image href="${attr(url)}" width="100" height="100" preserveAspectRatio="xMidYMid slice"/></g>${badge(spec(d))}</svg>`;
  }
  /* A picture you are looking at but have not kept (picUrl / picStyle) shows first; then the latest kept one; else petals.
     A kept AI picture shows as itself; a kept demo picture is redrawn by rule in its style. */
  const art = (d, cls) => {
    if (d.picUrl) return photo(d, cls, d.picUrl);
    const last = d.pictures?.at(-1);
    if (!d.picStyle && last && last.isDemo === false) { const url = window.BStore?.pictureUrl(last.id); if (url) return photo(d, cls, url); }
    const style = d.picStyle || (d.picture ? (last?.style || 'Watercolour') : '');
    return style ? picture(d, cls, style) : petals(d, cls);
  };

  /* Petals turn one step while the picture is painted, then open and the picture develops:
     blurred, grey and grainy → sharp and in colour, inside a circle, petals kept as a badge. */
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const c01 = t => Math.max(0, Math.min(1, t));
  /* on.until: a promise of a real picture's URL. The petals keep turning until it arrives, then it develops;
     if it fails, on.fail runs instead of on.done. */
  function develop(el, d, on = {}) {
    const sp = spec(d), id = 'dv' + (++uid), GEN = 2400, DEV = 2600, style = on.style || '';
    let ready = !on.until, url = '', failed = false;
    if (on.until) on.until.then(u => { url = u; ready = true; }, e => { failed = true; on.fail && on.fail(e); });
    el.innerHTML = `<svg class="imprint" viewBox="0 0 100 100" role="img" aria-label="Picture developing">
      <defs>
        <clipPath id="${id}cp">${sp.petals.map((p, i) => `<path class="cp" data-i="${i}" d="${p.d}"/>`).join('')}<circle cx="50" cy="50" r="12"/><circle class="cpc" cx="50" cy="50" r="0"/></clipPath>
        <filter id="${id}dev" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur class="blur" stdDeviation="7"/><feColorMatrix class="sat" type="saturate" values="0"/></filter>
        <filter id="${id}gr"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="7"/><feColorMatrix type="saturate" values="0"/></filter>
        ${fx(id, style)}
        <radialGradient id="${id}h"><stop offset="0" stop-color="#b996ff" stop-opacity=".55"/><stop offset="1" stop-color="#b996ff" stop-opacity="0"/></radialGradient>
      </defs>
      <circle class="halo" cx="50" cy="50" r="48" fill="url(#${id}h)" opacity="0"/>
      <g clip-path="url(#${id}cp)"><g class="picg" filter="url(#${id}dev)" opacity="0">${styled(id, style)}</g><rect class="grain" width="100" height="100" filter="url(#${id}gr)" opacity="0"/></g>
      <g class="tint">${sp.petals.map((p, i) => `<path class="tp" data-i="${i}" d="${p.d}" fill="${p.fill}" opacity="${p.ring ? .92 : .72}"/>`).join('')}</g>
      <circle class="core" cx="50" cy="50" r="3.4" fill="${INK}"/>
      ${badge(sp).replace('class="badge"', 'class="badge" opacity="0"')}
    </svg>`;
    const q = s => el.querySelector(s), cps = el.querySelectorAll('.cp'), tps = el.querySelectorAll('.tp');
    const frame = (gen, gT, dv) => {
      const e = ease(dv), sc = 1 + .15 * e, br = gen ? 1 + Math.sin(gT * 5) * .04 : 1;
      /* Past its first turn (still waiting for a real picture), the flower keeps turning slowly. */
      const spin = gen ? 360 / sp.n * (gT < GEN / 1000 ? ease(gT / (GEN / 1000)) : 1 + (gT - GEN / 1000) * .15) : 0;
      sp.petals.forEach((p, i) => {
        const tf = `translate(50 50) scale(${((p.ring ? 1 : sc) * br).toFixed(4)}) translate(-50 -50) ${rt(p, spin)}`;
        cps[i].setAttribute('transform', tf); tps[i].setAttribute('transform', tf);
      });
      q('.cpc').setAttribute('r', (46 * e).toFixed(2));
      q('.picg').setAttribute('opacity', c01(dv * 2.2).toFixed(3));
      q('.blur').setAttribute('stdDeviation', (7 * (1 - e)).toFixed(2));
      q('.sat').setAttribute('values', e.toFixed(3));
      q('.grain').setAttribute('opacity', (dv > 0 ? .28 * (1 - e) : 0).toFixed(3));
      q('.tint').setAttribute('opacity', (1 - c01(dv * 1.6)).toFixed(3));
      q('.core').setAttribute('opacity', (1 - c01(dv * 2)).toFixed(3));
      q('.halo').setAttribute('opacity', gen ? (.5 + Math.sin(gT * 3) * .35).toFixed(3) : (.6 * (1 - e)).toFixed(3));
      q('.badge').setAttribute('opacity', c01((dv - .75) / .25).toFixed(3));
    };
    const showReal = () => { if (url) q('.picg').innerHTML = `<image href="${attr(url)}" width="100" height="100" preserveAspectRatio="xMidYMid slice"/>`; };
    if (D.reduced) {
      on.phase && on.phase('gen');
      const finish = () => { if (failed) return; showReal(); frame(false, 0, 1); on.phase && on.phase('dev'); setTimeout(() => on.done && on.done(), 400); };
      if (on.until) on.until.then(finish, () => {}); else finish();
      return;
    }
    let phase = 'gen', devAt = 0; on.phase && on.phase('gen');
    const t0 = performance.now();
    const tick = now => {
      if (failed) return;
      const t = now - t0;
      if (t < GEN || !ready) frame(true, t / 1000, 0);
      else {
        if (phase !== 'dev') { phase = 'dev'; devAt = now; showReal(); on.phase && on.phase('dev'); }
        if (now - devAt < DEV) frame(false, 0, (now - devAt) / DEV);
        else { frame(false, 0, 1); on.done && on.done(); return; }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  window.Imprint = { THREAD, NONE, SIZE, petalPath, threadsOf, look, spec, petals, picture, art, swatch, develop };
})();
