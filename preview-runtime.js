/* Local preview runtime: stands in for the Claude artifact runtime (db, assets, downloads, user)
   so the tool runs from your own computer. Everything is saved in this browser (IndexedDB).
   Loaded only by preview.html. index.html (the published tool) never loads it. */
(() => {
  const DBN = 'waymark-preview';
  const idb = new Promise((res, rej) => {
    const r = indexedDB.open(DBN, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('docs'); r.result.createObjectStore('blobs'); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  const put = (st, k, v) => idb.then(d => new Promise((res, rej) => { const t = d.transaction(st, 'readwrite'); v === undefined ? t.objectStore(st).delete(k) : t.objectStore(st).put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); }));
  const clearAll = () => idb.then(d => new Promise((res, rej) => { const t = d.transaction(['docs', 'blobs'], 'readwrite'); t.objectStore('docs').clear(); t.objectStore('blobs').clear(); t.oncomplete = res; t.onerror = () => rej(t.error); }));
  const all = st => idb.then(d => new Promise((res, rej) => { const out = new Map(); const c = d.transaction(st).objectStore(st).openCursor(); c.onsuccess = () => { const k = c.result; if (!k) return res(out); out.set(k.key, k.value); k.continue(); }; c.onerror = () => rej(c.error); }));

  const store = new Map(), urls = new Map(), subs = [];
  const ready = (async () => {
    for (const [k, v] of await all('docs')) store.set(k, v);
    for (const [k, b] of await all('blobs')) urls.set(k, URL.createObjectURL(b));
  })();
  window.__blobUrl = id => urls.get(id) || '';

  const colOf = p => p.split('/').slice(0, -1).join('/');
  const copy = v => JSON.parse(JSON.stringify(v));
  const snapOf = col => ({ metadata: { fromCache: false }, docs: [...store.entries()].filter(([k]) => colOf(k) === col).map(([k, v]) => ({ id: k.split('/').pop(), data: () => copy(v) })) });
  let fireT = 0; const touched = new Set();
  const fire = col => { touched.add(col); if (fireT) return; fireT = setTimeout(() => { fireT = 0; const c = new Set(touched); touched.clear(); subs.filter(s => c.has(s.col)).forEach(s => s.cb(snapOf(s.col))); }, 0); };

  const db = {
    collection: col => ({
      onSnapshot: cb => { const s = { col, cb }; subs.push(s); setTimeout(() => cb(snapOf(col)), 0); return () => { const i = subs.indexOf(s); if (i >= 0) subs.splice(i, 1); }; },
      get: async () => snapOf(col)
    }),
    doc: p => ({
      set: async d => { store.set(p, copy(d)); fire(colOf(p)); await put('docs', p, copy(d)); },
      delete: async () => { store.delete(p); fire(colOf(p)); await put('docs', p, undefined); },
      get: async () => ({ exists: store.has(p), id: p.split('/').pop(), data: () => store.has(p) ? copy(store.get(p)) : undefined })
    })
  };
  const uid = () => 'lp' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const assets = {
    upload: async (blob, opts) => {
      const type = (opts && opts.type) || blob.type || 'application/octet-stream';
      const b = blob.type === type ? blob : new Blob([blob], { type });
      const id = uid(); await put('blobs', id, b); urls.set(id, URL.createObjectURL(b)); return { id, contentType: type };
    }
  };
  const downloads = {
    save: async ({ filename, data }) => {
      const b = data instanceof Blob ? data : new Blob([data]);
      const url = URL.createObjectURL(b);
      const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
      /* the browser may ask where to save, or block downloads from this page: keep the file and offer a link to click */
      let bar = document.getElementById('dlready'); if (bar) { URL.revokeObjectURL(bar.dataset.url); bar.remove(); }
      bar = document.createElement('div'); bar.id = 'dlready'; bar.dataset.url = url;
      bar.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:9999;display:flex;align-items:center;gap:14px;padding:12px 14px 12px 18px;background:#231f20;color:#fff;border-radius:24px;font:14px/1.3 "Suisse Intl",Inter,system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.25)';
      const t = document.createElement('span'); t.textContent = filename + ' is ready. Not in your Downloads?';
      const l = document.createElement('a'); l.href = url; l.download = filename; l.textContent = 'Save it'; l.style.cssText = 'background:#e62626;color:#fff;padding:6px 14px;border-radius:16px;text-decoration:none;font-weight:500';
      const x = document.createElement('button'); x.textContent = '×'; x.setAttribute('aria-label', 'Close'); x.style.cssText = 'background:none;border:0;color:#fff;font-size:18px;cursor:pointer;padding:0 4px';
      x.onclick = () => { bar.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); };
      bar.append(t, l, x); document.body.appendChild(bar);
      setTimeout(() => { if (bar.isConnected) bar.remove(); URL.revokeObjectURL(url); }, 10 * 60 * 1000);
    }
  };
  const user = { id: async () => 'preview', profiles: async ids => Object.fromEntries((ids || []).map(i => [i, { name: i === 'preview' || i === 'vic' ? 'Local preview' : 'Client' }])) };
  window.claude = { use: async n => { await ready; return { db, assets, downloads, user }[n] || null; } };

  /* ---------- sample project: a two-level plan PDF drawn with jsPDF, plus old-format data the tool converts itself ---------- */
  async function loadSample() {
    if (!window.jspdf) { alert('The sample needs an internet connection (it uses jsPDF from cdnjs).'); return; }
    const pdf = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'pt', format: [1190, 842] });
    const floor = (title, rooms) => {
      pdf.setDrawColor(20); pdf.setLineWidth(3); pdf.rect(40, 40, 1110, 762);
      pdf.setLineWidth(1.5); rooms.lines.forEach(l => pdf.line(...l));
      pdf.setFontSize(18); pdf.setTextColor(20); rooms.labels.forEach(([t, x, y]) => pdf.text(t, x, y));
      pdf.setFontSize(11); pdf.text(title, 60, 790);
    };
    floor('GROUND FLOOR', { lines: [[420, 40, 420, 500], [40, 500, 900, 500], [900, 40, 900, 802], [600, 500, 600, 802]], labels: [['CHANGING', 160, 250], ['POOL HALL', 600, 250], ['FOYER', 200, 650], ['CAFE', 700, 650], ['PLANT', 980, 400]] });
    pdf.addPage([1190, 842], 'landscape');
    floor('LEVEL 1', { lines: [[600, 40, 600, 802], [40, 420, 600, 420]], labels: [['GYM', 250, 230], ['STUDIO', 250, 620], ['VIEWING DECK', 780, 420]] });
    const blob = pdf.output('blob');
    const a = await assets.upload(new Blob([blob], { type: 'application/pdf' }));
    const P = 'projects/sample', now = Date.now();
    const docs = {
      [P]: { name: 'Sample pool', model: 2, created: now, locCounter: 5, counters: {} },
      [P + '/plans/l1']: { name: 'Ground floor', order: 0, created: now, revs: [{ T: [1, 0, 0, 1, 0, 0], asset: a.id, page: 1, w: 1190, h: 842, label: 'Rev 1', at: now }] },
      [P + '/plans/l2']: { name: 'Level 1', order: 1, created: now, revs: [{ T: [1, 0, 0, 1, 0, 0], asset: a.id, page: 2, w: 1190, h: 842, label: 'Rev 1', at: now }] },
      [P + '/designs/d1']: { letter: 'M', name: 'Glass Manifestation', instCounter: 3, material: 'Frosted vinyl', finish: 'Matte', size: '1200mm x 150 mm', removed: false },
      [P + '/designs/d2']: { letter: 'B', name: 'Blade', marker: 'triangle', instCounter: 2, material: '3mm Aluminium', mount: 'Wall bracket', size: '600mm x 300 mm', removed: false },
      [P + '/instances/i1']: { design: 'd1', n: 1, level: 'l1', pos: { x: 420, y: 300 }, msgA: '', status: 'Draft', tbc: true, history: [{ t: now, v: 'Created' }] },
      [P + '/instances/i2']: { design: 'd1', n: 2, level: 'l1', pos: { x: 600, y: 500 }, msgA: 'Pool hall', status: 'Approved', history: [] },
      [P + '/instances/i3']: { design: 'd2', n: 1, level: 'l1', pos: { x: 300, y: 520 }, msgA: 'Changing\nToilets', height: '2100', status: 'Draft', history: [] },
      [P + '/instances/i4']: { design: 'd2', n: 2, level: 'l2', pos: { x: 600, y: 300 }, msgA: 'Gym\nStudio', height: '2100', status: 'Draft', history: [] },
      [P + '/instances/i5']: { level: 'l1', ln: 3, pos: { x: 900, y: 650 }, msgA: '', notes: 'Spa rules?', status: 'Draft', history: [] },
      [P + '/marks/z1']: { kind: 'zone', level: 'l1', rect: [40, 40, 380, 460], name: 'Changing' },
      [P + '/marks/z2']: { kind: 'zone', level: 'l1', rect: [420, 40, 480, 460], name: 'Pool hall' },
      [P + '/marks/n1']: { kind: 'note', level: 'l1', pt: [1000, 200], text: 'Check with architect' }
    };
    for (const [k, v] of Object.entries(docs)) { store.set(k, v); await put('docs', k, v); }
    location.hash = 'project-sample'; location.reload();
  }

  /* ---------- small preview pill, bottom left ---------- */
  function pill() {
    const css = document.createElement('style');
    css.textContent = `#lpv{position:fixed;right:12px;bottom:12px;z-index:9999;display:flex;gap:8px;font:600 10px/1 "Suisse Intl Mono",ui-monospace,monospace;letter-spacing:.06em;text-transform:uppercase}
#lpv>*{border:1px solid currentColor;background:var(--paper,#fff);color:var(--ink,#231F20);padding:7px 10px;border-radius:99px;font:inherit;letter-spacing:inherit;text-transform:inherit;cursor:default}
#lpv button{cursor:pointer}#lpv button:hover{background:var(--ink,#231F20);color:var(--paper,#fff)}#lpv [hidden]{display:none}
body:has(#insp.open) #lpv,body:has(#insp.on) #lpv{right:452px}`;
    document.head.appendChild(css);
    const w = document.createElement('div'); w.id = 'lpv';
    w.innerHTML = '<span>Local preview</span><button data-a="sample" hidden>Load sample</button><button data-a="clear" hidden>Clear all</button>';
    w.firstChild.title = 'Data is saved in this browser only'; w.firstChild.style.cursor = 'pointer';
    w.firstChild.onclick = () => w.querySelectorAll('button').forEach(b => b.hidden = !b.hidden);
    w.onclick = async e => {
      const a = e.target.dataset.a; if (!a) return;
      if (a === 'sample') { await ready; await loadSample(); }
      if (a === 'clear' && confirm('Clear every project and file from this local preview? This cannot be undone.')) { await clearAll(); location.hash = ''; location.reload(); }
    };
    document.body.appendChild(w);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pill); else pill();
})();
