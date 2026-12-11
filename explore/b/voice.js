/* B · real voice input: speech becomes text while you talk.
   - In the iPhone app (ios/), Apple's speech recognition does it, on the phone when it can (SpeechBridge.swift).
   - In a browser, its own speech recognition does it, where there is one (Chrome, Edge, Safari). The browser may
     send the audio to its maker's speech service; the page says so.
   Nothing here records or keeps audio. Where neither exists, or with ?voice=sim, kind is null and the page uses
   the simulated voice from demo.js, labelled as simulated. */
(() => {
  const bridge = () => window.webkit?.messageHandlers?.dsSpeech;
  const Web = window.SpeechRecognition || window.webkitSpeechRecognition;
  const kind = new URLSearchParams(location.search).get('voice') === 'sim' ? null : bridge() ? 'native' : Web ? 'web' : null;

  /* Chinese runs on without spaces; other text is joined with one. */
  const CJK = /[㐀-鿿　-〿＀-￯]/;
  const join = (a, b) => { a = (a || '').trim(); b = (b || '').trim(); return a && b ? a + (CJK.test(a.slice(-1)) || CJK.test(b[0]) ? '' : ' ') + b : a || b; };

  /* One listening session: what is settled, what is still being heard, and how loud it is. */
  let s = null, lastOnDevice = null;
  const commit = () => { if (!s) return; s.final = join(s.final, s.current); s.current = ''; };
  const bump = v => { if (s) s.level = Math.max(s.level, v); };

  function startWeb(lang) {
    const r = new Web();
    r.lang = lang; r.continuous = true; r.interimResults = true;
    let began = 0, heard = false;
    r.onstart = () => { began = performance.now(); heard = false; };
    r.onresult = e => {
      if (s?.r !== r) return;
      let text = '';
      for (let i = 0; i < e.results.length; i++) text = join(text, e.results[i][0].transcript);
      if (text !== s.current) bump(.75);
      s.current = text; heard = true; s.quick = 0;
    };
    r.onerror = e => {
      if (s?.r !== r) return;
      const code = { 'not-allowed': 'denied', 'service-not-allowed': 'denied', network: 'network', 'audio-capture': 'nomic', 'language-not-supported': 'lang' }[e.error];
      if (code) fail(code);   /* no-speech and aborted: the session ends and starts again below. */
    };
    /* Browsers end a session after a pause. While still listening, keep what was heard and start again,
       unless sessions keep ending at once with nothing heard. */
    r.onend = () => {
      if (s?.r !== r) return;
      commit();
      if (!heard && performance.now() - began < 1500 && ++s.quick > 3) return fail('failed');
      try { r.start(); } catch { fail('failed'); }
    };
    try { r.start(); } catch { return fail('failed'); }
    s.r = r;
  }

  /* The page stops listening itself (and keeps what was heard) before this session is dropped. */
  function fail(code) {
    s?.onError?.(code);
    stop();
  }

  function start({ lang = 'en-US', onError, onMode } = {}) {
    stop();
    s = { final: '', current: '', level: 0, quick: 0, onDevice: null, onError, onMode, t: performance.now() };
    if (kind === 'native') bridge().postMessage({ cmd: 'start', lang });
    else if (kind === 'web') startWeb(lang);
  }

  /* Ends listening and returns everything heard, including words not yet settled. */
  function stop() {
    if (!s) return '';
    const done = s; s = null;
    if (kind === 'native') bridge()?.postMessage({ cmd: 'stop' });
    if (done.r) { done.r.onend = done.r.onresult = done.r.onerror = null; try { done.r.abort(); } catch {} }
    return join(done.final, done.current);
  }

  window.BVoice = {
    kind, join, start, stop,
    get on() { return !!s; },
    /* null until the phone says; true when speech becomes text on the phone itself. */
    get onDevice() { return s ? s.onDevice : lastOnDevice; },
    heard: () => s ? { final: s.final, interim: s.current } : { final: '', interim: '' },
    elapsed: () => s ? (performance.now() - s.t) / 1000 : 0,
    /* For the light: the microphone level from the phone, or a swell each time new words arrive. */
    level() { if (!s) return 0; const v = s.level; s.level *= .9; return v; },
    /* Messages from SpeechBridge.swift. */
    _native(m) {
      if (!s || kind !== 'native') return;
      if (m.type === 'text') { if (m.text !== s.current) bump(.5); s.current = m.text; if (m.final) commit(); }
      else if (m.type === 'segment') commit();
      else if (m.type === 'level') bump(Math.min(1, m.v));
      else if (m.type === 'mode') { s.onDevice = lastOnDevice = !!m.onDevice; s.onMode?.(); }
      else if (m.type === 'error') fail(m.code);
    }
  };
})();
