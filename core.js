const tpc = c => `background:${c};color:${c && typeof lightCol === 'function' && lightCol(c) ? '#231f20' : '#fff'}`;
/* WAYMARK core: helpers, storage, data model, shared UI bits */
const CHEV = '<svg class="chev" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const now = () => Date.now();
const blobUrl = id => (window.__blobUrl ? window.__blobUrl(id) : '/_blob/' + id); /* __blobUrl is set only by the local preview */
const fmtDate = t => t ? new Date(t).toLocaleDateString('en-NZ', { day: 'numeric', month: 'short' }) : '';
const fmtDateY = t => t ? new Date(t).toLocaleDateString('en-NZ', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const EASE = t => 1 - Math.pow(1 - t, 3.2);
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ARTIFACT_URL = 'https://claude.ai/artifact/EbFDzfBEud1pWfwsZ7P9r6';

const STAT = ['Draft', 'Approved', 'Artworked', 'Issued', 'Complete'];
const safeUrl = u => { u = String(u || '').trim(); if (!u) return ''; if (!/^https?:\/\//i.test(u)) u = 'https://' + u; return u; };
/* sign type names are used as written, never made plural (Vic, Dec 14: Hanging, not Hangings) */
const pluralName = n => String(n || '').trim();
const stLbl = st => st === 'Approved' ? 'Approved by client' : (st || '');
const sdCls = st => ({ Approved: 'appr', Artworked: 'art', Complete: 'done' })[st] || '';
const sdot = st => `<i class="sdot ${esc(st || "Draft")}"></i>`;
const SHAPES = ['circle', 'square', 'triangle', 'diamond'];
const COLOUR_SYS = ['PMS', 'Dulux', 'Resene', 'Other'];
const sysN = v => !v || v === 'Pantone' ? 'PMS' : v;
const COL_PH = { PMS: 'eg. 485 C', Dulux: 'eg. Black Satin', Resene: 'eg. Alabaster', Other: 'eg. 3M 7725-12 Black', CMYK: 'eg. 0 0 0 100' };
/* the standard subtype is named after its type, eg. Standard Glass Manifestation (Vic) */
const stdName = t => (t && t.name) || 'Sign'; /* no subtype: just the type name, eg. Exterior (Vic, Dec 22) */
const STAGES = [['plan', 'Plan'], ['types', 'Sign types'], ['schedule', 'Index'], ['review', 'Review'], ['production', 'Production']];
const SCH = { sub: 'all' }; /* Index shows: all signs, to resolve, or sign types */

/* ---------- store ---------- */
const S = {
  db: null, assets: null, user: null, downloads: null, me: null, canWrite: true,
  projects: new Map(), projLoaded: false, pid: null,
  signs: new Map(), types: new Map(), plans: new Map(), marks: new Map(), rounds: new Map(), comments: new Map(), answers: new Map(),
  old: { designs: new Map(), instances: new Map() },
  loaded: new Set(), stage: 'plan', plan: null, client: false
};
const COLS = { signs: 'signs', stypes: 'types', plans: 'plans', marks: 'marks', rounds: 'rounds', comments: 'comments', answers: 'answers' }; /* answers: one record per client reviewer per round (Vic, Dec 22) */
const MAPCOL = Object.fromEntries(Object.entries(COLS).map(([c, m]) => [m, c]));
const listeners = [];
const onChange = f => listeners.push(f);
let changeQ = new Set(), changeT = 0;
function changed(what) { changeQ.add(what); if (changeT) return; changeT = requestAnimationFrame(() => { const q = changeQ; changeQ = new Set(); changeT = 0; listeners.forEach(f => f(q)); }); }

function subProjects() {
  if (!S.db) return;
  S.db.collection('projects').onSnapshot(snap => {
    S.projects.clear(); snap.docs.forEach(d => S.projects.set(d.id, { id: d.id, ...d.data() }));
    if (!snap.metadata.fromCache) S.projLoaded = true; changed('projects'); setTimeout(maybeMigrate, 0);
  }, e => { S.projLoaded = true; toast('Storage error: ' + (e && e.code || 'unavailable')); changed('projects'); });
}
let projUnsubs = [];
function openProject(pid) {
  if (S.pid === pid) return;
  projUnsubs.forEach(u => { try { u(); } catch (e) { } }); projUnsubs = [];
  Object.values(COLS).forEach(m => S[m].clear()); S.old.designs.clear(); S.old.instances.clear();
  S.loaded = new Set(); S.pid = pid; S.plan = null; migrating = false;
  if (!pid || !S.db) { changed('all'); return; }
  const sub = (col, map, key) => projUnsubs.push(S.db.collection(`projects/${pid}/${col}`).onSnapshot(snap => {
    map.clear(); snap.docs.forEach(d => map.set(d.id, { id: d.id, ...d.data() }));
    /* our own changes still on their way win over an older snapshot, so answers don't flick back (Vic, Dec 22) */
    const pre = `projects/${pid}/${col}/`; for (const [path, e] of LOCAL) if (path.startsWith(pre)) { const id = path.slice(pre.length); if (e.v) map.set(id, e.v); else map.delete(id); }
    if (!snap.metadata.fromCache) S.loaded.add(col); changed(key); maybeMigrate();
  }, e => { S.loaded.add(col); changed(key); }));
  for (const [col, m] of Object.entries(COLS)) sub(col, S[m], m);
  sub('designs', S.old.designs, 'old'); sub('instances', S.old.instances, 'old');
  changed('all');
}
const chains = new Map();
function queueWrite(path, fn) {
  const p = (chains.get(path) || Promise.resolve()).then(fn).catch(e => { console.error(e); toast(e && e.code === 'quota_exceeded' ? 'Storage is full for this tool.' : 'Could not save: ' + (e && (e.code || e.message) || 'error')); });
  chains.set(path, p); return p;
}
function clean(o) { const r = {}; for (const k in o) if (k !== 'id' && o[k] !== undefined) r[k] = o[k]; return JSON.parse(JSON.stringify(r)); }
/* undo / redo: every data write is recorded; writes made in the same moment group into one step */
const UNDO = { st: [], re: [], cur: null, busy: false };
function recW(m, id) {
  if (UNDO.busy || S.client || !S.pid) return;
  if (!UNDO.cur) { UNDO.cur = { pid: S.pid, w: new Map() }; UNDO.st.push(UNDO.cur); if (UNDO.st.length > 200) UNDO.st.shift(); UNDO.re = []; setTimeout(() => { UNDO.cur = null; }, 0); }
  const k = m + '|' + id; if (!UNDO.cur.w.has(k)) { const prev = S[m].get(id); UNDO.cur.w.set(k, prev ? JSON.parse(JSON.stringify(prev)) : null); }
}
function applyStep(step, into) {
  UNDO.busy = true; const back = { pid: step.pid, w: new Map() };
  try { for (const [k, prev] of step.w) { const [m, id] = k.split('|'); const now_ = S[m].get(id); back.w.set(k, now_ ? JSON.parse(JSON.stringify(now_)) : null); if (prev) put(m, prev); else delDoc(m, id); } } finally { UNDO.busy = false; }
  into.push(back);
}
function undo() { const st = UNDO.st; while (st.length && st[st.length - 1].pid !== S.pid) st.pop(); const step = st.pop(); if (!step) { toast('Nothing to undo.'); return; } UNDO.cur = null; applyStep(step, UNDO.re); toast('Undone.'); }
function redo() { const step = UNDO.re.pop(); if (!step || step.pid !== S.pid) { toast('Nothing to redo.'); return; } UNDO.busy = false; const keep = UNDO.re; UNDO.re = []; applyStep(step, UNDO.st); UNDO.re = keep; toast('Redone.'); }
/* writes not yet saved, by path: a snapshot that arrives meanwhile keeps these */
const LOCAL = new Map();
function localW(path, v, p) { const e = LOCAL.get(path) || { n: 0 }; e.v = v; e.n++; LOCAL.set(path, e); p.finally(() => { const x = LOCAL.get(path); if (x && --x.n <= 0) LOCAL.delete(path); }); return p; }
function put(m, obj) {
  recW(m, obj.id); S[m].set(obj.id, obj); changed(m); touchProject();
  if (!S.db || !S.pid) return Promise.resolve();
  const path = `projects/${S.pid}/${MAPCOL[m]}/${obj.id}`;
  return localW(path, obj, queueWrite(path, () => S.db.doc(path).set(clean(obj))));
}
function patch(m, id, f) { const cur = S[m].get(id); if (cur) return put(m, { ...cur, ...f }); }
function delDoc(m, id) {
  recW(m, id); S[m].delete(id); changed(m); touchProject();
  if (!S.db || !S.pid) return; const path = `projects/${S.pid}/${MAPCOL[m]}/${id}`;
  return localW(path, null, queueWrite(path, () => S.db.doc(path).delete()));
}
function putProject(p) { S.projects.set(p.id, p); changed('projects'); if (!S.db) return; const path = 'projects/' + p.id; return queueWrite(path, () => S.db.doc(path).set(clean(p))); }
const proj = () => S.projects.get(S.pid) || {};
function patchProject(f) { const p = proj(); if (p.id) putProject({ ...p, ...f }); }
let touchT = 0;
function touchProject() { if (!S.pid || S.client) return; clearTimeout(touchT); touchT = setTimeout(flushTouch, 1500); }
function flushTouch() {
  clearTimeout(touchT); const p = proj(); if (!p.id || p.model !== 3) return;
  const l = liveSigns(); const st = { signs: l.filter(s => s.t).length, unassigned: l.filter(s => !s.t).length, resolve: l.filter(toResolve).length, plans: S.plans.size, types: S.types.size };
  if (JSON.stringify(st) !== JSON.stringify(p.stats || {})) putProject({ ...p, stats: st, updated: now() });
}

/* ---------- data model ----------
   type:  { letter, name, shape, n (last number used), desc, w,h,d (mm), faces, mount, illum,
            parts:[{id,name,material,method,sys,col,finish}], alts:[{id,name,parts:{partId:{material,method,sys,col,finish}}}], ref, mockup, order }
   sign:  { plan, x, y, t (type letter or ''), n, sp (spot number), copy, copyB, note, f (flagged), icon, dir ('n e'),
            h (mm AFFL), qty, st, alt, ov {line: value}, photo, artwork, hist:[{t,v}], created, del }          */
const typesSorted = () => [...S.types.values()].sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || a.letter.localeCompare(b.letter));
const typeOf = L => L ? [...S.types.values()].find(t => t.letter === L) : null;
const liveSigns = () => [...S.signs.values()].filter(s => !s.del);
const signsOf = L => liveSigns().filter(s => s.t === L).sort((a, b) => a.n - b.n);
/* subtype tag: capitals from the subtype name's initials (Full privacy = FP), editable, unique within the type */
const autoTag = name => { const w = String(name || '').replace(/[^A-Za-z0-9 ]/g, ' ').trim().split(/\s+/).filter(Boolean); return (w.length > 1 ? w.map(x => x[0]).join('') : (w[0] || 'S').slice(0, 2)).slice(0, 3).toUpperCase(); };
const altCode = (t, a) => { if (!t || !a) return ''; if (a.code && !/^[a-z]$/.test(a.code)) return a.code.toUpperCase(); const alts = t.alts || []; const i = alts.findIndex(x => x.id === a.id); let tag = autoTag(a.name); const used = new Set(alts.slice(0, Math.max(0, i)).map(x => altCode(t, x))); if (used.has(tag)) { let k = 2; while (used.has(tag.slice(0, 2) + k)) k++; tag = tag.slice(0, 2) + k; } return tag; };
const altKey = s => { const t = typeOf(s.t); return t && s.alt && (t.alts || []).some(a => a.id === s.alt) ? s.alt : ''; };
/* sign code: type letter, number within its subtype, then the subtype tag after a middle dot, eg. M1, M1·FP */
/* linked signs share one number with a point suffix, eg. B1.1, B1.2 (Vic, Dec 13). The first placed carries the number */
const linkGroup = s => { if (!s || !s.link) return null; const g = [...S.signs.values()].filter(o => o.link === s.link && !o.del && o.t === s.t && (o.alt || '') === (s.alt || '')).sort((a, b) => (a.created || 0) - (b.created || 0) || (a.id < b.id ? -1 : 1)); return g.length > 1 ? g : null; };
const numOf = s => { const g = linkGroup(s); return g ? { n: g[0].n, k: g.indexOf(s.id ? g.find(o => o.id === s.id) : s) + 1 } : { n: s.n, k: 0 }; };
const code = s => { if (!s.t) return String(s.sp ?? ''); const t = typeOf(s.t); const a = t && s.alt ? (t.alts || []).find(x => x.id === s.alt) : null; const { n, k } = numOf(s); return s.t + n + (k ? '.' + k : '') + (a ? '·' + altCode(t, a) : ''); };
const typeCol = t => (t && t.color) || '';
/* subtypes take lighter tints of their type's colour (Standard keeps the full colour) */
const TINTS = [.42, .64, .26, .54, .74, .34];
function mixHex(c, w, k) { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''), n = /^#?([0-9a-f]{6})$/i.exec(w); if (!m || !n) return c; const a = parseInt(m[1], 16), b = parseInt(n[1], 16); const ch = s => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k); return '#' + [16, 8, 0].map(s => ch(s).toString(16).padStart(2, '0')).join(''); }
const altCol = (t, a, fb) => typeCol(t) || fb || ''; /* subtypes share the type colour; the code tells them apart */
const signCol = s => altCol(typeOf(s.t), altOf(s));
/* a type's signs split by subtype, Standard first. Only for types that have subtypes */
const subGroups = (t, g) => { const ids = new Set((t.alts || []).map(a => a.id)); const k = s => ids.has(s.alt) ? s.alt : ''; return [null, ...(t.alts || [])].map(a => ({ a, g: g.filter(s => k(s) === (a ? a.id : '')) })).filter(o => o.g.length); };
const hasSubs = t => !!(t && (t.alts || []).length);
function subList(t, g, row, q = x => 1) { if (!hasSubs(t)) return g.map(row).join(''); return subGroups(t, g).map(({ a, g: l }) => !a ? l.map(row).join('') : `<div class="sbh"><span class="tp sbp" style="${tpc(typeCol(t) || '#0B0B0B')}">${esc(t.letter + (a ? '·' + altCode(t, a) : ''))}</span><span>${esc(a ? a.name : 'Standard')}</span><sup>${l.reduce((n, x) => n + q(x), 0)}</sup></div>` + l.map(row).join('')).join(''); }
const pillSty = t => { const c = typeCol(t); return c ? ` style="background:${c};color:${(typeof lightCol === 'function' && lightCol(c)) ? '#231f20' : '#fff'}"` : ''; };
const altIdx = s => { const t = typeOf(s.t); const k = altKey(s); return k ? 1 + (t.alts || []).findIndex(a => a.id === k) : 0; };
const byCode = (a, b) => (a.t || '~').localeCompare(b.t || '~') || (a.t ? altIdx(a) - altIdx(b) || numOf(a).n - numOf(b).n || numOf(a).k - numOf(b).k : (a.sp || 0) - (b.sp || 0));
const plansSorted = () => [...S.plans.values()].sort((a, b) => (a.order || 0) - (b.order || 0) || (a.created || 0) - (b.created || 0));
const curPlan = () => S.plans.get(S.plan) || plansSorted()[0] || null;
const zonesOn = pid => [...S.marks.values()].filter(m => m.kind === 'zone' && m.level === pid).sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { numeric: true }));
const inRect = (x, y, r) => x >= r[0] && y >= r[1] && x <= r[0] + r[2] && y <= r[1] + r[3];
function inPoly(x, y, pts) { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
const zoneBox = z => { if (z.rect) return z.rect; const xs = z.pts.map(p => p[0]), ys = z.pts.map(p => p[1]); const x = Math.min(...xs), y = Math.min(...ys); return [x, y, Math.max(...xs) - x, Math.max(...ys) - y]; };
const inZone = (x, y, z) => z ? (z.pts ? inPoly(x, y, z.pts) : z.rect ? inRect(x, y, z.rect) : false) : false;
const zoneOf = s => zonesOn(s.plan).find(z => inZone(s.x, s.y, z));
const planName = id => String((S.plans.get(id) || {}).name || '').replace(/[\uFFFD\u0000-\u001F]+/g, '').trim();
const altOf = s => { const t = typeOf(s.t); return t && s.alt ? (t.alts || []).find(a => a.id === s.alt) : null; };
/* planning issues (plan, Index, System). prod=true adds what only matters for production */
function issues(s, prod) {
  const o = []; if (s.f) o.push(s.note ? 'Flagged: ' + s.note : 'Flagged'); if (!String(s.what || '').trim()) o.push('Not described yet');
  if (s.t && !s.nc && !String(s.copy || '').trim() && !String(s.gfx || '').trim()) o.push('Needs copy');
  if (prod) o.push(...prodIssues(s));
  return o;
}
function prodIssues(s) {
  const o = []; if (noSpec(s)) return o; if (s.t && !s.h && !hBySW(s)) o.push('Needs height'); if (s.t) for (const x of typeGaps(typeOf(s.t), altOf(s))) o.push('Type needs ' + x.toLowerCase());
  return o;
}
/* bad = needs attention, shown in red. toResolve also counts unnamed signs, without turning them red */
const bad = s => issues(s).some(x => x !== 'Not described yet');
const toResolve = s => issues(s).length > 0;
/* a sign's note goes to clients (exports, review) unless set to team only (Vic, Dec 22) */
const clientNote = s => s && s.note && s.noteC !== 0 ? s.note : '';
const sTitle = s => s.what || s.copy || noCopyTxt(s);
const noCopyTxt = s => s.nc ? 'No copy required' : (s.t ? 'No copy yet' : 'Not described yet');
/* shared primitives: one flag marker, one count, one "show on plan" link, used on every screen */
const FLAG_ICO = '<svg class="fli" viewBox="0 0 16 16" width="11" height="11" aria-hidden="true"><path d="M3.5 14.5V2" stroke="currentColor" stroke-width="1.6"/><path d="M3.5 2.5h8.5l-2 3 2 3H3.5z" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>';
const flagMark = txt => txt ? `<em class="iss">${FLAG_ICO}${esc(txt)}</em>` : '';
const cnt = n => `<sup class="cnt">${n}</sup>`;
const toPlan = id => `<button class="toplan" data-toplan="${id}" title="Show on plan" aria-label="Show on plan"><svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M3 9L9 3M4.5 3H9v4.5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></button>`;
// any [data-toplan] button anywhere glides to that sign on the plan
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-toplan]'); if (!b) return; e.preventDefault(); e.stopPropagation(); if (typeof showSignOnPlan === 'function') showSignOnPlan(b.dataset.toplan); }, true);
/* the full spec sheet: sections of standard lines a sign type can carry (stored on t.sx; subtypes override with ov['x:key']) */
/* Dec 13: set out the way a sign writer reads a sign type, in fabrication order. 5th item 1 = a key line, always shown.
   Keys are kept from earlier versions so saved specs carry over; only labels, order and sections changed. */
