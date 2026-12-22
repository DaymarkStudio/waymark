/* WAYMARK on Cloudflare: gives the app the same db, assets, downloads and user it gets
   inside Claude, backed by the shared API in _worker.js. Added to the page by _worker.js;
   preview.html and the Claude artifact never load it.
   Team: the site root, behind Cloudflare Access. Clients: /review/?p=<project>&k=<key>. */
(() => {
  if (window.claude && window.claude.use) return;
  const CLIENT = location.pathname.startsWith('/review');
  const qs = new URLSearchParams(location.search);
  const KEY = CLIENT ? qs.get('k') || '' : '';
  const PID = CLIENT ? qs.get('p') || '' : '';
  const API = CLIENT ? '/review/api/' : '/api/';
  const HDR = CLIENT ? { 'x-wm-key': KEY, 'x-wm-project': PID } : {};
  window.__wmHost = 'cloudflare';

  /* a client link always opens that project's review */
  if (CLIENT && PID) {
    const fix = () => { if (location.hash !== '#review-' + PID) location.replace(location.pathname + location.search + '#review-' + PID); };
    fix(); addEventListener('hashchange', fix);
  }

  let warned = false;
  function trouble(code) {
    if (warned) return; warned = true; setTimeout(() => { warned = false; }, 20000);
    const msg = code === 'signed_out' ? 'You’ve been signed out. Reload the page to sign in again.'
      : code === 'bad_key' ? 'This review link no longer works. Ask Daymark for a new one.'
      : 'Can’t reach WAYMARK. Check your connection; changes will save when it’s back.';
    if (typeof toast === 'function') toast(msg); else console.warn(msg);
  }
  async function call(path, opts = {}) {
    let r;
    try { r = await fetch(API + path, { credentials: 'same-origin', redirect: 'manual', ...opts, headers: { ...HDR, ...(opts.headers || {}) } }); }
    catch (e) { trouble('offline'); throw Object.assign(new Error('offline'), { code: 'offline' }); }
    if (r.type === 'opaqueredirect' || r.status === 401) { trouble('signed_out'); throw Object.assign(new Error('signed_out'), { code: 'signed_out' }); }
    let body = null; try { body = await r.json(); } catch (e) { }
    if (!r.ok) { const code = (body && body.error) || 'error_' + r.status; if (code === 'bad_key') trouble(code); throw Object.assign(new Error(code), { code: code === 'too_large' ? 'quota_exceeded' : code }); }
    return body;
  }
  const post = (path, o) => call(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(o) });

  /* ---------- db: a local copy of each collection the app watches, kept fresh by polling ---------- */
  const store = new Map();                 /* path -> data */
  const loaded = new Set();                /* collections fetched in full */
  const subs = [];                         /* { col, cb } */
  const pending = new Map();               /* path -> writes not yet saved */
  let cursor = 0;
  const colOf = p => p.split('/').slice(0, -1).join('/');
  const copy = v => v == null ? v : JSON.parse(JSON.stringify(v));
  const snapOf = col => ({ metadata: { fromCache: false }, docs: [...store.entries()].filter(([k]) => colOf(k) === col).map(([k, v]) => ({ id: k.split('/').pop(), data: () => copy(v) })) });
  const touched = new Set(); let fireT = 0;
  const fire = col => { touched.add(col); if (fireT) return; fireT = setTimeout(() => { fireT = 0; const c = new Set(touched); touched.clear(); subs.filter(s => c.has(s.col) && loaded.has(s.col)).forEach(s => { try { s.cb(snapOf(s.col)); } catch (e) { console.error(e); } }); }, 0); };

  function take(docs, fresh) {
    for (const c of fresh) { for (const k of [...store.keys()]) if (colOf(k) === c && !pending.get(k)) store.delete(k); }
    for (const d of docs) {
      if (pending.get(d.path)) continue;   /* our own newer change is on its way */
      const was = store.get(d.path);
      if (d.data == null) { if (store.has(d.path)) { store.delete(d.path); fire(colOf(d.path)); } continue; }
      if (JSON.stringify(was) === JSON.stringify(d.data)) continue;
      store.set(d.path, d.data); fire(colOf(d.path));
    }
    for (const c of fresh) { loaded.add(c); fire(c); }
  }
  /* one sync at a time; a call made while one runs waits for the next one, which includes it */
  let running = null, queued = null;
  async function runSync() {
    const cols = [...new Set(subs.map(s => s.col))];
    if (!cols.length) return;
    const fresh = cols.filter(c => !loaded.has(c)); const inc = cols.filter(c => loaded.has(c));
    try { const r = await post('sync', { since: cursor, cols: inc, fresh }); take(r.docs, fresh); cursor = Math.max(cursor, r.v); } catch (e) { }
  }
  function sync() {
    if (running) { if (!queued) queued = running.then(() => { queued = null; return sync(); }); return queued; }
    running = runSync().finally(() => { running = null; });
    return running;
  }
  let pollT = 0;
  function poll() {
    clearTimeout(pollT);
    /* every 3 seconds while someone is using the page, every 15 when it sits idle, every 60 in a background tab */
    const idle = Date.now() - lastUse > 120000;
    pollT = setTimeout(async () => { await sync(); poll(); }, document.hidden ? 60000 : idle ? 15000 : 3000);
  }
  let lastUse = Date.now();
  for (const ev of ['pointerdown', 'keydown', 'wheel', 'pointermove']) addEventListener(ev, () => { const was = Date.now() - lastUse > 120000; lastUse = Date.now(); if (was) { sync(); poll(); } }, { passive: true, capture: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { sync(); poll(); } });
  addEventListener('focus', () => sync());

  async function fetchCol(col) {
    const r = await post('sync', { since: 0, cols: [], fresh: [col] });
    if (subs.some(s => s.col === col)) take(r.docs, [col]);
    return r.docs;
  }
  async function write(path, data) {
    const col = colOf(path);
    if (data == null) store.delete(path); else store.set(path, copy(data));
    fire(col);
    pending.set(path, (pending.get(path) || 0) + 1);
    try { await post('doc', { path, data: data == null ? null : data }); }
    finally { const n = pending.get(path) - 1; if (n > 0) pending.set(path, n); else pending.delete(path); }
  }
  const db = {
    collection: col => ({
      onSnapshot: (cb, err) => {
        const s = { col, cb }; subs.push(s);
        /* never report an empty collection before it has really loaded: the app would treat it as empty */
        if (loaded.has(col)) setTimeout(() => cb(snapOf(col)), 0); else sync();
        poll();
        return () => { const i = subs.indexOf(s); if (i >= 0) subs.splice(i, 1); if (!subs.some(x => x.col === col)) loaded.delete(col); };
      },
      get: async () => {
        if (loaded.has(col)) { await sync(); return snapOf(col); }
        const docs = await fetchCol(col);
        return { metadata: { fromCache: false }, docs: docs.map(d => ({ id: d.path.split('/').pop(), data: () => copy(d.data) })) };
      }
    }),
    doc: path => ({
      set: d => write(path, d),
      delete: () => write(path, null),
      get: async () => {
        const col = colOf(path);
        if (!loaded.has(col)) await fetchCol(col).then(ds => ds.forEach(d => { if (!loaded.has(col)) store.set(d.path, d.data); }));
        return { exists: store.has(path), id: path.split('/').pop(), data: () => store.has(path) ? copy(store.get(path)) : undefined };
      }
    })
  };

  /* ---------- files: uploads go to R2; the app shows them from the API ---------- */
  window.__blobUrl = id => !id ? '' : API + 'blob/' + encodeURIComponent(id) + (CLIENT ? `?p=${encodeURIComponent(PID)}&k=${encodeURIComponent(KEY)}` : '');
  const assets = {
    upload: async (blob, opts) => {
      const type = (opts && opts.type) || blob.type || 'application/octet-stream';
      return call('upload', { method: 'POST', headers: { 'content-type': type }, body: blob });
    }
  };

  /* ---------- downloads: straight to the browser ---------- */
  const downloads = {
    save: async ({ filename, data }) => {
      const b = data instanceof Blob ? data : new Blob([data]);
      const url = URL.createObjectURL(b);
      const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
  };

  /* ---------- who's here ---------- */
  let me = null;
  const user = {
    id: async () => { if (!me) me = await call('me'); return me.id; },
    profiles: async ids => post('profiles', { ids })
  };

  /* client links: <site>/review/?p=<project>&k=<key> */
  window.__wmClientLink = (pid, p) => p && p.clientKey ? `${location.origin}/review/?p=${encodeURIComponent(pid)}&k=${p.clientKey}#review-${pid}` : '';
  window.__wmNewClientLink = pid => post('newkey', { pid });

  const ready = CLIENT ? Promise.resolve() : call('me').then(m => { me = m; }).catch(() => { });
  window.claude = { use: async n => { await ready; return { db, assets, downloads, user }[n] || null; } };
})();
