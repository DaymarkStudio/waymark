/* WAYMARK: project backup and import.
   A backup is one .json file holding the project doc, every collection under it, and every uploaded file
   (plans, pieces, photos, type images) as base64. Importing makes a NEW project (new id), uploads the files
   again and rewrites their ids, so it works across artifacts and Claude accounts. Delete the imported project
   to undo an import. */
const BK_KEYS = new Set(['asset', 'photo', 'art', 'ref', 'mockup', 'drawing', 'refs']);
function bkAssetIds(o, out = new Set()) {
  if (Array.isArray(o)) o.forEach(x => bkAssetIds(x, out));
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (BK_KEYS.has(k) && Array.isArray(v)) v.forEach(x => { if (typeof x === 'string' && x && !/^(https?:|data:|#)/.test(x)) out.add(x); }); else if (BK_KEYS.has(k) && typeof v === 'string' && v && !/^(https?:|data:|#)/.test(v)) out.add(v); else bkAssetIds(v, out); }
  return out;
}
function bkSwap(o, map) {
  if (Array.isArray(o)) return o.map(x => bkSwap(x, map));
  if (o && typeof o === 'object') { const r = {}; for (const [k, v] of Object.entries(o)) r[k] = BK_KEYS.has(k) && Array.isArray(v) ? v.map(x => typeof x === 'string' && map[x] ? map[x] : x) : BK_KEYS.has(k) && typeof v === 'string' && map[v] ? map[v] : bkSwap(v, map); return r; }
  return o;
}
const bkB64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = rej; r.readAsDataURL(blob); });
const bkBlob = (b64, type) => { const s = atob(b64); const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Blob([a], { type: type || 'application/octet-stream' }); };
const bkSafe = s => String(s || '').replace(/[^A-Za-z0-9]+/g, '');

async function backupProject(p) {
  if (!S.db) { toast('Backups need the saved version of the tool.'); return; }
  try {
    toast('Backing up ' + (p.name || 'project') + '…');
    const cols = {};
    for (const col of Object.keys(COLS)) { const snap = await S.db.collection(`projects/${p.id}/${col}`).get(); cols[col] = snap.docs.map(d => ({ id: d.id, ...d.data() })); }
    const ids = [...bkAssetIds(cols), ...bkAssetIds(p)]; const assets = {}; let miss = 0, i = 0;
    for (const id of ids) {
      i++; toast(`Backing up files ${i} of ${ids.length}…`);
      try { const r = await fetch(blobUrl(id)); if (!r.ok) throw 0; const b = await r.blob(); assets[id] = { type: b.type, data: await bkB64(b) }; } catch (e) { miss++; }
    }
    const { id: _id, ...pd } = p;
    const out = { waymark: 'backup', v: 1, made: now(), project: pd, cols, assets };
    const d = new Date(); const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    await saveFile(`${[bkSafe(p.jobCode), bkSafe(p.name), 'Backup', day].filter(Boolean).join('_')}.json`, new Blob([JSON.stringify(out)], { type: 'application/json' }));
    if (miss) toast(`Backup saved, but ${miss} file${miss === 1 ? '' : 's'} could not be read.`);
  } catch (e) { console.error(e); toast('Couldn’t make the backup. Try again in a moment.' + (e && (e.code || e.message) ? ' (' + (e.code || e.message) + ')' : '')); }
}

async function importBackup(file) {
  if (!S.db) { toast('Importing needs the saved version of the tool.'); return; }
  if (!file) file = await pickFile('.json,application/json'); if (!file) return;
  let B; try { B = JSON.parse(await file.text()); } catch (e) { toast('That file is not a project backup.'); return; }
  if (!B || B.waymark !== 'backup' || !B.project || !B.cols) { toast('That file is not a project backup.'); return; }
  try {
    const map = {}; const ids = Object.keys(B.assets || {}); let i = 0, miss = 0;
    for (const id of ids) {
      i++; toast(`Importing files ${i} of ${ids.length}…`);
      try { const a = B.assets[id]; const r = await S.assets.upload(bkBlob(a.data, a.type), a.type ? undefined : { type: 'application/octet-stream' }); map[id] = r.id; } catch (e) { miss++; }
    }
    toast('Importing signs, plans and types…');
    const pid = uid('p'); const taken = [...S.projects.values()].some(x => x.name === B.project.name);
    const p = { ...bkSwap(B.project, map), id: pid, name: (B.project.name || 'Imported project') + (taken ? ' (imported)' : ''), updated: now(), imported: now() };
    for (const col of Object.keys(COLS)) for (const d of (B.cols[col] || [])) { const doc = bkSwap(d, map); await queueWrite(`projects/${pid}/${col}/${d.id}`, () => S.db.doc(`projects/${pid}/${col}/${d.id}`).set(clean(doc))); }
    await putProject(p); renderHome();
    toast(miss ? `Imported ${p.name}, but ${miss} file${miss === 1 ? '' : 's'} could not be uploaded.` : `Imported ${p.name}.`);
  } catch (e) { console.error(e); toast('Couldn’t import that backup. Check it’s a WAYMARK backup file and try again.' + (e && (e.code || e.message) ? ' (' + (e.code || e.message) + ')' : '')); }
}