const SPECLIB = [
  ['ovw', 'Overview', [['func', 'Function', '', 'eg. Directional', 1], ['env', 'Environment', '', 'eg. Internal, wet area', 1], ['dref', 'Drawing reference', '', 'eg. WF-201', 0], ['rev', 'Revision', '', 'eg. B', 0]]],
  ['dim', 'Size', [['radius', 'Corner radius', 'mm', 'eg. 10'], ['tol', 'Tolerances', '', 'eg. ±1 mm'], ['weight', 'Weight', 'kg', 'eg. 4.5']]],
  ['con', 'Construction', [['substrate', 'Substrate', '', 'eg. 3 mm ACM'], ['edges', 'Edges and returns', '', 'eg. 20 mm folded returns, painted to match'], ['frame', 'Frame or tray', '', 'eg. 2 mm folded aluminium tray, welded corners']]],
  ['gfx', 'Graphics', [['gmethod', 'Graphic application', '', 'eg. Digital print, or cut vinyl', 1], ['gcol', 'Graphic colours', '', 'eg. PMS 485 C text on Resene Alabaster', 0], ['lam', 'Laminate or coating', '', 'eg. Anti-graffiti matte laminate', 1], ['layout', 'Layout', '', 'eg. Left aligned to the grid', 0]]],
  ['typo', 'Typography and pictograms', [['font', 'Typeface and weight', '', 'eg. Suisse Intl Medium', 1], ['cap', 'Cap height', 'mm', 'eg. 50', 1], ['case', 'Case', '', 'eg. Sentence case', 1], ['align', 'Alignment', '', 'eg. Left', 0], ['track', 'Letter spacing', '', 'eg. 0, or +10', 0], ['leading', 'Line spacing', '', 'eg. 1.2 × cap height', 0], ['margin', 'Margins', 'mm', 'eg. 40', 0], ['pset', 'Pictogram and arrow set', '', 'eg. Project set, 2 mm stroke', 1], ['picto', 'Pictogram and arrow size', 'mm', 'eg. 80', 0]]],
  ['lit', 'Illumination', [['source', 'Light source', '', 'eg. LED modules', 1], ['ctemp', 'Colour temperature', '', 'eg. 4000 K', 0], ['power', 'Power and driver', '', 'eg. 24 V driver', 0], ['drvloc', 'Driver location', '', 'eg. Remote, in the ceiling void', 0], ['ip', 'IP rating', '', 'eg. IP65', 1], ['ctrl', 'Controls', '', 'eg. On a timer with the building lights', 0]]],
  ['mnt', 'Mounting', [['affl', 'Mounting height', 'mm', 'eg. 1600'], ['fixings', 'Fixings', '', 'eg. 4 × M8 into concrete', 1], ['wall', 'Wall construction to suit', '', 'eg. 13 mm GIB on timber studs', 0], ['bracket', 'Stand-offs, brackets or posts', '', 'eg. 25 mm stainless stand-offs', 0], ['conceal', 'Concealed or security fixings', '', 'eg. Concealed, tamper-proof', 0], ['footing', 'Footings', '', 'eg. 400 × 400 × 900 deep concrete', 0], ['eng', 'Engineering', '', 'eg. Wind load design by the fabricator’s engineer', 0]]],
  ['acc', 'Accessibility', [['lrv', 'Contrast (LRV difference)', '', 'eg. 30 points minimum', 1], ['tactile', 'Tactile lettering', '', 'eg. Not required', 1], ['braille', 'Braille', '', 'eg. Not required', 1], ['view', 'Viewing distance', '', 'eg. Readable from 6 m', 0]]],
  ['cmp', 'Compliance', [['stds', 'Standards', '', 'eg. NZBC F8, NZS 4121', 1], ['rating', 'Wet-area or fire rating', '', 'eg. Wet area', 0], ['ps', 'Producer statements', '', 'eg. PS1 and PS3 for freestanding signs', 0]]],
  ['nts', 'Notes and approvals', [['shop', 'Shop drawings', '', 'eg. Required, for approval before production', 1], ['proof', 'Sample or proof', '', 'eg. Full-size proof of one sign, checked on site', 1], ['fab', 'Fabricator notes', '', 'Anything the fabricator needs to know', 1], ['install', 'Installer notes', '', 'Anything the installer needs to know', 1], ['warranty', 'Warranty', '', 'eg. 5 years', 0], ['life', 'Expected life', '', 'eg. 10 years external', 0]]]];
