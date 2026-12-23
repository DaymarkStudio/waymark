/* Stage 5: Production. Every sign to make, grouped by type, with phases, artwork links and exports per type */
const PR = { ph: 'all', st: '', pf: '', sel: new Set() };
const PH1 = { id: 'ph1', name: '1st phase' };
const ordPh = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th') + ' phase';
const phLabel = nm => { const m = /^phase\s*(\d+)$/i.exec(String(nm || '').trim()); return m ? ordPh(+m[1]) : nm; };
const phases = () => ((proj().phases || []).length ? proj().phases : [PH1]).map(p => ({ ...p, name: phLabel(p.name) }));
/* signs never moved sit in the original 1st phase, wherever it's been dragged to */
const phOf = s => { const L = phases(); return s.ph && L.some(p => p.id === s.ph) ? s.ph : (L.find(p => p.id === 'ph1') || L[0]).id; };
const phName = id => phLabel((phases().find(p => p.id === id) || phases()[0]).name);
const savePhases = list => putProject({ ...proj(), phases: list });
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
const XFN = { types: () => exportTypesPDF, spec: () => exportSpecPDF, schedule: () => exportSchedulePDF, plans: () => exportPlanPDF, review: () => exportReviewPDF, frames: () => exportFrames, csv: () => exportCSV, backup: () => () => backupProject(proj()) };
const XKIND = { types: 'PDF', spec: 'PDF', schedule: 'PDF', plans: 'PDF', review: 'PDF', frames: 'SVG zip', csv: 'CSV', backup: 'JSON' };
/* in order of use through a project; Location Plans comes as PDF or SVG frames (one row, two buttons); sign data last on a grey background */
const XLIST = [
  ['plans', 'Location Plans', 'Where every sign goes: each floor plan marked up, with a legend of each sign and its copy. Then by zone or by sign type. PDF, or SVG frames (zip) for Figma.', 'For locations and briefing'],
  ['review', 'Client review', 'PDF for sign-off on paper. Location plans, then a table per sign type with Approve / Change boxes and comments, and a sign-off page.', 'Review checklist'],
  ['schedule', 'Sign schedule', 'PDF table of every sign: code, copy, location, height AFFL, phase and status.', 'For the team and supplier'],
  ['types', 'Sign types', 'Every sign type with its colour, a short description and its subtypes.', 'For briefing and design review'],
  ['spec', 'Specification Document', 'PDF fabrication specification. Per sign type: specifications, parts and finishes, artwork, visualisation, then a location map and schedule for that type.', 'For the sign writer or supplier'],
  ['csv', 'Sign data', 'CSV, one row per sign, with every field and full specification.', 'For Excel, Sheets or other tools'],
  ['backup', 'Project backup', 'JSON file with the whole project: plans, signs, sign types, review rounds, comments and images. Import it from the home page of any copy of the tool.', 'To keep a copy or move the project']];
