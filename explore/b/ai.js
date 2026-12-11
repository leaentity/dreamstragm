/* B · AI connection.
   Tidy-up goes through 11.14's own client (shared/1114/tidy.js), which POSTs { text } to /api/organize
   and checks the answer: { organizedText, suggestedTags: [{ name, type }] }, every tag found in the text.

   ?ai=live  calls the app's server. Open B from the Node server (same origin); it uses the server's
             OpenAI key, and each gather is one billed call.
   otherwise a stand-in answers in the same shape, from rules in this browser. Nothing is sent and
             nothing is billed. ?fail=CODE makes it answer with that server error (TIMEOUT, RATE_LIMITED,
             MISSING_CONFIG, REFUSED, INPUT_TOO_LONG …); ?fail=1 fails once, then works.

   Access code (Settings → Real AI): on a public deployment the server only answers AI requests that carry the
   access code. A code the server accepted is kept in this browser and turns real AI on, with no ?ai=live
   needed; ?ai=demo keeps the stand-in even then. */
(() => {
  const P = new URLSearchParams(location.search), D = window.DS;
  const KEY = 'dreamstragm-b.access.v1';
  let code = ''; try { code = localStorage.getItem(KEY) || ''; } catch { /* storage blocked: no saved code */ }
  const isLive = () => P.get('ai') !== 'demo' && (P.get('ai') === 'live' || !!code);
  /* Same-origin fetch with the access code, when there is one. */
  const send = (url, o = {}, c = code) => fetch(url, { ...o, headers: { ...(o.headers || {}), ...(c ? { 'X-Access-Code': c } : {}) } });
  const MAX = 4000; /* the server's limit, in characters */

  /* The stand-in's suggestions: a short fixed word list, matched in the text as written. */
  const PEOPLE = /\b(grandma|grandpa|granny|mum|mom|dad|mother|father|sister|brother|aunt|uncle|teacher)\b/gi;
  const PLACES = /\b(library|station|school|beach|forest|kitchen|hospital|garden|attic|church|market|harbou?r)\b/gi;
  const STATUS = { BAD_INPUT: 400, BAD_ORIGIN: 403, INPUT_TOO_LONG: 413, REFUSED: 422, RATE_LIMITED: 429, BILLING_REQUIRED: 429,
    INVALID_RESPONSE: 502, MISSING_CONFIG: 503, AUTH_FAILED: 503, MODEL_UNAVAILABLE: 503, CONFIG_INVALID: 503, UNAVAILABLE: 503, TIMEOUT: 504 };
  let failedOnce = false;
  const answer = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  function suggest(text) {
    const out = [], seen = new Set();
    for (const [re, type] of [[PEOPLE, 'person'], [PLACES, 'place']]) {
      for (const m of text.matchAll(re)) { const k = m[0].toLowerCase(); if (!seen.has(k) && out.length < 8) { seen.add(k); out.push({ name: m[0], type }); } }
    }
    return out;
  }
  function standIn(url, { body, signal }) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const fail = P.get('fail'), text = JSON.parse(body).text;
        if (fail === '1' && !failedOnce) { failedOnce = true; return resolve(answer(503, { error: { code: 'UNAVAILABLE' } })); }
        if (fail && STATUS[fail]) return resolve(answer(STATUS[fail], { error: { code: fail } }));
        if (text.length > MAX) return resolve(answer(413, { error: { code: 'INPUT_TOO_LONG' } }));
        /* The shared rule-based tidy can leave "think,." when a sentence ends on a comma; drop the stray comma. */
        resolve(answer(200, { organizedText: D.tidy(text).text.replace(/[,;:]+(?=[.!?](?:\s|$))/g, ''), suggestedTags: suggest(text) }));
      }, 2400);
      signal?.addEventListener('abort', () => { clearTimeout(timer); reject(new DOMException('Aborted', 'AbortError')); });
    });
  }

  const client = DreamTidy.create({ fetcher: (url, o) => isLive() ? send(url, o) : standIn(url, o) });
  const codeOf = message => Object.keys(DreamTidy.messages).find(k => DreamTidy.messages[k] === message) || '';
  /* Checks a code with the server (no AI call, nothing billed) and keeps it only if the server accepts it. */
  const failed = k => Object.assign(new Error(k), { code: k });
  async function useCode(c) {
    c = String(c || '').trim(); if (!c) throw failed('ACCESS_REQUIRED');
    let r; try { r = await send('/api/access', { method: 'POST' }, c); } catch { throw failed('UNAVAILABLE'); }
    if (!r.ok) { const d = await r.json().catch(() => null); throw failed(d?.error?.code || 'UNAVAILABLE'); }
    code = c; try { localStorage.setItem(KEY, c); } catch { /* kept for this visit only */ }
  }
  function forgetCode() { code = ''; try { localStorage.removeItem(KEY); } catch { /* nothing kept */ } }
  window.BAI = {
    get live() { return isLive(); }, MAX, messages: DreamTidy.messages, codeOf,
    fetch: (url, o) => send(url, o), hasCode: () => !!code, useCode, forgetCode,
    tidy: text => client.request(text),
    cancel: () => client.cancel(),
    busy: () => client.busy()
  };
})();