/* suggestions for the free-text lines, in trade terms */
const SUGGEST = {
  func: ['Identification', 'Directional', 'Information', 'Regulatory', 'Statutory', 'Interpretive', 'Environmental graphic'],
  env: ['Internal', 'Internal, wet area', 'External', 'External, exposed'],
  mount: ['Wall mounted, flush', 'Wall mounted, on stand-offs', 'Projecting (flag mounted)', 'Suspended from ceiling', 'Freestanding, on posts', 'Freestanding, in-ground footing', 'Applied to glass, first surface', 'Applied to glass, second surface', 'Applied direct to wall'],
  illum: ['Not illuminated', 'Internally illuminated', 'Halo illuminated', 'Externally illuminated'],
  gmethod: ['Digital print', 'Cut vinyl', 'Screen print', 'Routed and backed', 'Fabricated letters', 'Frosted or etched vinyl', 'Engraved'],
  lam: ['Matte laminate', 'Gloss laminate', 'Anti-graffiti laminate', 'UV clear coat', 'None'],
  case: ['Sentence case', 'Upper case', 'Title case'],
  align: ['Left', 'Centred', 'Right'],
  tactile: ['Not required', '1 mm raised, 15 mm cap height'], braille: ['Not required', 'Grade 1, below the text'],
  shop: ['Required, for approval before production', 'Not required'], proof: ['Full-size proof of one sign, checked on site', 'Colour and material samples', 'Not required']
};
const litOn = (t, a) => { const v = (a && (a.ov || {}).illum) || (t && t.illum) || ''; return !!v && !/^(none|not illuminated|no)$/i.test(v.trim()); };
/* sections added only when a sign needs them (Vic, Dec 13). They count as on once added or filled */
const OPT_SECS = ['con', 'gfx', 'typo', 'lit', 'acc', 'cmp', 'nts'];
const secOn = (t, k) => !OPT_SECS.includes(k) || (t.secs || []).includes(k) || (k === 'lit' && litOn(t)) || (k === 'mnt' && !!t.mount) || ((SPECLIB.find(x => x[0] === k) || [, , []])[2]).some(([x]) => { const v = (t.sx || {})[x]; return v != null && v !== ''; });
const sidedStr = f => (f || 'Single') + ' sided';
const SXDEF = Object.fromEntries(SPECLIB.flatMap(([sec, sl, ls]) => ls.map(([k, l, u, ph]) => [k, { k, l, u, ph, sec, sl }])));
/* AFFL reference point: the height is measured from the finished floor to this point on the sign */
const AFFREF = { top: 'Top of sign', centre: 'Centre of sign', bottom: 'Bottom of sign' };
/* a sign can measure its height to its own point; otherwise it follows its sign type (top by default) */
const signRef = s => (s && s.href) || (s && s.t && typeof typeOf === 'function' && typeOf(s.t) ? sxVal(typeOf(s.t), typeof altOf === 'function' ? altOf(s) : null, 'affref') : '') || 'top';
const REFW = { top: '', centre: ' to centre', bottom: ' to bottom' };
/* height left to the sign writer (Vic, Dec 21): on the type or on one sign */
const hBySW = s => !!(s && (s.hsw || (s.t && (typeOf(s.t) || {}).hsw)));
const hTxt = (s, unit = ' mm') => s && hBySW(s) && !s.h ? 'TBD by installer or sign writer' : s && s.h ? s.h + unit + REFW[signRef(s)] : '';
const affTop = (A, H, ref) => !A ? 0 : ref === 'centre' ? A + (+H || 0) / 2 : ref === 'bottom' ? A + (+H || 0) : A;
const SECNOTE = sec => 'note_' + sec;
const sxNum = (v, u) => u && /^[\d.,\s×x–-]+$/.test(String(v)) ? v + ' ' + u : v;
function sxVal(t, alt, k) { const o = alt && alt.ov && alt.ov['x:' + k]; return o != null && o !== '' ? o : ((t && t.sx) || {})[k]; }
const typAffl = (t, alt) => { const v = parseInt(sxVal(t, alt, 'affl'), 10); return v > 0 ? v : 0; };
const colourStr = p => p.col ? (sysN(p.sys) !== 'Other' ? sysN(p.sys) + ' ' : '') + p.col : '';
const partStr = p => [p.thick && p.material ? p.thick + ' mm ' + p.material : p.material || (p.thick ? p.thick + ' mm' : ''), p.method, colourStr(p), p.finish, p.note ? 'Note: ' + p.note : ''].filter(Boolean).join(' · ');
const sizeStr = t => [t.w, t.h, t.d].some(Boolean) ? [t.w, t.h, t.d].filter(Boolean).join(' × ') + ' mm' : '';
function partsFor(t, alt) { return (t.parts || []).map(p => { const o = alt && alt.parts && alt.parts[p.id]; return o ? { ...p, ...Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v != null)), swapped: true } : p; }); }
/* the spec lines a sign inherits from its type (and subtype); keys are what overrides hang off */
/* the spec in sections, in the order a sign writer reads it: [[section, [[label, value], …]], …]. Blank lines are left out */
function specGroups(t, alt, tbc) {
  if (!t) return [];
  const ov = (alt && alt.ov) || {}; const b = { ...t }; for (const k of ['w', 'h', 'd', 'faces', 'mount', 'illum']) if (ov[k] != null && ov[k] !== '') b[k] = ov[k];
  const G = []; let cur; const sec = l => { cur = [l, []]; G.push(cur); }; let on = true; const add = (l, v, key) => { if (v != null && v !== '') cur[1].push([l, String(v)]); else if (tbc && key && on) cur[1].push([l, 'TBC']); };
  const sx = k => { on = secOn(t, k); const L = SPECLIB.find(x => x[0] === k) || [, '', []]; for (const [key, l, u, , kl] of L[2]) { if (key === 'affl') continue; if (k === 'lit' && !litOn(b)) continue; const v = sxVal(t, alt, key); add(l, v != null && v !== '' ? sxNum(v, u) : '', kl); } add('Note', sxVal(t, alt, SECNOTE(k))); };
  sec('Overview'); sx('ovw');
  sec('Size'); add('Overall size', sizeStr(b), 1); add('Sided', sidedStr(b.faces)); sx('dim');
  sec('Construction'); sx('con');
  sec('Components and finishes'); for (const p of partsFor(t, alt)) add(p.name || 'Component', partStr(p)); if (tbc && !partsFor(t, alt).length) add('Components', '', 1); add('Note', sxVal(t, alt, SECNOTE('parts')));
  sec('Graphics'); sx('gfx'); sec('Typography and pictograms'); sx('typo');
  sec('Illumination'); on = secOn(t, 'lit'); add('Illumination', b.illum, 1); sx('lit');
  sec('Mounting'); on = true; add('Mounting method', b.mount, 1); if (sxVal(t, alt, 'affl')) add('Mounting height', sxNum(sxVal(t, alt, 'affl'), 'mm') + ' AFFL to the ' + AFFREF[sxVal(t, alt, 'affref') || 'top'].toLowerCase()); sx('mnt');
  sec('Accessibility'); sx('acc'); sec('Compliance'); sx('cmp'); sec('Notes and approvals'); sx('nts');
  sec('Other'); for (const c of t.specs || []) if (c.label) { const v = ov['sp:' + c.id]; add(c.label, v != null && v !== '' ? v : (c.value || '')); } for (const c of (alt && alt.specs) || []) if (c.label) add(c.label, c.value || '');
  /* a subtype made from custom signs carries their changed lines (lov: label -> value) */
  if (alt && alt.lov) for (const [l, v] of Object.entries(alt.lov)) { if (v == null || v === '') continue; const row = G.flatMap(g => g[1]).find(r => r[0] === l); if (row) row[1] = String(v); else { if (!cur || cur[0] !== 'Other') sec('Other'); cur[1].push([l, String(v)]); } }
  return G.filter(g => g[1].length);
}
/* single or double sided: the sign's own choice (its Sided line), else the subtype's, else the type's */
const facesOf = s => { const t = typeOf(s && s.t); if (!t) return 'Single'; const o = (s.ov || {})['Sided']; if (o) return /double/i.test(o) ? 'Double' : 'Single'; const a = altOf(s); const v = a && a.ov && a.ov['ov:faces']; return v || t.faces || 'Single'; };
/* signs with their own spec: lines changed on the card, or a drawing of their own */
const isOwn = s => !!(s && ((s.ov && Object.keys(s.ov).length) || s.drawing));
const OWNI = '<i class="own" title="This sign has its own spec">◆</i>';
/* custom signs of one type that are exactly alike: same subtype, same changes, same drawing */
function ownGroups(letter) { const m = new Map(); for (const s of liveSigns().filter(x => x.t === letter && isOwn(x)).sort(byCode)) { const ov = sOv(s); const k = (s.alt || '') + '|' + JSON.stringify(Object.keys(ov).sort().map(x => [x, ov[x]])) + '|' + (s.drawing || ''); if (!m.has(k)) m.set(k, []); m.get(k).push(s); } return [...m.values()]; }
function ownToSubtype(list, name) { const s0 = list[0]; const t = typeOf(s0.t); if (!t) return null; const base = altOf(s0); const id = uid('a');
  const na = { ...(base ? JSON.parse(JSON.stringify(base)) : { parts: {}, ov: {}, specs: [] }), id, name, desc: 'Made from ' + list.map(code).join(', '), lov: { ...((base && base.lov) || {}), ...sOv(s0) }, drawing: s0.drawing || (base && base.drawing) || '' };
  put('types', { ...t, alts: [...(t.alts || []), na] }); setType(list.map(x => x.id), t.letter, id); list.forEach(x => patchSign(x.id, { ov: {}, drawing: '' }, 'Now the ' + name + ' subtype')); return na; }
