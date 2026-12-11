/* Guide conversations and reflection cards, against the app's server (server/dream-chat.cjs).

   ?ai=live  POST /api/freud | /api/jung | /api/folklore  { dream, messages }  → { reply }
             POST the same path + /card with the finished conversation        → { card: { title, detail, association,
             reading, basis, question, fortune } }. Each reply and each card is one billed call.
   otherwise a stand-in answers in the same shape from rules in this browser (the page passes it in).
             Nothing is sent and nothing is billed.
   ?fail=CODE makes either answer with that server error (TIMEOUT, RATE_LIMITED, MISSING_CONFIG, REFUSED, CHAT_LIMIT …);
   ?fail=card:CODE fails only the card; ?fail=1 fails once, then works.

   The server's rules, checked here first so a request that cannot pass is never sent:
   messages alternate user / assistant and start with the user (the guide's opening question stays on the page);
   a reply needs the last message from the user, a card the last from the guide; at most 12 answers;
   1,500 characters per answer, 8,000 for the dream. */
(root => {
  const FIELDS = ['title', 'detail', 'association', 'reading', 'basis', 'question', 'fortune'];
  const ENDPOINT = { Freud: '/api/freud', Jung: '/api/jung', Folklore: '/api/folklore' };
  const MAX_DREAM = 8000, MAX_MESSAGE = 1500, MAX_REPLY = 2000, MAX_FIELD = 400, MAX_TURNS = 12, TIMEOUT_MS = 60000;
  /* Codes where waiting or sending again can help. The rest need a change first (shorter words, a server key). */
  const RETRY = new Set(['TIMEOUT', 'RATE_LIMITED', 'UNAVAILABLE', 'INVALID_RESPONSE']);

  const failure = code => Object.assign(new Error(code), { code, retry: RETRY.has(code) });
  const isCancel = e => e && e.name === 'AbortError';

  /* The page's messages ({ who: 'guide' | 'you', text }) as the server takes them: opening questions dropped,
     and only answered turns plus, for a reply, the answer being sent. */
  /* What an answer says: a sentence quoted from the dream (kept exactly as written, in quotation marks), then your own words. */
  const said = m => [m.quote ? `“${String(m.quote).trim()}”` : '', String(m.text || '').trim()].filter(Boolean).join('\n');
  function history(msgs) {
    const out = [];
    for (const m of msgs) {
      const role = m.who === 'you' ? 'user' : 'assistant', text = said(m);
      if (!text || m.failed) continue;
      if (!out.length && role === 'assistant') continue;
      if (out.length && out[out.length - 1].role === role) continue;
      out.push({ role, content: text });
    }
    return out;
  }

  function check({ guide, dream, messages }, forCard) {
    if (!ENDPOINT[guide] || typeof dream !== 'string' || !dream.trim() || !messages.length) throw failure('BAD_INPUT');
    if (dream.length > MAX_DREAM) throw failure('DREAM_TOO_LONG');
    if (messages[messages.length - 1].role !== (forCard ? 'assistant' : 'user')) throw failure('BAD_INPUT');
    if (messages.filter(m => m.role === 'user').length > MAX_TURNS) throw failure('CHAT_LIMIT');
    if (messages.some(m => m.content.length > (m.role === 'user' ? MAX_MESSAGE : MAX_REPLY))) throw failure('INPUT_TOO_LONG');
  }

  function create({ live: liveOpt = false, fetcher = (...a) => root.fetch(...a), fail = '', wait = 1100, timeout = TIMEOUT_MS } = {}) {
    let failedOnce = false;
    /* live may be a function, so turning real AI on in Settings takes effect without reloading. */
    const isLive = typeof liveOpt === 'function' ? liveOpt : () => liveOpt;
    const pause = (ms, signal) => new Promise((resolve, reject) => {
      const t = setTimeout(resolve, ms);
      signal?.addEventListener('abort', () => { clearTimeout(t); reject(new DOMException('Cancelled', 'AbortError')); }, { once: true });
    });

    async function call(path, body, signal, standIn) {
      if (!isLive()) {
        await pause(wait, signal);
        const forCard = path.endsWith('/card'), code = fail.startsWith('card:') ? (forCard ? fail.slice(5) : '') : fail;
        if (code === '1' && !failedOnce) { failedOnce = true; throw failure('UNAVAILABLE'); }
        if (code && code !== '1') throw failure(code);
        return standIn();
      }
      /* Cancelling from the page and running out of time both abort the request; only the second is an error. */
      const ctrl = new AbortController(), stop = () => ctrl.abort();
      signal?.addEventListener('abort', stop, { once: true });
      let late = false;
      const timer = setTimeout(() => { late = true; ctrl.abort(); }, timeout);
      try {
        const r = await fetcher(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctrl.signal });
        const data = await r.json().catch(() => null);
        if (!r.ok) throw failure(typeof data?.error?.code === 'string' ? data.error.code : 'UNAVAILABLE');
        return data;
      } catch (e) {
        if (late) throw failure('TIMEOUT');
        if (isCancel(e) || signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
        if (e.code) throw e;
        throw failure('UNAVAILABLE');
      } finally { clearTimeout(timer); signal?.removeEventListener('abort', stop); }
    }

    return {
      get live() { return isLive(); },
      /* One guide reply. standIn() returns the stand-in's line. */
      async reply({ guide, dream, msgs, signal, standIn }) {
        const req = { guide, dream, messages: history(msgs) };
        check(req, false);
        const data = await call(ENDPOINT[guide], { dream, messages: req.messages }, signal, () => ({ reply: standIn() }));
        const text = typeof data?.reply === 'string' ? data.reply.trim() : '';
        if (!text || text.length > MAX_REPLY) throw failure('INVALID_RESPONSE');
        return text;
      },
      /* A card drafted from the conversation. standIn() returns fields filled by rules (some may be empty). */
      async card({ guide, dream, msgs, signal, standIn }) {
        const req = { guide, dream, messages: history(msgs) };
        check(req, true);
        const data = await call(ENDPOINT[guide] + '/card', { dream, messages: req.messages }, signal, () => ({ card: standIn(), rules: true }));
        const c = data?.card;
        if (!c || typeof c !== 'object') throw failure('INVALID_RESPONSE');
        if (data.rules) return Object.fromEntries(FIELDS.map(k => [k, String(c[k] || '').slice(0, MAX_FIELD)]));
        if (!FIELDS.every(k => typeof c[k] === 'string' && c[k].trim() && c[k].length <= MAX_FIELD)) throw failure('INVALID_RESPONSE');
        return Object.fromEntries(FIELDS.map(k => [k, c[k].trim()]));
      }
    };
  }

  root.GuideAI = { create, history, said, isCancel, FIELDS, ENDPOINT, MAX_DREAM, MAX_MESSAGE, MAX_TURNS };
})(typeof window !== 'undefined' ? window : globalThis);
