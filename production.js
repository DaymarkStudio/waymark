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
const xsName = () => !XS ? '' : ' ' + [XS.t ? XS.t + ' ' + ((typeOf(XS.t) || {}).name || '') : '', XS.ph != null ? phName(XS.ph) : ''].filter(Boolean).join(' ').replace(/[^\w\- ]+/g, '').trim();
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
const countLine = l => { const by = st => l.filter(s => s.st === st).length; const q = l.reduce((a, s) => a + (s.qty || 1), 0); return [plural(l.length, 'sign'), q !== l.length ? q + ' to make' : '', ...STAT.map(st => by(st) ? `${by(st)} ${stLbl(st).toLowerCase()}` : '')].filter(Boolean).join(' · '); };
function renderProduction() {
  const main = $('#main'); const all = liveSigns().filter(s => s.t).sort(byCode);
  if (PR.ph !== 'all' && !phases().some(p => p.id === PR.ph)) PR.ph = 'all';
  const shown = all.filter(s => (PR.ph === 'all' || phOf(s) === PR.ph) && (!PR.st || s.st === PR.st));
  for (const id of [...PR.sel]) if (!shown.some(s => s.id === id)) PR.sel.delete(id);
  const phs = phases(); const scope = PR.ph === 'all' ? null : { ph: PR.ph };
  const chip = (k, l, n) => `<button class="${PR.ph === k ? 'on' : ''}" data-ph="${k}">${esc(l)} <span class="n">${n}</span></button>`;
  const row = s => { const z = zoneOf(s), alt = altOf(s); return `<div class="prrow ${PR.sel.has(s.id) ? 'sel' : ''}" data-row="${s.id}"><button class="ck ${PR.sel.has(s.id) ? 'on' : ''}" data-ck="${s.id}" aria-label="Select ${esc(code(s))}"></button><span class="cd">${esc(code(s))}</span><span class="cp">${esc(sTitle(s))}${alt ? `<em>${esc(alt.name)}</em>` : ''}${prodIssues(s).length || (!s.nc && !String(s.copy || '').trim()) ? flagMark(issues(s, true).filter(x => !/^Flagged/.test(x)).join(' · ')) : ''}</span><span class="pz"><span>${esc(planName(s.plan))}${z ? ' · ' + esc(z.name) : ''}</span>${toPlan(s.id)}</span><button class="stb" data-sph="${s.id}" data-opener>${esc(phName(phOf(s)))}</button><button class="stb" data-sst="${s.id}" data-opener>${sdot(s.st)}${esc(stLbl(s.st))}</button></div>`; };
  const rows = []; for (const t of typesSorted()) { const l = shown.filter(s => s.t === t.letter); if (!l.length) continue; const vs = [['', stdName(t)], ...(t.alts || []).map(a => [a.id, a.name])]; for (const [aid, an] of vs) { const m = l.filter(s => (s.alt || '') === aid); if (!m.length) continue; rows.push({ t, an, n: m.length, q: m.reduce((a, s) => a + (s.qty || 1), 0), ap: m.filter(s => s.st !== 'Draft').length, aw: m.filter(s => ['Artworked', 'Complete'].includes(s.st)).length, c: m.filter(s => s.st === 'Complete').length }); } }
  const qty = shown.reduce((a, s) => a + (s.qty || 1), 0); const byS = st => shown.filter(s => s.st === st).length;
  const groups = typesSorted().map(t => ({ t, l: shown.filter(s => s.t === t.letter) })).filter(g => g.l.length);
  main.innerHTML = `<div class="page"><div class="pwrap prwrap ${PR.sel.size ? "picking" : ""}">
    ${bigHead('Production', 'Detailed design and handover: missing specs, phases, artwork links and supplier exports.')}
    <div class="xtop"><button class="btn xbtn" id="xbtn" data-opener>Export${PR.ph !== 'all' ? ' ' + esc(phName(PR.ph)) : ''}<svg viewBox="0 0 12 12" width="12" height="12"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.8"/></svg></button>
</div>
    <section class="psec qsec"><div class="grp"><span>${PR.ph === 'all' ? 'Project quantities' : esc(phName(PR.ph)) + ' quantities'}</span></div>
      <div class="qrow qhead"><span>Type</span><span>Subtype</span><span class="r">Signs</span><span class="r">To make</span><span class="r">Approved by client</span><span class="r"><i class="stk"></i>Artworked</span><span class="r">Complete</span></div>
      ${rows.map(r => `<div class="qrow"><span><span class="pill sm"${pillSty(r.t)}>${esc(r.t.letter)}</span>${esc(pluralName(r.t.name))}</span><span>${esc(r.an)}</span><span class="r mono">${r.n}</span><span class="r mono b">${r.q}</span><span class="r mono">${r.ap}</span><span class="r mono">${r.aw}</span><span class="r mono">${r.c}</span></div>`).join('') || '<div class="empty">No signs to produce yet. Signs show here once they have a sign type.</div>'}
      ${rows.length ? `<div class="qrow qtot"><span>Total</span><span></span><span class="r mono">${shown.length}</span><span class="r mono b">${qty}</span><span class="r mono">${shown.length - byS('Draft')}</span><span class="r mono">${byS('Artworked') + byS('Complete')}</span><span class="r mono">${byS('Complete')}</span></div>` : ''}</section>
    <div class="phbar">${chip('all', 'All phases', all.length)}${phs.map(p => chip(p.id, p.name, all.filter(s => phOf(s) === p.id).length)).join('')}<button class="add" id="addph">+ Add phase</button>${PR.ph !== 'all' ? `<button class="add" id="phmenu" data-opener>Rename or remove</button>` : ''}
      <button class="add stsel ${PR.st ? 'on' : ''}" id="stsel" data-opener>${PR.st ? esc(stLbl(PR.st)) : 'All statuses'} <svg class="chev" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.7"/></svg></button></div>
    ${groups.map(({ t, l }) => `<section class="prsec${LCOLL.has('pr:' + t.letter) ? ' coll' : ''}"><div class="grp" data-gk="pr:${t.letter}">${GCHEV}<span>${esc(pluralName(t.name))}</span><small class="cl">${countLine(l)}</small>
        <span class="tacts">${t.artLink ? `<a href="${esc(safeUrl(t.artLink))}" target="_blank" rel="noopener">Artwork ↗</a><button data-ale="${esc(t.letter)}">Edit link</button>` : `<button class="addlink" data-ale="${esc(t.letter)}">+ Artwork link</button>`}<button data-tph="${esc(t.letter)}" data-opener>Phase <svg class="chev" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.7"/></svg></button><button data-tx="${esc(t.letter)}" data-opener>Export <svg class="chev" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.7"/></svg></button></span></div>
      ${l.map(row).join('')}</section>`).join('') || (all.length ? '<div class="sheet-empty"><h3>No signs match</h3><p>No signs in this phase have that status.</p></div>' : '')}
  </div></div>
  <div class="pbulk" ${PR.sel.size ? '' : 'hidden'}><span>${PR.sel.size} selected</span><button id="bph" data-opener>Move to phase <svg class="chev" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.7"/></svg></button><button id="bst" data-opener>Set status <svg class="chev" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.7"/></svg></button><button id="bplan">Show on plan</button><button id="bdel" class="del">Delete</button><button id="bclr" class="bx" aria-label="Clear selection" title="Clear selection"><svg viewBox="0 0 16 16" width="12" height="12"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" stroke-width="2" fill="none"/></svg></button></div>`;
  bindProduction(shown);
}
function phaseItems(apply, cur) {
  return [{ h: 'Phase' }, ...phases().map(p => ({ html: `<span class="gl"></span>${esc(p.name)}`, on: cur === p.id, act: () => apply(p.id) })), { sep: 1 }, { html: '<span class="gl">+</span>New phase', act: async () => { const id = await newPhase(); if (id) apply(id); } }];
}
async function newPhase() { const n = phases().length + 1; const v = await ask('New phase', [{ label: 'Name', value: ordPh(n), ph: 'eg. 2nd phase, Glass first, Supplier B' }], 'Add phase'); if (!v || !v[0]) return null; const id = uid('ph'); savePhases([...phases(), { id, name: v[0] }]); return id; }
function movePhase(ids, ph) { ids.forEach(id => { const s = S.signs.get(id); if (s && phOf(s) !== ph) patchSign(id, { ph }, 'Phase: ' + phName(phOf(s)) + ' → ' + phName(ph)); }); toast(plural(ids.length, 'sign') + ' moved to ' + phName(ph) + '.', () => undo()); if (S.stage === 'production') renderProduction(); else if (S.stage === 'plan') { if (typeof renderInsp === 'function') setTimeout(renderInsp, 40); } else if (typeof render === 'function') setTimeout(render, 40); }
/* phase menu for any group of signs: ticks the phase they all share */
const commonPhase = ids => { const p = [...new Set(ids.map(id => S.signs.get(id)).filter(Boolean).map(phOf))]; return p.length === 1 ? p[0] : null; };
const phaseMenuFor = ids => phaseItems(ph => movePhase(ids, ph), commonPhase(ids));
function setStatus(ids, st) { ids.forEach(id => { const s = S.signs.get(id); if (s && s.st !== st) patchSign(id, { st }, 'Status: ' + stLbl(s.st) + ' → ' + stLbl(st)); }); saved(); renderProduction(); }
function bindProduction(shown) {
  const main = $('#main');
  $('#xbtn', main).onclick = e => { e.stopPropagation(); exportMenu(e.currentTarget, PR.ph === 'all' ? null : { ph: PR.ph }, PR.ph === 'all' ? ['spec', 'types', 'schedule', 'plans', 'review', 'frames', 'csv', 'backup'] : ['spec', 'types', 'schedule', 'plans', 'review', 'frames', 'csv'], PR.ph === 'all' ? '' : 'Spec, schedule and CSV for ' + phName(PR.ph) + ' only'); };
  $$('[data-tx]', main).forEach(b => b.onclick = e => { e.stopPropagation(); const t = typeOf(b.dataset.tx); exportMenu(b, { t: t.letter, ph: PR.ph === 'all' ? null : PR.ph }, ['spec', 'schedule', 'csv'], t.letter + ' ' + t.name + (PR.ph === 'all' ? '' : ', ' + phName(PR.ph))); });
  $$('[data-ph]', main).forEach(b => b.onclick = () => { PR.ph = b.dataset.ph; PR.sel.clear(); renderProduction(); });
  $('#addph', main).onclick = async () => { const id = await newPhase(); if (id) { PR.ph = id; renderProduction(); } };
  const pm = $('#phmenu', main); if (pm) pm.onclick = e => { e.stopPropagation(); const p = phases().find(x => x.id === PR.ph); if (!p) return; menuAt(pm, [{ html: '<span class="gl"></span>Rename phase', act: async () => { const v = await ask('Rename phase', [{ label: 'Name', value: p.name }]); if (v && v[0]) { savePhases(phases().map(x => x.id === p.id ? { ...x, name: v[0] } : x)); renderProduction(); } } }, ...(phases().length > 1 ? [{ html: '<span class="gl"></span>Remove phase', danger: 1, act: async () => { const rest = phases().filter(x => x.id !== p.id); const to = rest[0]; const l = liveSigns().filter(s => phOf(s) === p.id); if (!await confirmBox('Remove ' + p.name + '?', l.length ? plural(l.length, 'sign') + ' in it move to ' + to.name + '. The signs stay.' : 'It has no signs in it.', 'Remove phase')) return; l.forEach(s => patchSign(s.id, { ph: to.id }, 'Phase: ' + p.name + ' removed, moved to ' + to.name)); savePhases(rest); PR.ph = 'all'; renderProduction(); } }] : [])]); };
  $('#stsel', main).onclick = e => { e.stopPropagation(); menuAt(e.currentTarget, [{ html: '<span class="gl"></span>All statuses', on: !PR.st, act: () => { PR.st = ''; renderProduction(); } }, { sep: 1 }, ...STAT.map(st => ({ html: `${sdot(st)}${stLbl(st)}`, on: PR.st === st, act: () => { PR.st = st; renderProduction(); } }))]); };
  $$('[data-tph]', main).forEach(b => b.onclick = e => { e.stopPropagation(); const ids = shown.filter(s => s.t === b.dataset.tph).map(s => s.id); menuAt(b, phaseItems(ph => movePhase(ids, ph), null)); });
  $$('[data-sph]', main).forEach(b => b.onclick = e => { e.stopPropagation(); const s = S.signs.get(b.dataset.sph); menuAt(b, phaseItems(ph => movePhase([s.id], ph), phOf(s))); });
  $$('[data-sst]', main).forEach(b => b.onclick = e => { e.stopPropagation(); const s = S.signs.get(b.dataset.sst); menuAt(b, [{ h: 'Status' }, ...STAT.map(st => ({ html: `${sdot(st)}${stLbl(st)}`, on: s.st === st, act: () => setStatus([s.id], st) }))]); });
  $$('[data-ale]', main).forEach(b => b.onclick = async e => { e.stopPropagation(); const t = typeOf(b.dataset.ale); const v = await ask('Artwork link for ' + t.name, [{ label: 'Dropbox folder for this sign type. Keep all its artwork in this one folder for the manufacturer.', value: t.artLink || '', ph: 'https://www.dropbox.com/…' }], 'Save link'); if (!v) return; put('types', { ...typeOf(t.letter), artLink: v[0] }); saved(); renderProduction(); });
  const order = typesSorted().flatMap(t => shown.filter(s => s.t === t.letter).map(s => s.id)); bindRowSelect(main, PR.sel, order, renderProduction, showSignOnPlan);
  $$('[data-al]', main).forEach(i => { i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); }; i.onchange = () => { const t = typeOf(i.dataset.al); if (!t) return; put('types', { ...t, artLink: i.value.trim() }); saved(); renderProduction(); }; });
  const bb = $('.pbulk'); if (bb && PR.sel.size) { const ids = [...PR.sel];
    $('#bph').onclick = e => { e.stopPropagation(); menuAt(e.currentTarget, phaseItems(ph => { PR.sel.clear(); movePhase(ids, ph); }, null), true); };
    $('#bst').onclick = e => { e.stopPropagation(); menuAt(e.currentTarget, [{ h: 'Status' }, ...STAT.map(st => ({ html: `${sdot(st)}${stLbl(st)}`, act: () => { PR.sel.clear(); setStatus(ids, st); } }))], true); };
    $('#bclr').onclick = () => { PR.sel.clear(); renderProduction(); }; $('#bplan').onclick = () => showSignsOnPlan(ids); $('#bdel').onclick = () => { PR.sel.clear(); delSigns(ids, renderProduction); }; }
}