let XS = null;
/* what's hidden on the plan (eye) is left out of exports too (Vic, Dec 21). Backups always keep everything */
const xHidT = s => XHID && typeof HIDT !== 'undefined' && HIDT.has(s.t || '_spots');
let XHID = false;
const inXS = s => !xHidT(s) && (!XS || ((!XS.t || s.t === XS.t) && (XS.ph == null || phOf(s) === XS.ph)));
const xMarkOn = m => m.client !== false && (!XHID || typeof HIDM === 'undefined' || !HIDM.has(mkGroup(m)));
function hiddenNote() { if (typeof loadHidT === 'function') loadHidT(); if (typeof loadHidM === 'function') loadHidM(); const names = [...HIDT].map(k => k === '_spots' ? 'marked locations' : (typeOf(k) ? pluralName(typeOf(k).name).toLowerCase() : '')).filter(Boolean); [['zone', 'zones'], ['note', 'notes'], ['draw', 'drawings']].forEach(([k, l]) => { if (HIDM.has(k)) names.push(l); }); return names; }
/* exports can take a minute on a big project: say so until it's done */
function xBusy(on) { let el = document.getElementById('xbusy'); if (!on) { if (el) el.remove(); return; } if (!el) { el = document.createElement('div'); el.id = 'xbusy'; el.setAttribute('role', 'status'); el.innerHTML = '<i></i><span>Making your export. Big projects can take up to a minute.</span>'; document.body.appendChild(el); } }
/* before an export, say what's hidden so nothing is left out by accident (Vic, Dec 21) */
function hiddenAsk(hn) { return new Promise(res => {
  const { el } = modal(`<h2>Some things are hidden</h2><p>These are turned off on the plan, so they won’t be in this export:</p><ul class="hlist">${hn.map(n => `<li>${esc(n.charAt(0).toUpperCase() + n.slice(1))}</li>`).join('')}</ul><div class="mfoot"><button class="btn" data-close>Cancel</button><button class="btn" id="hshow">Show them and export</button><button class="btn pri" id="hgo">Export anyway</button></div>`, { onClose: () => res(null) });
  const done = v => { $('#modal').hidden = true; $('#modal').innerHTML = ''; res(v); };
  el.querySelector('#hgo').onclick = () => done('go'); el.querySelector('#hshow').onclick = () => done('show'); el.querySelector('#hgo').focus();
}); }
async function runX(k, scope) {
  if (k !== 'backup') { const pre = hiddenNote(); if (pre.length) { const a = await hiddenAsk(pre); if (!a) return; if (a === 'show') { HIDT.clear(); saveHidT(); HIDM.clear(); saveHidM(); if (typeof render === 'function') render(); } } }
  XS = scope; XHID = k !== 'backup'; const hn = []; let ok = true; const slow = !['csv', 'backup'].includes(k); let t = 0; const wait = () => { t = setTimeout(() => { const m = document.getElementById('modal'); if (m && !m.hidden) return wait(); xBusy(true); }, 1500); }; if (slow) wait(); try { await XFN[k]()(); } catch (e) { ok = false; console.error('Export failed', k, e); toast('That export stopped: ' + String((e && (e.message || e.code)) || e).slice(0, 140) + '. Send this message to whoever looks after WAYMARK.'); } finally { XS = null; XHID = false; clearTimeout(t); xBusy(false); if (ok && hn.length) setTimeout(() => toast('Hidden on the plan, so left out: ' + hn.join(', ') + '. Turn the eye back on to include them.'), 1200); } }
