/* B · Afterglow — interface language (English / 简体中文).
   Same shape as the 11.14 i18n.js: a dictionary keyed by the English text, t(key, values), set(locale).
   Only the app's own words are translated. Anything the person wrote, sample records, saved cards,
   conversations and posts sit inside translate="no" and are never touched; stored enums and IDs stay English.
   B's pages are built as HTML strings, so the translation is applied to what is rendered: exact interface
   strings in text and in aria-label / placeholder / alt / title, plus a few patterns for counts. */
(() => {
  const KEY = 'dreamstragm-b.locale.v1', P = new URLSearchParams(location.search);
  let locale = 'en';
  try { const saved = localStorage.getItem(KEY); if (['en', 'zh-CN'].includes(saved)) locale = saved; } catch {}
  if (['en', 'zh-CN'].includes(P.get('lang'))) locale = P.get('lang');
  const collect = P.get('i18n') === 'collect', missing = new Set();

  const zh = window.B_ZH || {};
  /* Inside the iPhone app a few lines change ("this browser" → "this iPhone"), in both languages:
     i18n.app.js. The app names itself in its user agent; ?shell=ios shows that wording in a browser. */
  const inApp = /\bDreamstragm-iOS\//.test(navigator.userAgent) || P.get('shell') === 'ios';
  const app = inApp ? (window.B_APP || {}) : {};
  /* Counts and other strings with a number in them. */
  const PATTERNS = window.B_ZH_PATTERNS || [];

  function lookup(key) {
    if (locale !== 'zh-CN') return app.en && Object.hasOwn(app.en, key) ? app.en[key] : null;
    if (app.zh && Object.hasOwn(app.zh, key)) return app.zh[key];
    if (Object.hasOwn(zh, key)) return zh[key];
    for (const [re, f] of PATTERNS) { const m = key.match(re); if (m) return f(m, T); }
    return null;
  }
  /* The page is rewritten as it renders in Chinese, and in English inside the app. */
  const active = () => locale === 'zh-CN' || inApp;
  const T = k => lookup(k) ?? k;
  function t(key, values = {}) {
    let text = lookup(key) ?? key;
    return text.replace(/\{(\w+)\}/g, (match, name) => Object.hasOwn(values, name) ? String(values[name]) : match);
  }

  /* ---------- Applying it to what is on screen ---------- */
  const ATTRS = ['aria-label', 'placeholder', 'alt', 'title', 'data-ph'];
  const skip = el => !el || el.closest('[translate="no"],script,style,textarea,svg,canvas');
  const has = s => /[A-Za-z]/.test(s);
  function trText(node) {
    const raw = node.nodeValue, key = raw.trim(); if (!key || !has(key) || skip(node.parentElement)) return;
    const v = lookup(key);
    // Text already in Chinese (with a Latin word such as "iPhone" in it) is done, not missing.
    if (v == null) { if (collect && locale === 'zh-CN' && !/[\u3400-\u9fff]/.test(key)) missing.add(key); return; }
    if (v !== key) node.nodeValue = raw.replace(key, v);
  }
  /* A text box's own placeholder is interface text; what is typed in it never is. */
  function trAttrs(el) {
    if (!el || el.closest('[translate="no"],script,style,svg,canvas')) return;
    for (const a of ATTRS) {
      const key = el.getAttribute(a); if (!key || !has(key)) continue;
      const v = lookup(key.trim());
      if (v == null) { if (collect && locale === 'zh-CN') missing.add('@' + key.trim()); continue; }
      if (v !== key) el.setAttribute(a, v);
    }
  }
  function walk(root) {
    if (!active() || !root) return;
    if (root.nodeType === 3) { trText(root); return; }
    if (root.nodeType !== 1) return;
    trAttrs(root);
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) n.nodeType === 3 ? trText(n) : trAttrs(n);
  }
  /* New or changed content is translated as it appears: pages, sheets, toasts, live hints. */
  let watching = false;
  const mo = new MutationObserver(list => {
    for (const m of list) {
      if (m.type === 'characterData') trText(m.target);
      else if (m.type === 'attributes') trAttrs(m.target);
      else m.addedNodes.forEach(walk);
    }
  });
  function watch() {
    if (watching || !active() || !document.body) return;
    mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    watching = true; walk(document.body);
  }
  function apply() {
    document.documentElement.lang = locale;
    document.title = 'Dreamstragm';
    if (active()) watch(); else if (watching) { mo.disconnect(); watching = false; }
  }
  /* Switching back to English: the page is rendered again from its English source by the caller. */
  function set(value) {
    if (!['en', 'zh-CN'].includes(value)) throw Error('Unsupported language');
    locale = value; apply();
    try { localStorage.setItem(KEY, locale); return true; } catch { return false; }
  }
  if (document.body) apply(); else document.addEventListener('DOMContentLoaded', apply);
  window.I18n = { t, set, locale: () => locale, inApp, intl: () => locale === 'zh-CN' ? 'zh-CN' : 'en-GB', walk, missing: () => [...missing].sort() };
})();
