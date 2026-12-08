/* Guide avatars for the "Choose a guide" cards: three hand-drawn SVG sets, tinted with each guide's colour.
   Stylised illustrations, not likenesses or photos; the page still says the guides are perspectives inspired
   by these traditions, not the people themselves. Folklore uses a yin-yang. No images are generated or fetched. */
(() => {
  const INK = '#2b1838', PAPER = '#fffaf3', SKIN = '#f3d8c4', SKIN2 = '#e6c1a8', WHITE = '#f1ece8', WHITE2 = '#d9cfcf';
  const hex = h => h.slice(1).match(/../g).map(x => parseInt(x, 16));
  const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  let n = 0; const uid = () => 'ga' + (++n);
  const svg = body => `<svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true" focusable="false">${body}</svg>`;

  /* Shared shapes, front view in a 64 × 64 circle. */
  const SUIT = 'M8 64C10 51 20 45.5 32 45.5S54 51 56 64Z', COLLAR = 'M27 45.8 32 54 37 45.8';
  const YY = 'M32 12A20 20 0 0 1 32 52A10 10 0 0 1 32 32A10 10 0 0 0 32 12Z';
  const PEOPLE = {
    /* Freud: receding grey hair, short trimmed beard, small round glasses. */
    Freud: { face: [32, 29, 10, 12], ears: [22.2, 41.8], glass: [28.2, 35.8, 29, 2.8], hair: '#c9bfc0', hair2: '#a89ea3',
      locks: ['M22.3 28C21.8 20.5 26 17 32 17S42.2 20.5 41.7 28C40.6 24.5 38.4 22.4 35.2 22 31 21.4 26 23 22.3 28Z'],
      beard: 'M22.4 31.5C22.6 38.5 26.5 44 32 45 37.5 44 41.4 38.5 41.6 31.5 40.4 35.6 37 37.6 32 37.6 27 37.6 23.6 35.6 22.4 31.5Z',
      must: 'M27 35.2C29 33.2 35 33.2 37 35.2 35 36.3 29 36.3 27 35.2Z' },
    /* Jung: bald crown with white hair at the sides, broad moustache, no beard, round glasses. */
    Jung: { face: [32, 29, 11, 12.2], ears: [21, 43], glass: [27.8, 36.2, 29.5, 3.2], hair: WHITE, hair2: WHITE2,
      locks: ['M21.6 32C20.6 25 22 20.5 25.5 18.8 24 22.5 23.6 27 24 32Z', 'M42.4 32C43.4 25 42 20.5 38.5 18.8 40 22.5 40.4 27 40 32Z'],
      beard: '',
      must: 'M25.5 36C27.5 33 31 33.2 32 34.3 33 33.2 36.5 33 38.5 36 36.5 37.6 33.5 37.2 32 36.2 30.5 37.2 27.5 37.6 25.5 36Z' }
  };
  const glasses = (p, ink, w) => { const [a, b, y, r] = p.glass;
    return `<g fill="none" stroke="${ink}" stroke-width="${w}"><circle cx="${a}" cy="${y}" r="${r}"/><circle cx="${b}" cy="${y}" r="${r}"/><path d="M${a + r} ${y}H${b - r}"/></g>
      <circle cx="${a}" cy="${y + .2}" r=".65" fill="${ink}"/><circle cx="${b}" cy="${y + .2}" r=".65" fill="${ink}"/>`; };

  /* Flat colour blocks, used as is by the paper set and softened by the glow set. */
  function flat(p, o = {}) {
    const { skin = SKIN, white = p.hair, white2 = p.hair2, ink = INK, suit = INK, w = 1 } = o, [fx, fy, rx, ry] = p.face;
    return `<path d="${SUIT}" fill="${suit}"/><path d="${COLLAR}Z" fill="${PAPER}"/>
      <rect x="29" y="38" width="6" height="9" fill="${SKIN2}"/>
      ${p.ears.map(x => `<ellipse cx="${x}" cy="30" rx="1.8" ry="3" fill="${skin}"/>`).join('')}
      <ellipse cx="${fx}" cy="${fy}" rx="${rx}" ry="${ry}" fill="${skin}"/>
      ${p.locks.map(d => `<path d="${d}" fill="${white}"/>`).join('')}
      ${p.beard ? `<path d="${p.beard}" fill="${white}"/>` : `<path d="M30 39.3q2 1 4 0" fill="none" stroke="${SKIN2}" stroke-width="1.2" stroke-linecap="round"/>`}
      <path d="${p.must}" fill="${p.beard ? white2 : white}"/>
      ${glasses(p, ink, w)}`;
  }
  const yinyang = (dark, light) => `<circle cx="32" cy="32" r="20" fill="${light}"/><path d="${YY}" fill="${dark}"/><circle cx="32" cy="22" r="3" fill="${dark}"/><circle cx="32" cy="42" r="3" fill="${light}"/>`;
  const blobs = (c, f) => `<g filter="url(#${f})"><circle cx="18" cy="16" r="15" fill="${c}"/><circle cx="50" cy="40" r="16" fill="${mix(c, '#ffd3a8', .4)}"/><circle cx="30" cy="58" r="14" fill="${mix(c, '#8f6cf0', .35)}"/></g>`;
  const blur = (id, s) => `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${s}"/></filter>`;

  const SETS = {
    /* 1 · Paper cut-out: hard-edged flat shapes on the guide colour, with a darker offset layer like stacked paper. */
    cut: {
      person: (p, c) => { const [fx, fy, rx, ry] = p.face, dk = mix(c, INK, .3);
        return `<circle cx="32" cy="32" r="32" fill="${c}"/>
          <g fill="${dk}" transform="translate(2.2 1.6)"><path d="${SUIT}"/><ellipse cx="${fx}" cy="${fy}" rx="${rx}" ry="${ry}"/>${p.beard ? `<path d="${p.beard}"/>` : ''}</g>
          ${flat(p)}`; },
      yy: c => `<circle cx="32" cy="32" r="32" fill="${c}"/><circle cx="34.2" cy="33.6" r="20" fill="${mix(c, INK, .3)}"/>${yinyang(INK, PAPER)}`
    },
    /* 2 · Afterglow: the same figure, softened, inside a small light field like the home screen's. */
    glow: {
      person: (p, c) => { const a = uid(), b = uid();
        return `<defs>${blur(a, 5)}${blur(b, .22)}</defs><circle cx="32" cy="32" r="32" fill="${mix(c, PAPER, .6)}"/>${blobs(c, a)}
          <g filter="url(#${b})">${flat(p, { suit: mix(c, INK, .5), skin: '#fff1e4', white: mix(p.hair, '#ffffff', .5), white2: mix(p.hair2, '#ffffff', .4), ink: mix(c, INK, .7), w: .9 })}</g>`; },
      yy: c => { const a = uid(), b = uid();
        return `<defs>${blur(a, 5)}${blur(b, 1.1)}</defs><circle cx="32" cy="32" r="32" fill="${mix(c, PAPER, .6)}"/>${blobs(c, a)}
          <circle cx="32" cy="32" r="23" fill="#fff" opacity=".55" filter="url(#${a})"/><g filter="url(#${b})">${yinyang(mix(c, INK, .6), PAPER)}</g>`; }
    },
    /* 3 · Line and colour block: one ink line drawing on paper, with the guide colour printed slightly off-register beneath. */
    line: {
      person: (p, c) => { const [fx, fy, rx, ry] = p.face, s = `fill="${PAPER}" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"`;
        return `<circle cx="32" cy="32" r="32" fill="${PAPER}"/>
          <g fill="${c}" opacity=".9" transform="translate(2.6 2)"><circle cx="${fx + 4}" cy="${fy - 3}" r="${rx + 4}"/><path d="${SUIT}"/></g>
          <path d="${SUIT}" fill="none" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/><path d="${COLLAR}" fill="none" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>
          ${p.beard ? '' : `<path d="M29 40V46.5M35 40V46.5" stroke="${INK}" stroke-width="1.3"/>`}
          ${p.ears.map(x => `<ellipse cx="${x}" cy="30" rx="1.8" ry="3" ${s}/>`).join('')}
          <ellipse cx="${fx}" cy="${fy}" rx="${rx}" ry="${ry}" ${s}/>
          ${p.locks.map(d => `<path d="${d}" ${s}/>`).join('')}
          ${p.beard ? `<path d="${p.beard}" ${s}/>` : `<path d="M30 39.3q2 1 4 0" fill="none" stroke="${INK}" stroke-width="1.1" stroke-linecap="round"/>`}
          <path d="${p.must}" ${s}/>${glasses(p, INK, 1.1)}`; },
      yy: c => `<circle cx="32" cy="32" r="32" fill="${PAPER}"/>
        <path d="${YY}" fill="${c}" opacity=".9" transform="translate(2.6 2)"/>
        <g fill="none" stroke="${INK}" stroke-width="1.4"><circle cx="32" cy="32" r="20"/><path d="M32 12A10 10 0 0 1 32 32A10 10 0 0 0 32 52"/><circle cx="32" cy="42" r="3" stroke-width="1.2"/></g>
        <circle cx="32" cy="22" r="3" fill="${INK}"/>`
    }
  };

  window.GuideArt = {
    sets: Object.keys(SETS),
    draw(set, guide, c) {
      const s = SETS[set]; if (!s) return '';
      return svg(PEOPLE[guide] ? s.person(PEOPLE[guide], c) : s.yy(c));
    }
  };
})();