function exportMenu(b, scope, keys, title) {
  const fmt = k => `<small>${typeof XSVGOK !== 'undefined' && XSVGOK.includes(k) ? 'PDF or SVG' : XKIND[k]}</small>`; /* the format is chosen in a popup after (Vic, Dec 22) */
  const m = menuAt(b, [...(title ? [{ h: title }] : []), ...XLIST.filter(([k]) => keys.includes(k)).map(([k, l, dsc, who]) => ({ html: `<span class="xm${k === 'csv' || k === 'backup' ? ' dim' : ''}"><span>${l}${fmt(k)}</span><b class="xw">${who}</b><em>${dsc}</em></span>`, act: () => runX(k, scope) }))]);
  m.addEventListener('click', e => { const f = e.target.closest('[data-f]'); if (!f) return; e.stopPropagation(); closeMenus(); runX(f.dataset.f, scope); }, true);
  m.classList.add('xmenu'); const r = b.getBoundingClientRect(); m.style.left = Math.max(8, Math.min(r.left, innerWidth - m.offsetWidth - 24)) + "px"; m.style.maxHeight = Math.max(240, innerHeight - m.getBoundingClientRect().top - 16) + "px"; m.style.overflowY = "auto";
}
function phaseItems(apply, cur) {
  return [{ h: 'Phase' }, ...phases().map((p, i) => ({ html: `<span class="gl"></span>${esc(phNum(p.id))}`, on: cur === p.id, act: () => apply(p.id) })), { sep: 1 }, { html: '<span class="gl">+</span>New phase', act: async () => { const id = await newPhase(); if (id) apply(id); } }];
}
async function newPhase() { const n = phases().length + 1; const v = await ask('New phase', [{ label: 'Name', value: ordPh(n), ph: 'eg. 2nd phase, Glass first, Supplier B' }], 'Add phase'); if (!v || !v[0]) return null; const id = uid('ph'); savePhases([...phases(), { id, name: v[0] }]); return id; }
/* phase menu for any group of signs: ticks the phase they all share */
const commonPhase = ids => { const p = [...new Set(ids.map(id => S.signs.get(id)).filter(Boolean).map(phOf))]; return p.length === 1 ? p[0] : null; };
const phaseMenuFor = ids => phaseItems(ph => movePhase(ids, ph), commonPhase(ids));
/* ---------- exports ---------- */
const jsPDFCtor = () => window.jspdf && window.jspdf.jsPDF;
const INK = [35, 31, 32], RED = [230, 38, 38];
function needPdf() { if (!jsPDFCtor()) { toast('The PDF library did not load. Check your connection and reload.'); return false; } return true; }
/* file names: JOBCODE_ProjectName_DocumentName_R1. R goes up each time that document is exported after something in the project changed */
/* Māori and other accented letters keep their base letter in file names (ā → a), not dropped (Vic, Dec 23) */
const camelW = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w\s-]+/g, '').split(/[\s_-]+/).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join('');
function projPrint() { const all = [S.signs, S.types, S.plans, S.marks].map(m => [...m.values()].map(x => JSON.stringify({ ...x, hist: undefined })).sort().join('|')).join('#'); let h = 5381; for (let i = 0; i < all.length; i++) h = ((h << 5) + h + all.charCodeAt(i)) | 0; return String(h >>> 0); }
let PENDX = null;
function xFile(doc, ext) {
  const p = proj(); const sc = !XS ? '' : [XS.t ? XS.t + '-' + camelW(pluralName((typeOf(XS.t) || {}).name || '')) : '', XS.ph != null ? camelW(phName(XS.ph)) : ''].filter(Boolean).join('-');
  const key = camelW(doc) + (sc ? '-' + sc : ''); const fp = projPrint(); const was = (p.xrev || {})[key]; const n = !was ? 1 : was.fp === fp ? was.n : was.n + 1;
  PENDX = { key, n, fp };
  /* long project names are shortened at a word, so file names stay readable */ const pn = (() => { let w = camelW(p.name || 'Project'); if (w.length <= 48) return w; const parts = w.match(/[A-Z0-9][a-z0-9]*|[a-z0-9]+/g) || [w]; let o = ''; for (const x of parts) { if ((o + x).length > 48) break; o += x; } return o || w.slice(0, 48); })();
  return [String(p.jobCode || '').replace(/[^\w-]+/g, ''), pn, key, 'R' + n].filter(Boolean).join('_') + '.' + ext;
}
function commitX() { const x = PENDX; PENDX = null; if (!x) return; const p = proj(); putProject({ ...p, xrev: { ...(p.xrev || {}), [x.key]: { n: x.n, fp: x.fp, at: now() } } }); }
const fileBase = () => { const p = proj(); return ((p.jobCode ? p.jobCode + ' ' : '') + (p.name || 'Project')).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w\- ]+/g, '').trim().slice(0, 80).trim(); };
const dirWords = d => dirsOf(d).map(x => ({ n: 'up', ne: 'up right', e: 'right', se: 'down right', s: 'down', sw: 'down left', w: 'left', nw: 'up left' })[x]).join(', ');
async function assetImage(id, max = 1400) { try { const b = await (await fetch(blobUrl(id))).blob(); const bmp = await createImageBitmap(b); const s = Math.min(1, max / Math.max(bmp.width, bmp.height)); const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); return { data: c.toDataURL('image/jpeg', .86), w: c.width, h: c.height }; } catch (e) { return null; } }

/* ---------- moving signs between phases (Vic, Dec 23) ----------
   One place to pick signs by zone, by sign type, or one by one, and send them to a phase. Some zones have to go first,
   so a zone moves in one tick. Opens from Production (Move signs) or a phase's ··· menu with that phase picked */
