/* B · Afterglow — one living light field that listens, gathers, and condenses into an imprint. */
(() => {
  'use strict';
  const D = DS, esc = D.esc, S = D.session, sig = new D.Signal();
  const app = document.getElementById('app'), sheetEl = document.getElementById('sheet'), cv = document.getElementById('field');
  let view = 'home', curId = null, tab = 'gathered', rtab = 'gathered', rec = 'stopped', review = { state: 'processing' }, cue = '', token = 0, liveTimer = null;
  const CUES = ['Where were you?', 'Who was there?', 'A colour', 'A sound', 'How did it end?'];
  const STARTERS = { 'Where were you?': 'I was in ', 'Who was there?': 'There was ', 'A colour': 'The colour was ', 'A sound': 'I could hear ', 'How did it end?': 'It ended when ' };

  /* ---------- The field: the one core dynamic effect ---------- */
  const field = {
    ctx: cv.getContext('2d'), mode: 'idle', center: { x: .62, y: .5 }, spread: .3, ptr: null, kick: 0,
    blobs: ['#ff7f66', '#8f6cf0', '#ffb08a', '#c4a2ff', '#ff9ec4', '#7454e6', '#ffc9a8'].map((c, i) => ({ c, ph: i * 1.7, sp: .55 + i * .12, x: .5 + Math.cos(i) * .2, y: .5 + Math.sin(i) * .2, r: .2 + (i % 3) * .05 })),
    resize() { const r = cv.getBoundingClientRect(); cv.width = Math.max(1, r.width * .5); cv.height = Math.max(1, r.height * .5); if (D.reduced) this.draw(); },
    set(mode, center, spread) { this.mode = mode; if (center) this.center = center; if (spread) this.spread = spread; document.body.classList.toggle('grey', mode === 'grey'); if (D.reduced) this.still(); },
    still() { for (let k = 0; k < 90; k++) this.step(4000 + k * 16, true); this.draw(); },
    step(t, quiet) {
      const lvl = quiet ? 0 : (this.mode === 'listen' ? sig.level() : 0);
      const gather = this.mode === 'gather' || this.mode === 'condense';
      for (const b of this.blobs) {
        const sp = gather ? .06 : this.spread * (1 + lvl * .35);
        const tx = this.center.x + sp * Math.cos(t * b.sp * .00035 + b.ph) * (gather ? 1 : 1.15);
        const ty = this.center.y + sp * Math.sin(t * b.sp * .00028 + b.ph * 1.3) * .8;
        b.x += (tx - b.x) * (gather ? .045 : .03); b.y += (ty - b.y) * (gather ? .045 : .03);
        if (this.ptr && !quiet) {
          const dx = b.x - this.ptr.x, dy = b.y - this.ptr.y, d = Math.hypot(dx, dy) || .001;
          if (d < .3) { const f = (.3 - d) * .22; b.x += dx / d * f; b.y += dy / d * f; }
        }
        const target = (this.mode === 'condense' ? .09 : gather ? .14 : b.r) * (1 + lvl * 1.1 + this.kick * .4);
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
    loop() { const f = t => { if (!document.hidden) { this.step(t); this.draw(); } requestAnimationFrame(f); }; requestAnimationFrame(f); },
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
    st.addEventListener('pointerdown', e => field.touch(e, true));
    st.addEventListener('pointermove', e => field.touch(e));
    st.addEventListener('pointerleave', () => field.ptr = null);
    st.addEventListener('pointerup', () => setTimeout(() => field.ptr = null, 400));
  }

  /* ---------- Imprint: rule-drawn from the text, never an interpretation ---------- */
  function imprint(d) {
    const r = D.rng(D.hash(d.original)), n = 5 + D.words(d.original) % 4, rot = r() * 360;
    const cols = ['#ff7f66', '#8f6cf0', '#ffb08a', '#b996ff', '#ff9ec4'];
    let s = '';
    for (let i = 0; i < n; i++) {
      const a = rot + i * 360 / n + (r() - .5) * 16, rx = 20 + r() * 10, ry = 8 + r() * 7, off = 11 + r() * 8;
      s += `<ellipse cx="${(50 + off).toFixed(1)}" cy="50" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${cols[(i + ((r() * 5) | 0)) % 5]}" opacity=".6" transform="rotate(${a.toFixed(1)} 50 50)"/>`;
    }
    return `<svg class="imprint" viewBox="0 0 100 100" aria-hidden="true">${s}<circle cx="50" cy="50" r="${(2.5 + r() * 2.5).toFixed(1)}" fill="#2b1838"/></svg>`;
  }

  const short = d => D.fmt(d, { weekday: 'short', day: 'numeric' });
  const long = d => D.fmt(d, { weekday: 'long', day: 'numeric', month: 'long' });

  /* ---------- Views ---------- */
  function home() {
    const dft = S.draft;
    return `
      <header class="top"><span class="brand">dreamstragm</span><span>${D.fmt(D.today, { weekday: 'short', day: 'numeric', month: 'short' })}</span></header>
      <div class="stage" id="stage"><p class="hint">touch the light — it moves with you</p></div>
      <h1 class="q">What’s still<br>with you?</h1>
      <div class="cta"><button class="speak" data-a="speak"><span class="ring"></span>Speak</button><button class="write" data-a="write">Write</button></div>
      ${dft && dft.text ? `<button class="resume" data-a="resume"><b>Continue</b> · “${esc(dft.text.slice(0, 42))}…”</button>` : ''}
      <section class="recent">
        <div class="rh"><h2>Recent imprints</h2>${D.dreams.length ? `<button data-a="archive">All ${D.dreams.length}</button>` : ''}</div>
        ${D.dreams.length ? `<div class="strip">${D.dreams.slice(0, 5).map(d => `<button class="imp-btn" data-a="open:${d.id}" aria-label="${esc(d.title || 'Untitled')}, ${long(d.date)}">${imprint(d)}<span>${short(d.date)}</span></button>`).join('')}</div>`
          : `<p class="empty">No imprints yet. The first dream you keep will leave one here.</p>`}
      </section>
      <nav class="foot"><button data-a="archive">Archive</button><button data-a="sheet:patterns">Patterns</button><button data-a="sheet:settings">Settings</button></nav>
      <p class="demo">Demo — voice, tidy-up and saving are simulated. Resets on refresh.</p>`;
  }

  function archive() {
    return `
      <header class="top"><button data-a="home">‹ Home</button><span>${D.dreams.length} imprints</span></header>
      ${D.dreams.length ? `<div class="grid">${D.dreams.map(d => `<button data-a="open:${d.id}">${imprint(d)}<b>${esc(d.title || 'Untitled')}</b><span>${short(d.date)}</span></button>`).join('')}</div>` : `<p class="empty">Nothing kept yet.</p>`}
      <nav class="foot" style="margin-top:auto"><button data-a="sheet:patterns">Patterns</button></nav>`;
  }

  function record() {
    const d = S.draft, voice = d.mode === 'voice', live = voice && rec === 'recording', empty = !d.text.trim();
    let body, controls;
    if (live) {
      body = `<p class="transcript" id="live" aria-live="polite"></p>`;
      controls = `<button class="pill big" data-a="stop">I’m done</button>`;
    } else if (voice && empty && !d.secs) {
      body = `<p class="transcript"><span class="wait">Speak in any order. Tap a cue above if you get stuck.</span></p>`;
      controls = `<button class="pill big" data-a="more"><span class="ring" style="width:14px;height:14px;border-radius:50%;background:var(--coral)"></span>Start speaking</button>`;
    } else if (voice && empty) {
      body = `<p class="notice"><b>Nothing came through.</b>Try once more, or write a few words.</p>`;
      controls = `<button class="pill" data-a="more">Speak again</button><button class="pill light" data-a="mode:text">Write instead</button>`;
    } else {
      body = `<textarea data-f="text" aria-label="Dream text" placeholder="Anything — a place, a face, a feeling you had there.">${esc(d.text)}</textarea>`;
      controls = `<button class="pill big" id="tidyBtn" data-a="tidy" ${D.words(d.text) ? '' : 'disabled'}>Gather it</button>
        ${voice ? `<button class="tlink" data-a="more">Keep talking</button>` : `<button class="tlink" data-a="mode:voice">Speak instead</button>`}<button class="tlink" data-a="discard">Discard</button>`;
    }
    return `
      <header class="top"><button data-a="home">‹ Back</button><span id="timer">${live ? 'Listening · ' + D.mmss(d.secs) : voice ? (d.secs ? 'Paused · ' + D.mmss(d.secs) : 'Ready') : 'Writing'}</span></header>
      <div class="stage short" id="stage">${cue ? `<p class="cue-show">${esc(cue)}</p>` : ''}</div>
      <div class="cues" aria-label="Recall cues">${CUES.map(c => `<button class="cue" data-a="cue:${c}">${c}</button>`).join('')}</div>
      <section class="paper">
        <div class="pmeta"><input type="date" data-f="date" value="${d.date}" max="${D.today}" aria-label="Date"><input data-f="title" value="${esc(d.title)}" placeholder="Title — later is fine" aria-label="Title" autocomplete="off"></div>
        ${body}
        <div class="row">${controls}</div>
        ${voice ? `<p class="note">${sig.note ? esc(sig.note) + '. ' : ''}${D.useMic ? 'Light follows your microphone level (not recorded).' : 'Light follows a simulated voice.'} <button data-a="mic">${D.useMic ? 'Use simulation' : 'Use microphone'}</button> · Transcript is simulated.</p>` : ''}
      </section>`;
  }

  function reviewV() {
    const d = S.draft;
    if (review.state === 'processing') return `
      <header class="top"><span>Gathering</span><button data-a="edit">Cancel</button></header>
      <div class="stage" style="height:40vh"><div class="gather" role="status"><b>Gathering your words…</b><span>Simulated tidy-up · no AI</span></div></div>
      <section class="paper"><p class="threads"><span style="font-size:13px;color:var(--soft)">Your words, kept as they are</span></p><div class="reading dim">${esc(d.text)}</div></section>`;
    if (review.state === 'failed') return `
      <header class="top"><span>Paused</span><button data-a="edit">Edit</button></header>
      <div class="stage" style="height:22vh"></div>
      <section class="paper"><p class="notice"><b>The tidy-up didn’t come back.</b>Your words are safe here.</p><div class="reading dim">${esc(d.text)}</div>
        <div class="row"><button class="pill big" data-a="retry">Try again</button><button class="tlink" data-a="save">Keep as written</button></div></section>`;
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
        <div class="reading">${rtab === 'gathered' ? esc(r.text) : D.markFillers(d.text)}</div>
        ${rtab === 'original' && r.removed.length ? `<p class="note">Struck through: filler words the tidy-up removes.</p>` : ''}
        <div class="pmeta" style="margin-top:12px;border-top:1px solid var(--line);border-bottom:0;padding-top:6px"><input data-f="title" value="${esc(d.title)}" placeholder="Give it a title — or later" aria-label="Title" autocomplete="off"></div>
        <div class="threads"><p>Threads to keep · words that matched</p><div class="chips">${Object.entries(r.hits).map(([k, w]) => `<button class="chip" aria-pressed="${d.chosen.includes(k)}" data-a="tag:${k}">${k}<small>${esc(w.join(', '))}</small></button>`).join('') || '<span class="note">None matched</span>'}</div></div>
        <div class="row"><button class="pill big" data-a="save">Keep this dream</button></div>
        <p class="note">Rule-based demo — filler words removed, capitals fixed. Your words are always kept.</p>
      </section>`;
  }

  function detail() {
    const d = D.byId(curId), { i, older, newer } = D.neighbours(curId), n = D.dreams.length, t = D.tidy(d.original);
    return `
      <header class="top"><button data-a="archive">‹ Imprints</button><span>${n - i} of ${n}</span></header>
      <div class="d-head" id="swipe">
        <div class="d-imp ${swapIn ? 'in' : ''}">${imprint(d)}</div>
        <div class="d-meta"><span class="date">${long(d.date)}</span><h1 class="${d.title ? '' : 'untitled'}">${esc(d.title || 'Untitled')}</h1><small>${D.words(d.original)} words</small></div>
      </div>
      <section class="paper">
        <div class="tabs"><button aria-pressed="${tab === 'gathered'}" data-a="tab:gathered">Gathered</button><button aria-pressed="${tab === 'original'}" data-a="tab:original">Your words</button></div>
        <div class="reading">${tab === 'gathered' ? esc(t.text) : D.markFillers(d.original)}</div>
        ${d.tags.length ? `<div class="chips">${d.tags.map(x => `<span class="chip">${x}</span>`).join('')}</div>` : ''}
        <div class="acts"><button data-a="sheet:image">Picture</button><button data-a="sheet:interpret">Interpret</button><button data-a="sheet:share">Share</button></div>
      </section>
      <nav class="pager"><button data-a="nav:${older ? older.id : ''}" ${older ? '' : 'disabled'} aria-label="Older dream">‹</button><span>swipe for nearby dreams</span><button data-a="nav:${newer ? newer.id : ''}" ${newer ? '' : 'disabled'} aria-label="Newer dream">›</button></nav>
      <p class="caption">Imprint drawn by rule from the text’s letters and length — not an interpretation.</p>`;
  }

  /* ---------- Render ---------- */
  let swapIn = false;
  function render() {
    clearInterval(liveTimer);
    document.body.className = 'v-' + view + (field.mode === 'grey' ? ' grey' : '');
    app.innerHTML = ({ home, archive, record, review: reviewV, detail })[view]();
    swapIn = false;
    requestAnimationFrame(() => field.resize());
    bindStage();
    if (view === 'record' && rec === 'recording') liveTranscript();
    if (view === 'detail') bindSwipe();
  }
  const go = v => { view = v; placeField(); render(); window.scrollTo(0, 0); };
  function placeField() {
    if (view === 'home') field.set('idle', { x: .62, y: .45 }, .3);
    if (view === 'record') field.set(rec === 'recording' ? 'listen' : 'idle', { x: .5, y: .42 }, .24);
    if (view === 'detail' || view === 'archive') field.set('idle', { x: .3, y: .35 }, .18);
  }

  function liveTranscript() {
    const el = document.getElementById('live'), timer = document.getElementById('timer');
    let shown = 0;
    if (S.draft.textBase) el.innerHTML = esc(S.draft.textBase) + ' ';
    const tick = () => {
      const r = D.liveText(S.draft, sig);
      timer.textContent = 'Listening · ' + D.mmss(r.secs);
      if (!r.added.length && !S.draft.textBase) { el.innerHTML = '<span class="wait">Listening… start anywhere.</span>'; return; }
      if (shown === 0 && !S.draft.textBase) el.innerHTML = '';
      while (shown < r.added.length) { const s = document.createElement('span'); s.className = 'w'; s.textContent = r.added[shown++] + ' '; el.append(s); }
      el.scrollTop = el.scrollHeight;
    };
    tick(); liveTimer = setInterval(tick, 120);
  }

  function bindSwipe() {
    const el = document.getElementById('swipe'); let x0 = null;
    el.addEventListener('pointerdown', e => x0 = e.clientX);
    el.addEventListener('pointerup', e => {
      if (x0 === null) return; const dx = e.clientX - x0; x0 = null;
      const { older, newer } = D.neighbours(curId);
      if (dx < -50 && older) nav(older.id); if (dx > 50 && newer) nav(newer.id);
    });
  }
  function nav(id) { curId = id; swapIn = !D.reduced; render(); }

  async function startRec() {
    D.beginRec(S.draft); rec = 'recording'; view = 'record';
    await sig.start(D.useMic); placeField(); render();
  }
  function stopRec() { if (sig.on) D.endRec(S.draft, sig); rec = 'stopped'; if (view === 'record') field.set('idle'); }

  function startTidy() {
    const my = ++token; review = { state: 'processing' }; rtab = 'gathered'; view = 'review';
    field.set('gather', { x: .5, y: .45 }); render(); window.scrollTo(0, 0);
    D.runTidy(S.draft.text).then(r => {
      if (my !== token || view !== 'review') return;
      review = { state: 'result', result: r }; S.draft.chosen = S.draft.chosen.filter(k => r.hits[k]);
      field.set('idle', { x: .5, y: .35 }, .2); render();
    }, e => {
      if (my !== token || view !== 'review') return;
      review = { state: e.code === 'empty' ? 'empty' : 'failed' }; field.set(e.code === 'empty' ? 'idle' : 'grey'); render();
    });
  }

  function doSave() {
    token++;
    const dream = D.save();
    field.set('condense', { x: .5, y: .5 });
    const ov = document.createElement('div');
    ov.className = 'born'; ov.setAttribute('role', 'status');
    ov.innerHTML = `${imprint(dream)}<b>Kept.</b><span>This imprint is drawn by rule from your words — not an interpretation. (Demo, not stored.)</span>`;
    setTimeout(() => document.body.append(ov), D.reduced ? 0 : 650);
    setTimeout(() => { ov.remove(); curId = dream.id; tab = 'gathered'; go('detail'); }, D.reduced ? 1200 : 2300);
  }

  function toast(m) { const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = m; document.body.append(t); setTimeout(() => t.remove(), 1800); }

  function openSheet(kind, extra) {
    const d = curId && D.byId(curId); let body = '';
    if (kind === 'image') body = `<h3>Picture</h3><div class="art">${imprint(d)}</div><p>In the app you shape the scene in words, choose a style, and an image model paints one picture — a paid call, not made in this demo. The imprint above is the rule-drawn stand-in.</p>`;
    if (kind === 'interpret') body = `<h3>Interpret</h3><p>${extra ? `In the app, the ${esc(extra)} guide would read this dream and talk it through with you. Not called here, so nothing is made up.` : 'Pick a voice to talk it through with.'}</p><div class="list">${['Freud', 'Jung', 'Folklore'].map(l => `<button class="pill ${extra === l ? '' : 'light'}" data-a="lens:${l}">${l}</button>`).join('')}</div>`;
    if (kind === 'share') body = `<h3>Share</h3><div class="list"><button class="pill light" data-a="shared">Send the words</button><button class="pill light" data-a="shared">Send the imprint</button><button class="pill light" data-a="shared">Circle · threads only, on this device</button></div><p>Your dreams stay private unless you choose one of these.</p>`;
    if (kind === 'patterns') {
      const c = {}; D.dreams.forEach(x => x.tags.forEach(t => c[t] = (c[t] || 0) + 1));
      body = `<h3>Patterns</h3><p>Planned: a field made of all your imprints, grouped by shared threads, plus simple counts. Not built in this round. Thread counts from the demo data:</p><div class="chips">${Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<span class="chip">${k}<small>${v}</small></span>`).join('') || '<span class="note">Nothing yet</span>'}</div>`;
    }
    if (kind === 'settings') body = `<h3>Settings</h3><p>Language, white noise, backup &amp; restore, delete everything, privacy. Kept from the current app; not redesigned here.</p>`;
    sheetEl.innerHTML = `<div class="in" role="dialog" aria-modal="true"><button class="x" data-a="close">Close</button>${body}</div>`;
    sheetEl.hidden = false;
  }

  /* ---------- Events ---------- */
  document.addEventListener('click', e => {
    if (e.target === sheetEl) { sheetEl.hidden = true; return; }
    const b = e.target.closest('[data-a]'); if (!b) return;
    const i = b.dataset.a.indexOf(':'), a = i < 0 ? b.dataset.a : b.dataset.a.slice(0, i), v = i < 0 ? '' : b.dataset.a.slice(i + 1);
    switch (a) {
      case 'home': stopRec(); cue = ''; go('home'); break;
      case 'archive': go('archive'); break;
      case 'speak': if (!S.draft) D.newDraft('voice'); S.draft.mode = 'voice'; startRec(); break;
      case 'write': if (!S.draft) D.newDraft('text'); S.draft.mode = 'text'; rec = 'stopped'; go('record'); app.querySelector('textarea')?.focus(); break;
      case 'resume': rec = 'stopped'; go('record'); break;
      case 'mode': stopRec(); S.draft.mode = v; go('record'); break;
      case 'stop': stopRec(); render(); break;
      case 'more': startRec(); break;
      case 'mic': D.useMic = !D.useMic; if (sig.on) { stopRec(); startRec(); } else render(); break;
      case 'cue':
        if (S.draft.mode === 'voice' && rec !== 'recording') { cue = v; render(); field.kick = 1; }
        else if (S.draft.mode === 'text') {
          S.draft.text = (S.draft.text.trim() ? S.draft.text.trim() + '\n' : '') + STARTERS[v]; cue = v; render();
          const ta = app.querySelector('textarea'); if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
        } else { cue = v; const st = document.getElementById('stage'); st.innerHTML = `<p class="cue-show">${esc(v)}</p>`; field.kick = 1; }
        break;
      case 'discard': stopRec(); S.draft = null; cue = ''; go('home'); toast('Let go of that draft'); break;
      case 'tidy': stopRec(); cue = ''; startTidy(); break;
      case 'retry': startTidy(); break;
      case 'edit': token++; S.draft.mode = 'text'; rec = 'stopped'; go('record'); break;
      case 'rtab': rtab = v; render(); break;
      case 'tag': { const c = S.draft.chosen, k = c.indexOf(v); k < 0 ? c.push(v) : c.splice(k, 1); b.setAttribute('aria-pressed', k < 0); break; }
      case 'save': doSave(); break;
      case 'open': curId = v; tab = 'gathered'; go('detail'); break;
      case 'tab': tab = v; render(); break;
      case 'nav': if (v) nav(v); break;
      case 'sheet': openSheet(v); break;
      case 'lens': openSheet('interpret', v); break;
      case 'shared': sheetEl.hidden = true; toast('Demo — nothing was sent'); break;
      case 'close': sheetEl.hidden = true; break;
    }
  });
  document.addEventListener('input', e => {
    const f = e.target.dataset.f; if (!f || !S.draft) return;
    S.draft[f] = e.target.value;
    if (f === 'text') { const t = document.getElementById('tidyBtn'); if (t) t.disabled = !D.words(S.draft.text); }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') sheetEl.hidden = true; });

  placeField(); render();
})();
