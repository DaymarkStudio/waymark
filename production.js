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
  return [{ h: 'Phase' }, ...phases().map(p => ({ html: `<span class="gl"></span>${esc(p.name)}`, on: cur === p.id, act: () => apply(p.id) })), { sep: 1 }, { html: '<span class="gl">+</span>New phase', act: async () => { const id = await newPhase(); if (id) apply(id); } }];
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