const MV = { tab: 'zone', sel: new Set(), to: null, q: '' };
function openMover(to, keep) {
  MV.sel = keep ? keep.sel : new Set(); if (keep) MV.tab = keep.tab; else MV.q = ''; MV.to = to || (phases()[0] || {}).id;
  const all = () => liveSigns().filter(s => s.t);
  const phCount = l => { const m = new Map(); l.forEach(s => m.set(phOf(s), (m.get(phOf(s)) || 0) + 1)); const L = phases().map(x => x.id); return [...m].sort((a, b) => L.indexOf(a[0]) - L.indexOf(b[0])).map(([p, n]) => `<span title="${esc(phName(p))}">${n} in phase ${L.indexOf(p) + 1}</span>`).join(' · '); };
  const groups = () => {
    const L = all();
    if (MV.tab === 'type') return [...new Set(L.map(s => s.t))].map(typeOf).filter(Boolean).sort((a, b) => a.letter.localeCompare(b.letter)).map(t => ({ k: 't' + t.letter, name: pluralName(t.name), pre: tpillOf(t), l: L.filter(s => s.t === t.letter).sort(byCode) }));
    const ps = plansSorted(), out = [];
    ps.forEach(p => { zonesOn(p.id).forEach(z => { const l = L.filter(s => s.plan === p.id && inZone(s.x, s.y, z)).sort(byCode); if (l.length) out.push({ k: 'z' + z.id, name: esc(z.name || 'Zone'), sub: ps.length > 1 ? esc(p.name) : '', l }); }); });
    const loose = L.filter(s => !zoneOf(s)).sort(byCode); if (loose.length) out.push({ k: 'z-', name: 'Not in a zone', l: loose });
    return out; };
  const tri = l => { const n = l.filter(s => MV.sel.has(s.id)).length; return n === 0 ? '' : n === l.length ? 'on' : 'part'; };
  const draw = () => {
    const G = groups(); const q = MV.q.trim().toLowerCase();
    const sRow = s => `<label class="mvs${MV.sel.has(s.id) ? ' on' : ''}"><input type="checkbox" data-mvs="${s.id}"${MV.sel.has(s.id) ? ' checked' : ''}><span class="cd mono">${esc(code(s))}</span><span class="nm">${esc(s.what || 'No name yet')}</span><span class="ph">${esc(phNum(phOf(s)))}</span></label>`;
    const body = MV.tab === 'sign'
      ? G.map(g => { const l = q ? g.l.filter(s => (code(s) + ' ' + (s.what || '')).toLowerCase().includes(q)) : g.l; return l.length ? `<div class="mvgh">${g.name}${g.sub ? ` <small>${g.sub}</small>` : ''}</div>${l.map(sRow).join('')}` : ''; }).join('') || '<p class="mvnone">No signs match.</p>'
      : G.map(g => { const t = tri(g.l); return `<label class="mvg ${t}"><input type="checkbox" data-mvg="${g.k}"${t === 'on' ? ' checked' : ''}><span class="nm">${g.pre || ''}<b>${g.name}</b>${g.sub ? `<small>${g.sub}</small>` : ''}</span><span class="n mono">${g.l.length}</span><span class="ph">${phCount(g.l)}</span></label>`; }).join('') || `<p class="mvnone">${MV.tab === 'zone' ? 'No zones on the plans yet. Draw zones on the Plan page, or pick signs one by one.' : 'No sign types yet.'}</p>`;
    const n = MV.sel.size; const toN = phName(MV.to);
    el.innerHTML = `<button class="mx" data-close aria-label="Close"><svg viewBox="0 0 16 16" width="16" height="16"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" stroke-width="2" fill="none"/></svg></button><h2>Move signs to a phase</h2><p class="mvlead">Pick a whole zone, a whole sign type, or single signs. Then choose the phase they go to.</p>
      <div class="mvtabs seg">${[['zone', 'By zone'], ['type', 'By sign type'], ['sign', 'Pick signs']].map(([k, l]) => `<button class="${MV.tab === k ? 'on' : ''}" data-mvtab="${k}">${l}</button>`).join('')}</div>
      ${MV.tab === 'sign' ? `<input class="fld mvq" id="mvq" placeholder="Find a sign by code or name, eg. M12 or toilets" value="${esc(MV.q)}">` : ''}
      <div class="mvl">${body}</div>
      <div class="mfoot mvfoot"><span class="mvn">${n ? `<b>${nOf(n, 'sign')}</b> picked <button class="tlink mid" id="mvclr">Clear</button>` : '<span class="mid">Nothing picked yet</span>'}</span>
        <label class="mvto"><span>Move to</span><select class="rsrc" id="mvto">${phases().map((p, i) => `<option value="${p.id}"${p.id === MV.to ? ' selected' : ''}>${esc(phNum(p.id))}</option>`).join('')}<option value="+">New phase…</option></select></label>
        <button class="btn" data-close>Cancel</button><button class="btn pri" id="mvgo"${n ? '' : ' disabled'}>Move ${n ? nOf(n, 'sign') : ''}</button></div>`;
    bind(); };
  const { el, close } = modal('', { wide: true }); el.classList.add('mover');
  const bind = () => {
    $$('.mvg.part input', el).forEach(i => { i.indeterminate = true; });
    $$('[data-mvtab]', el).forEach(b => b.onclick = () => { MV.tab = b.dataset.mvtab; draw(); });
    $$('[data-mvg]', el).forEach(i => i.onchange = () => { const g = groups().find(x => x.k === i.dataset.mvg); const on = tri(g.l) !== 'on'; g.l.forEach(s => on ? MV.sel.add(s.id) : MV.sel.delete(s.id)); draw(); });
    $$('[data-mvs]', el).forEach(i => i.onchange = () => { i.checked ? MV.sel.add(i.dataset.mvs) : MV.sel.delete(i.dataset.mvs); draw(); });
    const q = $('#mvq', el); if (q) { q.oninput = () => { MV.q = q.value; const p = q.selectionStart; draw(); const q2 = $('#mvq', el); q2.focus(); q2.setSelectionRange(p, p); }; q.onkeydown = e => e.stopPropagation(); }
    { const c = $('#mvclr', el); if (c) c.onclick = e => { e.preventDefault(); MV.sel.clear(); draw(); }; }
    $('#mvto', el).onchange = async e => { if (e.target.value === '+') { const keep = { sel: new Set(MV.sel), tab: MV.tab }, was = MV.to; const id = await newPhase(); openMover(id || was, keep); return; } MV.to = e.target.value; };
    $('#mvgo', el).onclick = () => { const ids = [...MV.sel]; if (!ids.length) return; close(); movePhase(ids, MV.to); };
  };
  draw();
}