/* ---------- exports ---------- */
const jsPDFCtor = () => window.jspdf && window.jspdf.jsPDF;
const INK = [35, 31, 32], RED = [230, 38, 38];
function needPdf() { if (!jsPDFCtor()) { toast('The PDF library did not load. Check your connection and reload.'); return false; } return true; }
/* file names: JOBCODE_ProjectName_DocumentName_R1. R goes up each time that document is exported after something in the project changed */
const camelW = t => String(t || '').replace(/[^\w\s-]+/g, '').split(/[\s_-]+/).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join('');
function projPrint() { const all = [S.signs, S.types, S.plans, S.marks].map(m => [...m.values()].map(x => JSON.stringify({ ...x, hist: undefined })).sort().join('|')).join('#'); let h = 5381; for (let i = 0; i < all.length; i++) h = ((h << 5) + h + all.charCodeAt(i)) | 0; return String(h >>> 0); }
let PENDX = null;
function xFile(doc, ext) {
  const p = proj(); const sc = !XS ? '' : [XS.t ? XS.t + '-' + camelW(pluralName((typeOf(XS.t) || {}).name || '')) : '', XS.ph != null ? camelW(phName(XS.ph)) : ''].filter(Boolean).join('-');
  const key = camelW(doc) + (sc ? '-' + sc : ''); const fp = projPrint(); const was = (p.xrev || {})[key]; const n = !was ? 1 : was.fp === fp ? was.n : was.n + 1;
  PENDX = { key, n, fp };
  return [String(p.jobCode || '').replace(/[^\w-]+/g, ''), camelW(p.name || 'Project'), key, 'R' + n].filter(Boolean).join('_') + '.' + ext;
}
function commitX() { const x = PENDX; PENDX = null; if (!x) return; const p = proj(); putProject({ ...p, xrev: { ...(p.xrev || {}), [x.key]: { n: x.n, fp: x.fp, at: now() } } }); }
const fileBase = () => { const p = proj(); return ((p.jobCode ? p.jobCode + ' ' : '') + (p.name || 'Project')).replace(/[^\w\- ]+/g, '').trim(); };
const dirWords = d => dirsOf(d).map(x => ({ n: 'up', ne: 'up right', e: 'right', se: 'down right', s: 'down', sw: 'down left', w: 'left', nw: 'up left' })[x]).join(', ');
function exportCSV() {
  const keys = new Set(); const rows = liveSigns().filter(inXS).sort(byCode).map(s => { const sp = effSpec(s); Object.keys(sp).forEach(k => keys.add(k)); return { s, sp }; });
  const K = [...keys]; const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const head = ['Code', 'Name', 'Subtype', 'Copy', 'Side B copy', 'Translation language', 'Translation', 'Graphics', 'Zone', 'Plan', 'Status', 'Phase', 'Type', 'Artwork link', 'Icon', 'Arrows', 'Height AFFL mm', 'Flagged', 'Note', ...K];
  const out = [head.map(q).join(',')].concat(rows.map(({ s, sp }) => [code(s), s.what || '', s.t ? (altOf(s) || {}).name || stdName(typeOf(s.t)) : '', s.nc ? 'No copy required' : s.copy, s.copyB, s.trLang || '', s.tr || '', s.gfx || '', (zoneOf(s) || {}).name || '', planName(s.plan), stLbl(s.st), phName(phOf(s)), (typeOf(s.t) || {}).name || 'Marked location', (typeOf(s.t) || {}).artLink || '', s.icon ? ICONS[s.icon][0] : '', dirWords(s.dir), s.h || '', s.f ? 'Yes' : '', s.note, ...K.map(k => sp[k] || '')].map(q).join(',')));
  saveFile(xFile('Sign data', 'csv'), new Blob(['﻿' + out.join('\n')], { type: 'text/csv' }));
}
async function assetImage(id, max = 1400) { try { const b = await (await fetch(blobUrl(id))).blob(); const bmp = await createImageBitmap(b); const s = Math.min(1, max / Math.max(bmp.width, bmp.height)); const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); return { data: c.toDataURL('image/jpeg', .86), w: c.width, h: c.height }; } catch (e) { return null; } }
function fitImg(doc, im, x, y, w, h) { const s = Math.min(w / im.w, h / im.h); doc.addImage(im.data, 'JPEG', x + (w - im.w * s) / 2, y + (h - im.h * s) / 2, im.w * s, im.h * s); }