function specOf(t, alt) { const o = {}; for (const [g, rows] of specGroups(t, alt)) for (const [l, v] of rows) o[l === 'Note' ? 'Note, ' + g.toLowerCase() : l] = v; return o; }
/* what a sign writer needs before they can quote and make this type */
/* not specced: the sign writer measures on site and makes to suit, eg. a reskin (Vic, Dec 21). Set on the type or on one sign */
const noSpec = s => !!(s && (s.nospec || (s.t && (typeOf(s.t) || {}).nospec)));
function typeGaps(t, alt) {
  if (!t || t.nospec) return []; const g = k => { const v = alt && alt.ov && alt.ov[k]; return v != null && v !== '' ? v : t[k]; }; const o = [];
  if (!g('w') || !g('h')) o.push('Size');
  if (!partsFor(t, alt).some(p => p.material)) o.push('Components');
  if (secOn(t, 'lit') && !g('illum')) o.push('Illumination');
  if (secOn(t, 'mnt') && !g('mount')) o.push('Mounting method');
  return o;
}
/* spec labels renamed Dec 13: per-sign overrides saved under the old label still apply */
const OLDLBL = { Size: 'Overall size', Faces: 'Sided', Mounting: 'Mounting method', Lighting: 'Illumination', 'Bracket or post': 'Stand-offs, brackets or posts', 'Brackets, posts or stand-offs': 'Stand-offs, brackets or posts', 'Wall type to suit': 'Wall construction to suit', 'Graphics method': 'Graphic application', Typeface: 'Typeface and weight', 'Arrow and pictogram size': 'Pictogram and arrow size', 'Viewing height and distance': 'Viewing distance', 'Standards to meet': 'Standards', 'Fire or wet-area rating': 'Wet-area or fire rating', 'Install notes': 'Installer notes', 'Copy layout': 'Layout' };
const sOv = s => { const o = {}; for (const [k, v] of Object.entries(s.ov || {})) o[OLDLBL[k] || k] = v; return o; };
const effSpec = s => { const base = specOf(typeOf(s.t), altOf(s)); const ov = sOv(s); const out = {}; for (const k in base) out[k] = ov[k] != null ? ov[k] : base[k]; return out; };

