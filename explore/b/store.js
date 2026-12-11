/* B on the 11.14 data layer.
   Dreams are read and written through DreamStore (shared/1114/storage.js, copied unchanged),
   in B's own preview database. The app's database (dreamstragm-local) is never opened.
   A save only counts once the store has written it; on failure the caller keeps the draft.
   ?empty=1 uses a temporary in-memory store with no dreams (nothing is kept). */
(function () {
  'use strict';
  const D = window.DS, P = new URLSearchParams(location.search);
  const DB = 'dreamstragm-b-preview', VERSION = 1, UNTITLED = 'Untitled dream';

  /* The same contract as the app's own IndexedDB driver (open, read, write with a revision check),
     pointed at a different database. */
  function previewDriver() {
    let db;
    return {
      async open() {
        if (!globalThis.indexedDB) throw new Error('This browser has no local storage here.');
        db = await new Promise((resolve, reject) => {
          const req = indexedDB.open(DB, VERSION);
          req.onupgradeneeded = () => { for (const name of ['meta', 'blobs']) if (!req.result.objectStoreNames.contains(name)) req.result.createObjectStore(name); };
          req.onsuccess = () => { req.result.onversionchange = () => req.result.close(); resolve(req.result); };
          req.onerror = () => reject(req.error); req.onblocked = () => reject(new Error('Close other B tabs, then try again.'));
        });
      },
      read() {
        return new Promise((resolve, reject) => {
          const tx = db.transaction(['meta', 'blobs'], 'readonly'), meta = tx.objectStore('meta'), blobs = tx.objectStore('blobs');
          const state = meta.get('state'), keys = blobs.getAllKeys(), values = blobs.getAll();
          tx.oncomplete = () => resolve({ state: state.result, blobs: new Map(keys.result.map((k, i) => [k, values.result[i]])) });
          tx.onabort = tx.onerror = () => reject(tx.error || new Error('Could not read saved dreams.'));
        });
      },
      write(state, puts, removes, expected) {
        return new Promise((resolve, reject) => {
          const tx = db.transaction(['meta', 'blobs'], 'readwrite'), meta = tx.objectStore('meta'), blobs = tx.objectStore('blobs');
          let conflict = false, writeError;
          const req = meta.get('state');
          req.onsuccess = () => {
            try {
              /* Another tab saved since this page loaded: refuse rather than overwrite it. */
              if ((req.result?.revision ?? null) !== expected) { conflict = true; tx.abort(); return; }
              meta.put(state, 'state'); for (const [id, blob] of puts) blobs.put(blob, id); for (const id of removes) blobs.delete(id);
            } catch (e) { writeError = e; tx.abort(); }
          };
          tx.oncomplete = () => resolve();
          tx.onabort = tx.onerror = () => reject(conflict ? new Error('Dreams changed in another tab. Reload this page to see them.') : writeError || tx.error || new Error('Could not save.'));
        });
      },
      close() { db?.close(); db = null; }
    };
  }

  function memoryDriver() {
    let saved, files = new Map();
    return {
      async open() {},
      async read() { return { state: saved && structuredClone(saved), blobs: new Map(files) }; },
      async write(state, puts, removes, expected) {
        if ((saved?.revision ?? null) !== expected) throw new Error('Could not save.');
        saved = structuredClone(state); for (const [id, b] of puts) files.set(id, b); for (const id of removes) files.delete(id);
      },
      close() {}
    };
  }

  const temporary = P.get('empty') === '1';
  let driver = temporary ? memoryDriver() : previewDriver(), store = DreamStore.create({ driver });

  /* Seeds: the same fictional dreams as before, written once into an empty preview database,
     each with its rule-based gathered text as the confirmed version. */
  const seed = () => temporary ? [] : D.dreams.map(d => ({ id: d.id, title: d.title, date: d.date, raw: d.original, body: D.tidy(d.original).text, tags: d.tags }));

  /* The store's record, in the shape B's pages already use. Themes are read by name;
     people and places carry their kind. "gathered" is the kept text when it differs from the words. */
  const toB = (x, kinds) => ({
    id: x.id, date: x.date, title: x.title === UNTITLED ? '' : x.title,
    original: x.raw, body: x.body, gathered: x.confirmedText && x.confirmedText !== x.raw ? x.confirmedText : '',
    transcript: x.transcriptText || '', tags: x.tags, kinds: Object.fromEntries(x.tags.map(t => [t, kinds[t] || 'unknown'])),
    picture: x.image, pendingDraft: x.pendingDraft || null, types: x.dreamTypes || [],
    /* Every kept text, oldest first. Your first words (original) are kept apart and never change. */
    versions: x.versions.map(v => ({ n: v.number, text: v.text, at: v.createdAt })),
    pictures: x.images.map(a => ({ id: a.id, style: a.style, scene: a.description || '', from: a.sourceVersion, isDemo: a.isDemo, at: a.createdAt })),
    cards: (x.interpretations || []).filter(c => c.fields).map(c => ({ id: c.id, guide: c.god, date: c.date, fields: c.fields, from: c.sourceVersion, isDemo: c.isDemo })).reverse(),
    unfinished: !!x.pendingDraft && x.confirmedText === null && x.contentVersion === 1,
    isDemo: x.isDemo, savedAt: Date.parse(x.createdAt) || 0
  });
  function refresh() {
    const kinds = Object.fromEntries(store.snapshot().tags.map(t => [t.name, t.type]));
    D.dreams.splice(0, D.dreams.length, ...store.list().map(x => toB(x, kinds))); D.sortDreams();
  }
  /* What a draft sends to the store: chosen themes plus any people and places you added. */
  const fields = draft => ({
    raw: draft.text.trim(), title: draft.title || '', date: draft.date,
    tags: [...draft.chosen, ...(draft.extra || []).map(e => e.name)],
    tagTypes: Object.fromEntries((draft.extra || []).map(e => [e.name, e.type === 'thing' ? 'unknown' : e.type])),
    transcriptText: draft.transcript || '', dreamTypes: draft.types || []
  });

  /* Fictional Circle neighbours — names match the current app's sample users. Like 11.14's sample posts,
     they are written into the preview store the first time, so you can reply to them. Their replies are fictional too. */
  const NEIGHBOURS = [
    { id: 'n-hazel', name: 'Hazel', when: '2 h ago', text: 'A staircase that went down into a warm sea. Nobody in the house was surprised.', tags: ['Water', 'Rooms'],
      comments: [{ name: 'Andy', text: 'Mine had stairs into water too. It felt like coming home.' }] },
    { id: 'n-floyd', name: 'Floyd', when: '5 h ago', text: 'My old school, but every classroom was a train carriage going somewhere else.', tags: ['School', 'Travel'], comments: [] },
    { id: 'n-diana', name: 'Diana', when: 'This morning', text: 'Flying low over fields while my dog ran underneath, keeping up the whole way.', tags: ['Flight', 'Animals'],
      comments: [{ name: 'Floyd', text: '@Diana the dog keeping up is the best part.' }] }
  ];
  const seedPosts = () => NEIGHBOURS.map(({ when, ...p }) => ({ ...p, comments: p.comments.map(c => ({ ...c })) }));

  const urls = new Map();
  const api = {
    persistent: !temporary, problem: '', neighbours: NEIGHBOURS,
    ready: (async () => {
      const first = seed();
      try { await store.open({ dreams: first, posts: seedPosts() }); }
      catch (e) {
        /* Storage blocked or unreadable: keep going in memory, and say so. Nothing is replaced. */
        api.persistent = false; api.problem = e.message || 'Local storage is unavailable.';
        driver = memoryDriver(); store = DreamStore.create({ driver }); await store.open({ dreams: first, posts: seedPosts() });
      }
      refresh();
    })(),

    /* Before gathering, the words are written down as this dream's unfinished input, so a failed
       or interrupted tidy-up loses nothing. The first time, this also creates the dream. */
    async hold(draft) {
      const r = await store.saveForTidy({ id: draft.dreamId, ...fields(draft) });
      refresh(); return r.id;
    },

    /* Keep the dream. gathered: the confirmed text, or null to keep your words as written.
       Resolves with the kept dream; rejects with a readable message and changes nothing. */
    async keep(draft, gathered) {
      const f = fields(draft);
      const input = draft.dreamId ? { id: draft.dreamId, ...f, confirmedText: gathered ?? undefined } : { ...f, confirmedText: gathered ?? null };
      const id = await store.saveDream({ ...input, source: 'manual' });
      refresh(); return D.byId(id);
    },

    /* Only for a dream that was never finished (its words were held before gathering). */
    async removeUnfinished(id) {
      if (!D.byId(id)?.unfinished) throw new Error('Only an unfinished dream can be let go here.');
      await store.deleteDream(id); refresh();
    },

    /* Renaming writes the dream again with everything else as it was (the store adds a version). */
    async rename(id, title) {
      const x = store.get(id); if (!x) throw new Error('This dream no longer exists.');
      await store.saveDream({ id, raw: x.raw, confirmedText: x.body, title, date: x.date, tags: x.tags, transcriptText: x.transcriptText, source: 'manual' });
      refresh(); return D.byId(id);
    },

    /* Edit a kept dream: the text you change becomes a new version; your first words stay as they were. */
    async edit(id, e) {
      const x = store.get(id); if (!x) throw new Error('This dream no longer exists. Your changes have not been saved.');
      await store.saveDream({
        id, raw: x.raw, confirmedText: e.text.trim(), title: e.title, date: e.date,
        tags: [...e.chosen, ...e.extra.map(t => t.name)], tagTypes: Object.fromEntries(e.extra.map(t => [t.name, t.type === 'thing' ? 'unknown' : t.type])), dreamTypes: e.types || [],
        transcriptText: x.transcriptText, source: 'manual'
      });
      refresh(); return D.byId(id);
    },

    /* Delete a dream with everything kept under it: versions, pictures and reflection cards. */
    async remove(id) { await store.deleteDream(id); refresh(); },

    /* A reflection card, kept under the dream (the 11.14 card shape: guide, date and fields). */
    async addCard(id, guide, fields, date, isDemo = true) {
      await store.addCard(id, { god: guide, text: fields.reading || '', fields, date, isDemo });
      refresh(); return D.byId(id);
    },

    /* A picture you chose to keep: stored as an attachment of the dream, marked as a demo, with the
       style, the scene text and the version it was made from. The file stands alone (no page colours). */
    async addPicture(id, svg, style, scene) {
      let markup = svg.includes('xmlns=') ? svg : svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
      markup = markup.replace(/var\(--paper\)/g, '#fffaf3');
      await store.addImage(id, { blob: new Blob([markup], { type: 'image/svg+xml' }), style, description: (scene || '').slice(0, 400), isDemo: true });
      refresh(); return D.byId(id);
    },
    /* A picture made by the AI image service, kept as it came (JPEG). Not a demo: it was made from your scene. */
    async addPhoto(id, blob, style, scene) {
      await store.addImage(id, { blob, style, description: (scene || '').slice(0, 400), isDemo: false });
      refresh(); return D.byId(id);
    },
    /* Removes one kept picture of a dream. A copy posted to Circle is its own file and stays. */
    async removePicture(assetId) {
      await store.deleteImage(assetId);
      const u = urls.get(assetId); if (u) { URL.revokeObjectURL(u); urls.delete(assetId); }
      refresh();
    },

    /* Circle posts are separate public snapshots (11.14 addPost): changing or deleting the dream later
       does not change them. People and places are never added as threads here; the page decides. */
    posts() {
      return store.posts().map(p => ({
        id: p.id, name: p.name, text: p.text, tags: p.tags, at: p.createdAt, isDemo: p.isDemo, comments: p.comments,
        imageId: p.assetIds?.[0] || '', card: p.card?.fields ? { guide: p.card.god, date: p.card.date, fields: p.card.fields } : null
      }));
    },
    async addPost({ text, tags, pictureId, card }) {
      const imageBlob = pictureId ? store.blob(pictureId) : null;
      if (pictureId && !imageBlob) throw new Error('That picture could not be found. Nothing was posted.');
      const id = await store.addPost({ text, tags, imageBlob, imageIsDemo: true,
        card: card ? { text: card.fields.reading || '', god: card.guide, date: card.date, fields: card.fields } : null });
      return id;
    },
    /* Replies use 11.14's comment / deleteComment; only your own replies can be deleted. */
    comment: (postId, text) => store.comment(postId, text),
    deleteComment: (postId, index) => store.deleteComment(postId, index),
    async deletePost(id) { await store.deletePost(id); urls.forEach((u, k) => { if (!store.blob(k)) { URL.revokeObjectURL(u); urls.delete(k); } }); },

    /* The kept file itself, for showing it as it was saved. */
    pictureUrl(assetId) {
      if (!urls.has(assetId)) { const b = store.blob(assetId); if (!b) return ''; urls.set(assetId, URL.createObjectURL(b)); }
      return urls.get(assetId);
    },

    /* Backup and restore through the 11.14 format. Restoring replaces only this preview's database. */
    backup: () => store.backup(),
    /* A quick look inside a backup file before anything is replaced; the store checks it fully on restore. */
    peek(text) {
      let x; try { x = JSON.parse(text); } catch { throw new Error('This is not a valid JSON backup. Nothing was replaced.'); }
      if (x?.format !== 'dreamstragm-backup' || !x.state || !Array.isArray(x.state.dreams)) throw new Error('This file is not a Dreamstragm backup. Nothing was replaced.');
      return { dreams: x.state.dreams.length, posts: (x.state.posts || []).filter(p => p.name === 'You').length, files: (x.files || []).length };
    },
    async restore(text) {
      await store.restore(text);
      urls.forEach(u => URL.revokeObjectURL(u)); urls.clear(); refresh();
    },

    /* Start the preview over: delete only B's preview database, then reload. */
    async reset() {
      /* Your petal filing choices go too, but only once the dreams are really gone. */
      if (temporary || !api.persistent) { window.PetalLibrary?.forget(); location.reload(); return; }
      driver.close?.();
      await new Promise((resolve, reject) => { const r = indexedDB.deleteDatabase(DB); r.onsuccess = resolve; r.onerror = () => reject(r.error); r.onblocked = () => reject(new Error('Close other B tabs, then try again.')); });
      window.PetalLibrary?.forget();
      location.reload();
    }
  };
  window.BStore = api;
})();