/* work a phase's dates back from the opening (Vic, Dec 23): installed a set time before it, and with the sign writer
   for long enough before that. Both are asked each time, as every job and sign writer differs */
async function workBack(id) {
  const P = proj(); const p = phases().find(x => x.id === id); if (!p) return; const base = p.open || P.opening; if (!base) return;
  const v = await ask('Work back from the opening', [{ label: p.open ? 'Installed how many weeks before it opens (' + nzDate(p.open) + ')?' : 'Installed how many weeks before the opening?', value: String(p.wbI ?? 1), type: 'number' }, { label: 'How many weeks does the sign writer need?', value: String(p.wbS ?? 4), type: 'number' }], 'Set the dates');
  if (!v) return; const wi = Math.max(0, +v[0] || 0), ws = Math.max(0, +v[1] || 0);
  const iso = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const op = new Date(base + 'T00:00').getTime(); const due = op - wi * 7 * 864e5, art = due - ws * 7 * 864e5;
  savePhases(phases().map(x => x.id === id ? { ...x, due: iso(due), art: iso(art), wbI: wi, wbS: ws } : x));
  toast(`${p.name}: to the sign writer by ${nzDate(art)}, installed by ${nzDate(due)}.`, () => undo());
}
/* a phase with its number, eg. "2. Clubfit and glass", wherever a phase is picked or named (Vic, Dec 23) */
/* "1st phase: Clubfit and glass". The order spelled out, then the name; just "1st phase" when that's all the name says (Vic, Dec 23) */
const phNum = id => { const L = phases(); const i = Math.max(0, L.findIndex(p => p.id === id)); const o = ordPh(i + 1), nm = phName(L[i] ? L[i].id : id); return !nm || nm.toLowerCase() === o.toLowerCase() ? o : o + ': ' + nm; };