/* numbers count within each subtype (Standard is its own count) and are never reused */
function nextNum(L, alt = '') { const t = typeOf(L); let mx = t ? (alt ? (t.ns || {})[alt] || 0 : t.n || 0) : 0; for (const s of S.signs.values()) if (s.t === L && altKey(s) === alt && !s.del) mx = Math.max(mx, s.n || 0); return mx + 1; }
function takeNum(L, alt = '') { const t = typeOf(L); const n = nextNum(L, alt); if (t) put('types', alt ? { ...t, ns: { ...(t.ns || {}), [alt]: n } } : { ...t, n }); return n; }
/* reset numbering (Vic, Dec 21): close the gaps so codes run 1, 2, 3… again. Signs past Draft keep their number;
   Draft signs fill the free numbers around them, in their current order. Copies of the same sign keep sharing one number.
   The counter goes back too, so the next new sign follows on. Returns how many signs changed */
function resetNumbers(L) {
  const t = typeOf(L); if (!t) return 0; let changed = 0; const isD = s => !s.st || s.st === 'Draft';
  const live = [...S.signs.values()].filter(s => s.t === L && !s.del);
  const alts = [...new Set(live.map(s => altKey(s)))];
  let T = { ...t }; const ns = { ...(t.ns || {}) };
  for (const ak of alts) {
    const l = live.filter(s => altKey(s) === ak); const units = new Map();
    for (const s of l) { const k = s.link ? 'L' + s.link : 'S' + s.id; if (!units.has(k)) units.set(k, []); units.get(k).push(s); }
    const U = [...units.values()].map(g => ({ g, n: Math.min(...g.map(s => s.n || 0)), c: Math.min(...g.map(s => s.created || 0)), lock: g.some(s => !isD(s)) })).sort((a, b) => a.n - b.n || a.c - b.c);
    const used = new Set(U.filter(u => u.lock).map(u => u.n)); let next = 1; let mx = Math.max(0, ...used);
    for (const u of U) { if (u.lock) continue; while (used.has(next)) next++; const n = next++; used.add(n); mx = Math.max(mx, n); for (const s of u.g) if (s.n !== n) { const was = code(s); patchSign(s.id, { n }, 'Renumbered, was ' + was); changed++; } }
    if (ak) ns[ak] = mx; else T.n = mx;
  }
  if (!live.length) T.n = 0; T.ns = ns; put('types', T); return changed;
}
function resetSpots() { const l = [...S.signs.values()].filter(s => !s.t && !s.del).sort((a, b) => (a.sp || 0) - (b.sp || 0) || (a.created || 0) - (b.created || 0)); let n = 0, c = 0; for (const s of l) { n++; if (s.sp !== n) { patchSign(s.id, { sp: n }, 'Renumbered'); c++; } } patchProject({ spotN: n + 1 }); return c; }
function nextSpot() { const p = proj(); let mx = (p.spotN || 1) - 1; for (const s of S.signs.values()) mx = Math.max(mx, s.sp || 0); return mx + 1; }
function takeSpot() { const n = nextSpot(); patchProject({ spotN: n + 1 }); return n; }
const hist = (s, v, x) => [...(s.hist || []), { t: now(), v, ...(x || {}) }].slice(-60);
/* linked signs (Dec 13): copies of the same sign are proper signs with their own number, spot, arrows, height, photo, note and status.
   They share s.link, and these fields stay the same across them */
/* Dec 21 (Vic): copies act as one sign. The spec, drawing, height and arrows are shared too. Each place keeps its own
   position, status, phase, note, flag, photo and snags. Duplicate (right-click) still makes a separate sign. */
const LINKED = ['what', 'copy', 'copyB', 'tr', 'trLang', 'gfx', 'nc', 'icon', 'ov', 'drawing', 'h', 'href', 'dir'];
function unlinkSign(id) { const s = S.signs.get(id); if (!s || !s.link) return; const was = code(s); const f = { link: '' };
  if (s.t) f.n = takeNum(s.t, s.alt || ''); patchSign(id, f, 'Made separate from ' + was); const rest = [...S.signs.values()].filter(o => o.link === s.link && !o.del && o.id !== id);
  if (rest.length === 1) put('signs', { ...rest[0], link: '' }); return S.signs.get(id); }
const linkedOf = s => s && s.link ? [...S.signs.values()].filter(o => o.link === s.link && o.id !== s.id && !o.del) : [];
function patchSign(id, f, note) { const s = S.signs.get(id); if (!s) return; const mv = (f.x != null && f.x !== s.x) || (f.y != null && f.y !== s.y); const r = put('signs', { ...s, ...f, hist: note ? hist(s, note, mv ? { from: [s.x, s.y] } : null) : s.hist });
  if (s.link && !UNDO.busy) { const sh = {}; LINKED.forEach(k => { if (k in f) sh[k] = f[k]; }); if (Object.keys(sh).length) linkedOf(s).forEach(o => put('signs', { ...o, ...sh })); }
  return r; }
/* place another copy of a sign: a new linked sign beside it, with its own number */
function addLinked(id, dx, at) { const cur = S.signs.get(id); if (!cur) return null; const link = cur.link || cur.id; if (!cur.link) put('signs', { ...cur, link });
  const f = { plan: at ? at.plan : cur.plan, x: at ? at.x : cur.x + (dx || 40), y: at ? at.y : cur.y, t: cur.t || '', alt: cur.alt || '', link, h: cur.h || '', ph: cur.ph || '' }; LINKED.forEach(k => { if (cur[k] != null) f[k] = cur[k]; });
  if (f.t) f.n = (linkGroup(cur) || [cur])[0].n; else f.sp = takeSpot(); return newSign(f); }
/* a separate copy of a sign: same details, its own number (Duplicate and Option-drag) */
function dupSign(id, at) { const s = S.signs.get(id); if (!s) return null; const f = { plan: s.plan, x: at ? at[0] : s.x + 40, y: at ? at[1] : s.y, t: s.t || '', alt: s.alt || '', h: s.h || '', ph: s.ph || '' }; ['what', 'copy', 'copyB', 'tr', 'trLang', 'gfx', 'nc', 'icon', 'dir', 'href', 'ov', 'drawing'].forEach(k => { if (s[k] != null) f[k] = JSON.parse(JSON.stringify(s[k])); }); if (f.t) f.n = takeNum(f.t, f.alt); else f.sp = takeSpot(); return newSign(f); }
function addLinkedOn(id, planId) { const cur = S.signs.get(id); const pl = S.plans.get(planId); if (!cur || !pl) return null; const r = lastRev(pl) || {}; return addLinked(id, 0, { plan: planId, x: (r.w || 800) / 2, y: (r.h || 600) / 2 }); }
function sameOnPlan(id) { const s = S.signs.get(id); if (!s) return; P.sel = new Set(); const pid = s.plan; return (planId) => { const n = addLinkedOn(id, planId); if (!n) return; openPlanId(planId); setTimeout(() => { P.sel = new Set([n.id]); render(); pulse(n.id, 1400); }, 120); toast(code(n) + ' is on ' + planName(planId) + ', the same sign as ' + code(s) + '. Drag it into place.', () => undo()); }; }
const otherPlanItems = (s, go) => plansSorted().filter(p => p.id !== s.plan).map(p => ({ html: '<span class="gl"></span>' + esc(p.name), act: () => go(p.id) }));
/* where a sign stood at time T: the start of the first move after T, else where it is now (moves record from: [x, y]) */
function posAt(s, T) { const m = (s.hist || []).filter(h => h.from && h.t > T).sort((a, b) => a.t - b.t)[0]; return m ? m.from : [s.x, s.y]; }
function newSign(f) { const s = { id: uid('s'), copy: '', st: 'Draft', f: 0, qty: 1, created: now(), ...f }; s.hist = [{ t: now(), v: 'Placed on ' + (planName(s.plan) || 'plan') }]; put('signs', s); return s; }
function setType(ids, L, alt) {
  ids = [...new Set(ids.flatMap(id => { const s = S.signs.get(id); return s ? [id, ...linkedOf(s).map(o => o.id)] : []; }))]; /* linked signs move together */
  const list = ids.map(id => S.signs.get(id)).filter(Boolean).sort(byCode); const out = []; const ln = {}; const num = (s, L, a) => { if (s.link) { const k = s.link + '|' + L + '|' + a; return ln[k] || (ln[k] = takeNum(L, a)); } return takeNum(L, a); };
  list.forEach(s => {
    if (s.t === L) { if (alt === undefined || (s.alt || '') === alt) return; const t = typeOf(L); const a = (t.alts || []).find(x => x.id === alt); const old = code(s); const ns = { ...s, alt, n: num(s, L, alt) }; put('signs', { ...ns, hist: hist(s, 'Subtype: ' + (a ? a.name : stdName(t)) + '. Now ' + code(ns) + ', was ' + old) }); out.push(ns); return; }
    const old = code(s); const f = { t: L || '', alt: alt || '' };
    if (L) { f.n = num(s, L, alt || ''); if (!s.sp) f.sp = takeSpot(); if (!s.h) { const tt = typeOf(L); const ha = typAffl(tt, (tt.alts || []).find(x => x.id === alt)); if (ha) f.h = ha; } } else { f.n = 0; if (!s.sp) f.sp = takeSpot(); }
    const ns = { ...s, ...f }; put('signs', { ...ns, hist: hist(s, (L ? 'Typed as ' + code(ns) : 'Made unassigned') + ', was ' + old) }); out.push(ns);
  });
  return out;
}

/* ---------- one-time switch to numbering within each subtype ---------- */
/* ---------- one-time switch: extra copies placed on one sign (s.more) become linked signs of their own ---------- */
function migrateCopies() {
  if (S.client || !S.pid || !S.db) return; const p = proj(); if (!p.id || p.model !== 3 || p.linked) return;
  if (!['signs', 'stypes'].every(c => S.loaded.has(c))) return;
  UNDO.busy = true;
  try {
    for (const s of [...S.signs.values()]) { if (s.del || !(s.more || []).length) continue; const link = s.link || s.id;
      put('signs', { ...s, link, more: [], qty: 1, hist: hist(s, 'Copies became linked signs') });
      s.more.forEach(q => { const f = { plan: s.plan, x: q[0], y: q[1], t: s.t || '', alt: s.alt || '', link, h: s.h || '', ph: s.ph || '', dir: s.dir || '', st: s.st || 'Draft' }; LINKED.forEach(k => { if (s[k] != null) f[k] = s[k]; }); if (f.t) f.n = s.n; else f.sp = takeSpot(); newSign(f); }); }
    putProject({ ...proj(), linked: 1 });
  } finally { UNDO.busy = false; }
}
/* Dec 13: linked signs share their first sign's number (B1.1, B1.2), so the copies give back the numbers they took */
function migrateLinkNum() {
  if (S.client || !S.pid || !S.db) return; const p = proj(); if (!p.id || !p.linked || p.linked2) return;
  if (!['signs', 'stypes'].every(c => S.loaded.has(c))) return;
  UNDO.busy = true;
  try { const done = new Set(); for (const s of [...S.signs.values()]) { const g = linkGroup(s); if (!g || done.has(s.link)) continue; done.add(s.link); g.slice(1).forEach(o => { if (o.n !== g[0].n) put('signs', { ...o, n: g[0].n }); }); } putProject({ ...proj(), linked2: 1 }); }
  finally { UNDO.busy = false; }
}
function migrateSubNum() {
  if (S.client || !S.pid || !S.db) return; const p = proj(); if (!p.id || p.model !== 3 || p.subnum) return;
  if (!['signs', 'stypes'].every(c => S.loaded.has(c))) return;
  UNDO.busy = true;
  try {
    for (const t of [...S.types.values()]) { if (!(t.alts || []).length) continue; const all = [...S.signs.values()].filter(s => s.t === t.letter); const nt = { ...t, ns: {} };
      for (const k of ['', ...t.alts.map(a => a.id)]) { const g = all.filter(s => altKey(s) === k).sort((a, b) => (a.n || 0) - (b.n || 0)); g.forEach((s, i) => { const n = i + 1; if (s.n !== n) { const old = code(s); const ns = { ...s, n }; put('signs', { ...ns, hist: s.del ? s.hist : hist(s, 'Numbered within its subtype: now ' + code(ns) + ', was ' + old) }); } }); if (k) nt.ns[k] = g.length; else nt.n = g.length; }
      put('types', nt); }
    putProject({ ...proj(), subnum: 1 });
  } finally { UNDO.busy = false; }
}
/* ---------- one-time carry-over from the earlier tool (model 2) ---------- */
let migrating = false;
function maybeMigrate() {
  migrateSubNum(); migrateCopies(); migrateLinkNum();
  if (migrating || S.client || !S.pid || !S.db) return; const p = proj(); if (!p.id || p.model === 3) return;
  if (!['designs', 'instances', 'signs', 'stypes', 'plans', 'marks'].every(c => S.loaded.has(c))) return;
  migrating = true;
  const stMap = { 'Approved': 'Approved', 'Artwork final': 'Artworked', 'In production': 'Artworked', 'Installed': 'Complete' };
  let ord = 0;
  for (const d of S.old.designs.values()) {
    if (d.removed || !d.letter || typeOf(d.letter)) continue;
    const m = /(\d+)\s*(?:mm)?\s*[x×]\s*(\d+)(?:\s*(?:mm)?\s*[x×]\s*(\d+))?/i.exec(d.size || '');
    const part = { id: uid('p'), name: 'Base', material: d.material || '', method: '', sys: 'Other', col: d.colours || '', finish: d.finish || '' };
    put('types', { id: d.id, letter: d.letter, name: d.name || 'Sign type', shape: SHAPES.includes(d.marker) ? d.marker : 'circle', n: d.instCounter || 0, desc: d.notes || '', w: m ? +m[1] : '', h: m ? +m[2] : '', d: m && m[3] ? +m[3] : '', faces: '', mount: d.mount || '', illum: '', parts: (d.material || d.colours || d.finish) ? [part] : [], alts: (d.styles || []).map(a => ({ id: a.id || uid('a'), name: a.name || 'Subtype', parts: {} })), ref: d.ref || '', mockup: d.mockup || '', order: ord++, created: d.created || now() });
  }
  let spot = (p.locCounter || 0) + 1;
  for (const i of S.old.instances.values()) {
    if (S.signs.has(i.id) || i.status === 'Removed' || !i.pos) continue;
    const d = i.design && S.old.designs.get(i.design); const L = d && !d.removed ? d.letter : '';
    put('signs', { id: i.id, plan: i.level, x: i.pos.x, y: i.pos.y, t: L, n: L ? i.n : 0, sp: L ? 0 : (i.ln || spot++), copy: i.msgA || '', copyB: i.msgB || '', note: [i.notes, (i.tbcFields || []).length ? 'To confirm: ' + i.tbcFields.join(', ') : ''].filter(Boolean).join(' '), f: (i.tbc || i.review) ? 1 : 0, icon: '', dir: '', h: parseInt(i.height, 10) || null, qty: i.qty || 1, st: stMap[i.status] || 'Draft', alt: i.style || '', ov: {}, photo: i.photo || '', artwork: i.artwork || '', hist: [...(i.history || []).map(h => ({ t: h.t, v: h.v })).slice(-30), { t: now(), v: 'Carried over to the new WAYMARK' }], created: i.created || now() });
  }
  putProject({ ...p, model: 3, spotN: Math.max(spot, p.spotN || 1), jobCode: p.jobCode || '' });
  toast('This project has been carried over to the new WAYMARK.');
}

/* ---------- uploads / downloads ---------- */
/* reference images: the old single t.ref plus any number in t.refs */
const refList = t => [t.ref, ...(t.refs || [])].filter(Boolean);
function pickFile(accept, multiple) { return new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept || ''; i.multiple = !!multiple; i.onchange = () => res(multiple ? [...i.files] : i.files[0] || null); i.oncancel = () => res(null); i.click(); }); }
/* iPhone photos (HEIC) don't show in Chrome: turn them into JPG first */
const isHeic = f => /hei[cf]/i.test(f.type || '') || /\.hei[cf]$/i.test(f.name || '');
let HEICLIB = null;
async function heicToJpg(file) {
  HEICLIB = HEICLIB || new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'heic2any.min.js'; /* heic2any 0.0.4, MIT, bundled so it works offline too */ s.onload = () => res(window.heic2any); s.onerror = rej; document.head.appendChild(s); });
  const conv = await HEICLIB; const out = await conv({ blob: file, toType: 'image/jpeg', quality: .86 }); const b = Array.isArray(out) ? out[0] : out; return new File([b], (file.name || 'photo').replace(/\.hei[cf]$/i, '') + '.jpg', { type: 'image/jpeg' });
}
async function downscale(file, max = 2400, q = .86) {
  if (isHeic(file)) { try { toast('Converting the iPhone photo…'); file = await heicToJpg(file); } catch (e) { throw { code: 'heic' }; } }
  try { const bmp = await createImageBitmap(file); const s = Math.min(1, max / Math.max(bmp.width, bmp.height)); if (s === 1 && file.size < 1.5e6) return file; const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); return await new Promise(r => c.toBlob(r, 'image/jpeg', q)); } catch (e) { return file; }
}
async function uploadFile(file, opts = {}) {
  if (!S.assets) { toast('Uploads are not available here.'); return null; }
  try { const blob = opts.image ? await downscale(file) : file; toast('Uploading ' + (file.name || 'file') + '…'); const r = await S.assets.upload(blob, blob.type ? undefined : { type: file.type || 'application/pdf' }); $('#toast').hidden = true; return { id: r.id, name: file.name || 'file', type: r.contentType }; }
  catch (e) { toast(e && e.code === 'too_large' ? 'That file is over the 32 MB upload limit.' : e && e.code === 'unsupported_type' ? 'That file type is not supported.' : e && e.code === 'heic' ? 'That iPhone photo (HEIC) could not be converted. Save it as a JPG and try again.' : e && e.code === 'unreadable' ? 'That photo could not be read. Try a JPG or PNG.' : 'Upload failed: ' + (e && (e.code || e.message))); return null; }
}
async function saveFile(filename, data) {
  if (!S.downloads) { toast('Downloads are not available in this view.'); return; }
  try { await S.downloads.save({ filename, data }); if (typeof commitX === 'function') commitX(); } catch (e) { if (e && e.code !== 'declined') toast('Could not save: ' + (e.code || e.message)); }
}
async function names(ids) { const out = {}; ids = [...new Set(ids.filter(Boolean))]; if (S.user && ids.length) { try { const ps = await S.user.profiles(ids); ids.forEach(id => out[id] = (ps[id] && ps[id].name) || ''); } catch (e) { } } return out; }

/* ---------- shared UI ---------- */
let tt = 0;
function toast(msg, undo) { const t = $('#toast'); if (!t) return; t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button>Undo</button>' : ''}`; t.hidden = false; if (undo) t.querySelector('button').onclick = () => { undo(); t.hidden = true; }; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, undo ? 6000 : 3200); }
function saved() { toast('Saved'); }
function closeMenus() { $$('.menu,.pop').forEach(m => m.remove()); }
/* menu anchored to an element; items: {h}|{sep}|{html,on,act} */
function menuAt(anchor, items, up, host) {
  closeMenus(); host = host || document.body; const m = document.createElement('div'); m.className = 'menu' + (host === document.body ? ' fx' : '');
  m.innerHTML = items.map((it, k) => it.sep ? '<div class="sep"></div>' : it.h ? `<div class="h">${esc(it.h)}</div>` : `<button data-k="${k}" class="${it.on ? 'on' : ''} ${it.danger ? 'danger' : ''}">${it.html}</button>`).join('');
  host.appendChild(m); const r = anchor.getBoundingClientRect(), hr = host === document.body ? { left: 0, top: 0 } : host.getBoundingClientRect();
  const W = host === document.body ? innerWidth : host.clientWidth, H = host === document.body ? innerHeight : host.clientHeight;
  let x = r.left - hr.left, y = up ? r.top - hr.top - m.offsetHeight - 6 : r.bottom - hr.top + 6;
  x = Math.max(8, Math.min(x, W - m.offsetWidth - 8)); if (y + m.offsetHeight > H - 8) y = r.top - hr.top - m.offsetHeight - 6;
  m.style.left = x + 'px'; m.style.top = Math.max(8, y) + 'px';
  m.onpointerdown = e => e.stopPropagation(); m.onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; closeMenus(); items[+b.dataset.k].act(); };
  return m;
}
addEventListener('pointerdown', e => { if (!e.target.closest('.menu,.pop,[data-opener]')) closeMenus(); });
/* sheet-style modal */
function modal(html, opts = {}) {
  const el = $('#modal'); el.innerHTML = `<div class="mbox ${opts.wide ? 'wide' : ''}"><button class="mx" data-close aria-label="Close"><svg viewBox="0 0 16 16" width="16" height="16"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" stroke-width="2" fill="none"/></svg></button>${html}</div>`; el.hidden = false;
  const close = () => { el.hidden = true; el.innerHTML = ''; opts.onClose && opts.onClose(); };
  el.onclick = e => { if (e.target === el || e.target.closest('[data-close]')) close(); };
  const f = el.querySelector('input,textarea'); if (f) setTimeout(() => f.focus(), 30);
  return { el: el.firstElementChild, close };
}
function ask(title, fields, okLabel) {
  return new Promise(res => {
    const { el, close } = modal(`<h2>${esc(title)}</h2><div class="mfields">${fields.map((f, k) => `<label><span>${esc(f.label)}</span><input data-f="${k}" class="${f.mono ? 'mono' : ''}" value="${esc(f.value || '')}" placeholder="${esc(f.ph || '')}" ${f.max ? `maxlength="${f.max}"` : ''}></label>`).join('')}</div><div class="mfoot"><button class="btn" data-close>Cancel</button><button class="btn pri" id="mok">${esc(okLabel || 'Save')}</button></div>`, { onClose: () => res(null) });
    const go = () => { const v = $$('[data-f]', el).map(i => i.value.trim()); el.parentElement.onclick = null; $('#modal').hidden = true; $('#modal').innerHTML = ''; res(v); };
    el.querySelector('#mok').onclick = go; el.onkeydown = e => { if (e.key === 'Enter') go(); };
  });
}
function confirmBox(title, body, okLabel) {
  return new Promise(res => {
    const { el } = modal(`<h2>${esc(title)}</h2><p>${body}</p><div class="mfoot"><button class="btn" data-close>Cancel</button><button class="btn pri danger" id="mok">${esc(okLabel)}</button></div>`, { onClose: () => res(false) });
    el.querySelector('#mok').onclick = () => { $('#modal').hidden = true; $('#modal').innerHTML = ''; res(true); };
  });
}
const shapeSvg = (shape, col = 'currentColor', r = 6) => shape === 'square' ? `<rect x="${-r + .5}" y="${-r + .5}" width="${2 * r - 1}" height="${2 * r - 1}" fill="${col}"/>` : shape === 'triangle' ? `<path d="M0,${-r - 1} L${r + .5},${r - 1} L${-r - .5},${r - 1}Z" fill="${col}"/>` : shape === 'diamond' ? `<path d="M0,${-r - 1}L${r + 1},0L0,${r + 1}L${-r - 1},0Z" fill="${col}"/>` : `<circle r="${r}" fill="${col}"/>`;
const shapeIcon = (shape, sz = 12) => `<svg class="shp" viewBox="-8 -8 16 16" width="${sz}" height="${sz}">${shapeSvg(shape || 'circle')}</svg>`;

/* list selection, the same on every list: click selects, Shift-click selects a range, Cmd/Ctrl-click or the box adds one,
   double-click shows it on the plan, Esc clears, Cmd/Ctrl+A selects everything shown */
let LSEL = null;
function bindRowSelect(root, sel, order, rerender, open) {
  LSEL = { sel, order, rerender };
  $$('[data-row]', root).forEach(r => {
    r.onmousedown = e => { if (e.shiftKey) e.preventDefault(); };
    r.onclick = e => {
      if (e.target.closest('input,textarea,a') || (e.target.closest('button') && !e.target.closest('.ck'))) return;
      const id = r.dataset.row; const add = e.metaKey || e.ctrlKey || !!e.target.closest('.ck');
      if (e.shiftKey && sel.anchor && order.includes(sel.anchor)) { const a = order.indexOf(sel.anchor), b = order.indexOf(id); if (!add) sel.clear(); for (let i = Math.min(a, b); i <= Math.max(a, b); i++) sel.add(order[i]); }
      else if (add) { if (sel.has(id)) sel.delete(id); else sel.add(id); sel.anchor = id; }
      else { const only = sel.size === 1 && sel.has(id); sel.clear(); if (!only) sel.add(id); sel.anchor = id; }
      rerender();
    };
    r.ondblclick = e => { if (e.target.closest('button,input,textarea,a')) return; open(r.dataset.row); };
  });
}
document.addEventListener('keydown', e => {
  if (!LSEL || !document.querySelector('[data-row]') || !document.querySelector('.pwrap') || e.target.closest('input,textarea,[contenteditable]') || !$('#modal').hidden) return;
  if (e.key === 'Escape' && LSEL.sel.size) { LSEL.sel.clear(); LSEL.rerender(); e.preventDefault(); e.stopImmediatePropagation(); }
  else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a') { LSEL.order.forEach(id => LSEL.sel.add(id)); LSEL.rerender(); e.preventDefault(); e.stopImmediatePropagation(); }
}, true);

/* big page title, Daymark style: a large title, a short intro under it */
const bigHead = (title, intro) => `<header class="bighead"><h1>${esc(title)}</h1>${intro ? `<p>${intro}</p>` : ''}</header>`;

const revName = (r, i) => { const l = (r && r.label) || ''; const m = /^rev\.? ?(\d+)$/i.exec(l.trim()); return m ? 'Revision ' + m[1] : (l || 'Revision ' + (i + 1)); };

/* collapsible groups (plan list, Index, Production): remembered in this browser */
const LCOLL = (() => { try { return new Set(JSON.parse(localStorage.getItem('wm-coll') || '[]')); } catch (e) { return new Set(); } })();
function saveColl() { try { localStorage.setItem('wm-coll', JSON.stringify([...LCOLL])); } catch (e) { } }
const GCHEV = '<button class="gchev" tabindex="-1" aria-hidden="true"><svg viewBox="0 0 12 12" width="12" height="12"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></button>';
/* click a group heading to fold it; Alt-click folds or opens every group on the page */
document.addEventListener('click', e => {
  const g = e.target.closest('.prsec > [data-gk]'); if (!g || (e.target.closest('button,a,input,select,label') && !e.target.closest('.gchev'))) return;
  const sec = g.parentElement, k = g.dataset.gk, shut = !sec.classList.contains('coll');
  const all = e.altKey ? [...sec.parentElement.querySelectorAll(':scope > .prsec > [data-gk]')] : [g];
  all.forEach(x => { x.parentElement.classList.toggle('coll', shut); shut ? LCOLL.add(x.dataset.gk) : LCOLL.delete(x.dataset.gk); }); saveColl();
});
