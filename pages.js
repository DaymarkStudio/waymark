/* Schedule, Review and Production: full pages in the same frame as the plan.
   A bar of views top left, a search or action pill top right, one sheet below, and the sign card on the right. */
const PG = { sel: new Set() };            // ticked rows (several), separate from the open card
const SCHF = { q: '', grp: 'type', st: '', plan: '', zone: '', so: false, _t: 0 };
const RVF = { f: 'all' };
const ARR = '<svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M1.5 6h8.5M6.5 2.5 10 6l-3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>';
const FLAGF = '<svg class="fli" viewBox="0 0 16 16" width="10" height="10" aria-hidden="true"><path d="M3.5 14.5V2" stroke="currentColor" stroke-width="1.6"/><path d="M3.5 2.5h8.5l-2 3 2 3H3.5z" fill="currentColor"/></svg>';
const qtyOf = s => Math.max(+s.qty || 1, 1 + (s.more || []).length);
const nOf = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');

/* ---------- the frame ---------- */
function pageFrame() {
  const main = $('#main'); let V = main.querySelector(':scope > .wk');
  if (!V || V.dataset.st !== S.stage) {
    main.innerHTML = `<section class="view wk on" data-st="${S.stage}"><div class="float pbar"></div><div class="float pright"></div><div class="float psheet pwrap"></div><aside class="float" id="insp" aria-label="Sign details"></aside><div class="float" id="bulk"></div></section>`;
    V = main.querySelector('.wk');
    V.addEventListener('click', e => {
      const g = e.target.closest('[data-goto]'); if (g) { if (g.dataset.type) SYS.sel = (typeOf(g.dataset.type) || {}).id; setStage(g.dataset.goto); return; }
      const sp = e.target.closest('[data-showplan]'); if (sp) { showSignOnPlan(sp.dataset.showplan); }
    });
    P.tool = 'select';
  }
  for (const id of [...PG.sel]) { const s = S.signs.get(id); if (!s || s.del) PG.sel.delete(id); }
  for (const id of [...P.sel]) { const s = S.signs.get(id); if (!s || s.del) P.sel.delete(id); }
  V._B = V._B || $('.pbar', V); V._R = V._R || $('.pright', V);
  return { V, B: V._B, R: V._R, E: $('.psheet', V) };
}
function pageNarrow(open) { const E = $('#main .psheet'); if (E) E.classList.toggle('narrow', !!open); }
const cardId = () => P.sel.size === 1 ? [...P.sel][0] : null;
function keepScroll(E, fn) { const y = E.scrollTop; fn(); E.scrollTop = y; }
function barHTML(items) { const gs = [[]]; items.forEach(x => x === '|' ? gs.push([]) : gs[gs.length - 1].push(x)); return gs.filter(g => g.length).map(g => '<div class="tg">' + g.map(x => `<button ${x.a || ''} class="${x.on ? 'on' : ''}">${x.l}${x.n != null ? `<kbd>${x.n}</kbd>` : ''}</button>`).join('') + '</div>').join(''); }
/* a filter in a column heading: label, chevron, and the chosen value as a pill */
const hf = (label, id, val) => `<button class="hf${val ? ' on' : ''}" id="${id}" data-opener>${label}${val ? `<b>${esc(val)}</b>` : ''}${CHEV}</button>`;
const pfoot = (n, of, id) => `<div class="pfoot">Showing ${n} of ${of} · <button class="tlink r" id="${id}">Clear filters</button></div>`;
function phead(title, n, intro, right = '') { return `<div class="psh">${aboutBtn(helpKey())}<div><h1>${title}${n != null ? `<sup>${n}</sup>` : ''}</h1>${intro ? `<p>${intro}</p>` : ''}</div><div class="psa">${right}</div></div>`; }
/* review groups: each sign type, then unassigned locations last (the client can help say what goes there) */
const revGroups = ss => [...typesSorted().map(t => ({ t, g: ss.filter(s => s.t === t.letter) })), { t: null, g: ss.filter(s => !s.t) }].filter(x => x.g.length);
/* a foldable group: the heading folds its rows away (state shared with the plan list's helpers in core.js) */
function gsec(k, head, rows) { const h = head.replace(/^<div class="([^"]*)"/, (m, c) => `<div class="${c}" data-gk="${esc(k)}"`).replace('>', '>' + GCHEV); return `<section class="prsec gsec${LCOLL.has(k) ? ' coll' : ''}">${h}${rows}</section>`; }
function grpHead(t, ss, right = '') { const q = ss.reduce((n, x) => n + qtyOf(x), 0); return `<div class="pgh" data-drop="${t ? esc(t.letter) : ''}">${t ? tpillOf(t) : '<span class="tp un">·</span>'}<span>${t ? esc(pluralName(t.name)) : 'Marked locations'}</span><sup>${q}</sup><div class="r">${right}</div></div>`; }
function zoneHead(name, ss) { return `<div class="pgh z"><span>${esc(name)}</span><sup>${ss.reduce((n, x) => n + qtyOf(x), 0)}</sup></div>`; }
const stBtn = s => `<button class="cellb" data-stm="${s.id}" data-tip="Where this sign is up to. Click to change">${sdot(s.st)}${esc(stLbl(s.st || 'Draft'))}${CHEV}</button>`;
function nameCell(s, extra = '', mid = '') {
  /* name and copy are separate columns (Vic, Dec 13): Code, Name, Copy, Subtype, Zone, then the page's own columns */
  /* graphics only (Vic, Dec 13): the graphics lead, "No copy required" sits under them, quieter */
  if (s.nc && s.gfx) return nameCell0(s, extra, mid, `<span class="ln">Graphics: ${esc(s.gfx)}</span>` + (s.tr ? `<span class="gx tr">${esc(s.trLang ? s.trLang + ': ' : '')}${esc(String(s.tr).replace(/\n+/g, ' / '))}</span>` : '') + '<span class="gx">No copy required</span>');
  return nameCell0(s, extra, mid, null);
}
const noteTxt = s => { const n = String(s.note || '').trim(); return n && !s.f ? `<span class="nt" title="${esc(n)}">${esc(n.replace(/\s*\n+\s*/g, ' · '))}</span>` : ''; };
function nameCell0(s, extra, mid, cpo) {
  const nm = s.what || ''; const lines = String(s.copy || '').split(/\n+/).map(x => x.trim()).filter(Boolean);
  const gx = (s.tr ? `<span class="gx tr">${esc(s.trLang ? s.trLang + ': ' : '')}${esc(String(s.tr).replace(/\n+/g, ' / '))}</span>` : '') + (s.gfx ? `<span class="gx">Graphics: ${esc(s.gfx)}</span>` : '');
  const cp = cpo ?? (s.nc ? '<span class="na">No copy required</span>' : lines.length ? lines.map(l => `<span class="ln">${esc(l)}</span>`).join('') : s.gfx ? '' : s.t ? '<span class="fx">No copy yet</span>' : '<span class="na">No copy yet</span>') + gx;
  return `<div class="nm"><div class="t${nm ? '' : ' none'}"><i class="lic">${s.icon && ICONS[s.icon] ? ico(s.icon, 14) : ''}</i><span class="ie" data-ie="what" data-sid="${s.id}" title="Click to edit">${esc(nm || (s.t ? 'No name yet' : 'Not described yet'))}</span>${linkedOf(s).length ? `<i class="lkn" title="${linkedOf(s).length + 1} of the same sign: ${[s, ...linkedOf(s)].map(o => esc(code(o))).join(', ')}">${linkedOf(s).length + 1}</i>` : ''}</div>${s.f ? `<div class="fl">${FLAGF}${esc(s.note || 'Flagged, no note yet')}</div>` : ''}${noteTxt(s)}${extra}</div>${mid}<div class="cpy" data-cp="${s.id}" title="Click to edit the copy">${cp}</div>`;
}
const chk = s => `<label class="ck" title="Select"><input type="checkbox" data-ck="${s.id}" ${PG.sel.has(s.id) ? 'checked' : ''}></label>`;
const rowCls = s => `prw${cardId() === s.id ? ' on' : ''}${s.f ? ' flg' : ''}${PG.sel.has(s.id) ? ' pk' : ''}`;
const altName = s => { const a = altOf(s); return a ? a.name : (s.t ? stdName(typeOf(s.t)) : ''); };
const zoneTxt = s => { const z = zoneOf(s); const multi = plansSorted().length > 1; return (z ? esc(z.name) : '<span class="na">Not in a zone</span>') + (multi ? `<small class="pl">${esc(planName(s.plan))}</small>` : ''); };

/* Shift-click selects every row between the last clicked row and this one, in the order shown (like Finder) */
function rangeIds(root, sel, key, a, b) { const ids = $$(sel, root).map(r => r.dataset[key]).filter(Boolean); const i = ids.indexOf(a), j = ids.indexOf(b); if (i < 0 || j < 0) return null; return ids.slice(Math.min(i, j), Math.max(i, j) + 1); }
/* type a sign's copy straight into its Copy cell; saves when you click away (Cmd Enter saves, Esc cancels) */
function bindCopyCells(E) {
  $$('.cpy[data-cp]', E).forEach(c => {
    c.ondblclick = e => e.stopPropagation();
    c.onclick = e => { e.stopPropagation(); if (c.querySelector('textarea')) return; const s = S.signs.get(c.dataset.cp); if (!s) return;
      const ta = document.createElement('textarea'); ta.className = 'cpe'; ta.value = s.copy || ''; ta.placeholder = 'What the sign says, line by line as it reads on the sign'; const fit = () => { ta.rows = Math.max(2, ta.value.split('\n').length); }; fit();
      c.innerHTML = ''; c.appendChild(ta); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); let done = false;
      const fin = keep => { if (done) return; done = true; const v = ta.value.replace(/\s+$/, ''); if (keep && v !== (s.copy || '')) patchSign(s.id, v ? { copy: v, nc: 0 } : { copy: '' }, 'Copy edited'); else render(); };
      ta.oninput = fit; ta.onclick = ev => ev.stopPropagation(); ta.onblur = () => fin(true);
      ta.onkeydown = ev => { ev.stopPropagation(); if (ev.key === 'Escape') fin(false); if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey)) ta.blur(); }; };
  });
}
/* inline editing in the tables (Vic, Dec 13): click a name or height to change it in place. Enter or click away saves, Esc cancels */
document.addEventListener('click', e => {
  const c = e.target.closest && e.target.closest('.psheet .ie[data-ie]'); if (!c || c.querySelector('input')) return; e.stopPropagation(); e.preventDefault();
  const s = S.signs.get(c.dataset.sid); if (!s) return; const k = c.dataset.ie; const num = k === 'h';
  const i = document.createElement('input'); i.className = 'iein' + (num ? ' mono' : ''); i.value = s[k] || ''; i.placeholder = num ? 'eg. 1600' : k === 'snag' ? 'What needs fixing on site' : 'Sign name'; if (num) { i.inputMode = 'numeric'; i.size = 6; }
  c.innerHTML = ''; c.appendChild(i); if (num) c.insertAdjacentHTML('beforeend', '<i>mm</i>'); i.focus(); i.select();
  let done = false; const fin = save => { if (done) return; done = true; if (save) { let v = i.value.trim(); if (num) v = v.replace(/\s*mm$/i, '') ? parseInt(v, 10) || '' : ''; if (String(v) !== String(s[k] || '')) { if (k === 'snag') patchSign(s.id, v ? { snag: v, f: 1, fsnag: 1 } : { snag: '', ...(s.fsnag ? { f: 0, fsnag: 0 } : {}) }, v ? 'Snag: ' + v : 'Snag cleared'); else patchSign(s.id, { [k]: v }, (num ? 'Height' : 'Name') + ' changed'); } } render(); };
  i.onkeydown = ev => { ev.stopPropagation(); if (ev.key === 'Enter') { ev.preventDefault(); fin(true); } if (ev.key === 'Escape') fin(false); };
  i.onblur = () => fin(true); i.onclick = ev => ev.stopPropagation();
}, true);
/* every "Needs …" is a link to the place you fill it in (Vic, Dec 13) */
const FIXSEL = { 'Size': '[data-tk="w"]', 'Components': '.cblks', 'Mounting method': '[data-tk="mount"]', 'Illumination': '[data-tk="illum"]' };
const fixLinks = (t, gp) => gp.map(x => `<button class="fixl" data-fix="${esc(t.letter)}|${esc(x)}">${esc(x.toLowerCase())}</button>`).join(', ');
function goFix(L, what) {
  const t = typeOf(L); if (!t) return; if (what === 'Illumination') put('types', { ...t, secs: [...new Set([...(t.secs || []), 'lit'])] });
  const go = () => { const el = $(FIXSEL[what] || '.tspec'); if (!el) return; el.scrollIntoView({ block: 'center', behavior: 'smooth' }); const f = el.matches('input,textarea') ? el : el.querySelector('input,button.mchip'); if (f) setTimeout(() => f.focus({ preventScroll: true }), 300); const h = el.closest('.cblks,.mxr,.dims') || el; h.classList.add('fixhl'); setTimeout(() => h.classList.remove('fixhl'), 1800); };
  if (S.stage === 'types' && SYS.sel === t.id) return go(); SYS.sel = t.id; TEDIT.alt = null; setStage('types'); setTimeout(go, 160);
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-fix],[data-fixh]'); if (!b) return; e.stopPropagation(); e.preventDefault();
  if (b.dataset.fixh) { const c = $(`.ie[data-ie="h"][data-sid="${b.dataset.fixh}"]`); if (c) c.click(); else { P.sel = new Set([b.dataset.fixh]); render(); } return; }
  const [L, w] = b.dataset.fix.split('|'); goFix(L, w);
}, true);
function bindRows(E, rerender) {
  bindCopyCells(E);
  /* a clear button on each sign row that opens its card. Clicking the row still works too (Vic, Dec 22) */
  $$('.prw[data-id]', E).forEach(r => { if (r.querySelector(':scope>.opc')) return; const on = cardId() === r.dataset.id; const b = document.createElement('button'); b.className = 'opc' + (on ? ' on' : ''); b.type = 'button'; b.dataset.tip = on ? 'Close the sign card' : 'Open the sign card'; b.setAttribute('aria-label', b.dataset.tip);
    b.innerHTML = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><rect x="1.75" y="2.75" width="12.5" height="10.5" rx="1" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M9.5 3v10" stroke="currentColor" stroke-width="1.4"/><path class="f" d="M9.5 3h4.25v10H9.5z" fill="currentColor"/></svg>';
    b.onclick = e => { e.stopPropagation(); const id = r.dataset.id; PG.anchor = id; P.sel = cardId() === id ? new Set() : new Set([id]); P.spk = null; rerender(); }; r.appendChild(b); });
  $$('.prw', E).forEach(r => {
    r.onmousedown = e => { if (e.shiftKey) e.preventDefault(); };
    r.onclick = e => {
      if (e.target.closest('button,input,label,a,textarea,[contenteditable],.ie')) return; const id = r.dataset.id;
      if (e.shiftKey && PG.anchor) { const ids = rangeIds(E, '.prw', 'id', PG.anchor, id); if (ids) { if (!(e.metaKey || e.ctrlKey)) PG.sel.clear(); ids.forEach(x => PG.sel.add(x)); return rerender(); } }
      if (e.shiftKey || e.metaKey || e.ctrlKey) { PG.sel.has(id) ? PG.sel.delete(id) : PG.sel.add(id); PG.anchor = id; return rerender(); }
      PG.anchor = id; P.sel = cardId() === id ? new Set() : new Set([id]); P.spk = null; rerender();
    };
    r.ondblclick = e => { if (e.target.closest('button,input,label,a,textarea')) return; showSignOnPlan(r.dataset.id); };
  });
  $$('[data-ck]', E).forEach(c => { c.onclick = e => { c._sh = e.shiftKey; }; c.onchange = () => { const id = c.dataset.ck; const ids = c._sh && PG.anchor ? rangeIds(E, '.prw', 'id', PG.anchor, id) : null; (ids || [id]).forEach(x => c.checked ? PG.sel.add(x) : PG.sel.delete(x)); PG.anchor = id; rerender(); }; });
  $$('[data-go]', E).forEach(b => b.onclick = e => { e.stopPropagation(); showSignOnPlan(b.dataset.go); });
  $$('[data-phm]', E).forEach(b => b.onclick = e => { e.stopPropagation(); menuAt(b, phaseMenuFor([b.dataset.phm])); });
  $$('[data-stm]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const s = S.signs.get(b.dataset.stm); menuAt(b, [{ h: 'Status' }, ...STAT.map(st => ({ html: `${sdot(st)}${stLbl(st)}`, on: s.st === st, act: () => { patchSign(s.id, { st }, 'Status: ' + stLbl(s.st) + ' → ' + stLbl(st)); saved(); } }))]); });
  $$('[data-phm]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const s = S.signs.get(b.dataset.phm); menuAt(b, phaseItems(ph => movePhase([s.id], ph), phOf(s))); });
}
function renderBulk(kind) {
  const B = $('#bulk'); if (!B) return; const ids = [...PG.sel]; if (!ids.length) { B.classList.remove('on'); B.innerHTML = ''; return; }
  B.innerHTML = `<span class="bn">${ids.length} selected</span><button id="bst" data-opener>Status${CHEV}</button>${kind === 'schedule' ? `<button id="bty" data-opener>Type${CHEV}</button>` : ''}<button id="bph" data-opener>Phase${CHEV}</button><button id="bplan">Show on plan</button><button id="bdel" class="rd">Delete</button><button id="bx" class="x" title="Clear selection (Esc)" aria-label="Clear selection">×</button>`;
  B.classList.add('on');
  $('#bst').onclick = e => { e.stopPropagation(); menuAt(e.currentTarget, [{ h: 'Set status' }, ...STAT.map(st => ({ html: `${sdot(st)}${stLbl(st)}`, act: () => { const old = ids.map(id => S.signs.get(id)); ids.forEach(id => { const s = S.signs.get(id); if (s.st !== st) patchSign(id, { st }, 'Status: ' + stLbl(s.st) + ' → ' + stLbl(st)); }); toast(nOf(ids.length, 'sign') + ' set to ' + stLbl(st) + '.', () => undo()); } }))], true); };
  const bt = $('#bty'); if (bt) bt.onclick = e => { e.stopPropagation(); menuAt(e.currentTarget, typeItems(null, (L, a) => { PG.sel.clear(); applyType(ids, L, a); }), true); };
  $('#bph').onclick = e => { e.stopPropagation(); menuAt(e.currentTarget, phaseItems(ph => movePhase(ids, ph), null), true); };
  $('#bplan').onclick = () => showSignsOnPlan(ids);
  $('#bdel').onclick = () => { PG.sel.clear(); if (ids.includes(cardId())) P.sel = new Set(); delSigns(ids, render); };
  $('#bx').onclick = () => { PG.sel.clear(); render(); };
}
document.addEventListener('keydown', e => {
  if (!S.pid || S.client || S.stage === 'plan' || e.target.closest('input,textarea,[contenteditable]') || !$('#modal').hidden || $('.menu,.pop')) return;
  if (e.key === 'Escape') { if (PG.sel.size) { PG.sel.clear(); render(); e.preventDefault(); e.stopImmediatePropagation(); } else if (P.sel.size) { P.sel = new Set(); render(); e.preventDefault(); e.stopImmediatePropagation(); } }
}, true);
function pageEnd(kind) { pageFilters(kind); autoAbout(); renderInsp(); pageNarrow(!!inspSign()); renderBulk(kind); }
/* filters sit inside the sheet, on the line between the page header and the column headings (Vic, Dec 13).
   The bar and search keep their own elements (and listeners); they are moved into a .pfilt row after each render. */
function pageFilters(kind) {
  const V = $('#main > .wk'); if (!V) return; const E = $('.psheet', V), B = V._B || $('.pbar', V), R = V._R || $('.pright', V); if (!E || !B) return;
  if (!['schedule', 'review', 'production'].includes(kind)) return;
  V.classList.add('infilt'); B.innerHTML = ''; B.style.display = 'none';
  const old = $(':scope > .pfilt', E); if (old) old.remove();
  if (!R) return;
  if (R.querySelector('.plink')) { const psa = $('.psh .psa', E); if (psa) { psa.prepend(R); R.classList.add('inhead'); } return; }
  R.classList.remove('inhead');
  const slot = $('.pch .hsr', E), open = R.querySelector('#sq') && (SCHF.so || SCHF.q);
  if (slot && open) { slot.appendChild(R); R.style.display = ''; if (Date.now() - SCHF._t < 1500) { const q = $('#sq', R); q.focus(); const n = q.value.length; q.setSelectionRange(n, n); } }
  else { R.style.display = 'none'; V.appendChild(R); }
}

/* ---------- Index (was Schedule; renamed Dec 13, the stage key stays 'schedule') ---------- */
function renderSchedule() {
  const { B, R, E } = pageFrame(); const all = liveSigns(); const nf = all.filter(toResolve);
  if (SCH.sub === 'index') SCH.sub = 'all'; if (!['all', 'bad', 'own'].includes(SCH.sub)) SCH.sub = 'all';
  const sub = SCH.sub; const plans = plansSorted();
  if (SCHF.plan && !S.plans.has(SCHF.plan)) SCHF.plan = '';
  R.style.display = ''; R.className = 'float pright';
  if (!R.querySelector('#sq')) {
    R.innerHTML = `<svg width="13" height="13" viewBox="0 0 13 13" aria-hidden="true"><circle cx="5.5" cy="5.5" r="4.3" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M8.7 8.7 12 12" stroke="currentColor" stroke-width="1.2"/></svg><input id="sq" placeholder="Find a sign, copy or zone" autocomplete="off" aria-label="Find a sign"><button id="sqx" class="x" aria-label="Clear search" hidden>×</button>`;
    const q = $('#sq', R); q.value = SCHF.q; q.oninput = () => { SCHF.q = q.value; SCHF._t = Date.now(); drawSchedule(); }; q.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') { q.value = ''; SCHF.q = ''; SCHF.so = false; SCHF._t = 0; q.blur(); drawSchedule(); } }; q.onblur = () => { setTimeout(() => { if (!q.value && SCHF.so && document.activeElement !== q && Date.now() - SCHF._t > 400) { SCHF.so = false; drawSchedule(); } }, 150); };
    $('#sqx', R).onclick = () => { q.value = ''; SCHF.q = ''; SCHF._t = Date.now(); drawSchedule(); };
  }
  drawSchedule();
}
function drawSchedule() {
  const E = $('#main .psheet'); if (!E) return; const all = liveSigns(); const nf = all.filter(toResolve); const sub = SCH.sub;
  const sqx = $('#sqx'); if (sqx) sqx.hidden = !SCHF.q;
  const qq = SCHF.q.trim().toLowerCase();
  const match = s => (sub !== 'own' || isOwn(s)) && (!SCHF.st || s.st === SCHF.st) && (!SCHF.plan || s.plan === SCHF.plan) && (!SCHF.zone || (zoneOf(s) || {}).id === SCHF.zone) && (!qq || [code(s), s.what, s.copy, s.copyB, s.tr, s.gfx, s.note, (typeOf(s.t) || {}).name, altName(s), (zoneOf(s) || {}).name, planName(s.plan)].join(' ').toLowerCase().includes(qq));
  const byZ = SCHF.grp === 'zone' || SCHF.grp === 'phase' || sub === 'bad';
  const row = (s, extra = '') => `<div class="${rowCls(s)} ixp" data-id="${s.id}">${chk(s)}<span class="cd">${esc(code(s))}${isOwn(s) ? OWNI : ''}</span>${nameCell(s, extra, `<span class="ty">${byZ ? (s.t ? tpillOf(typeOf(s.t)) + ' ' + esc(altName(s)) : '<i>Marked location</i>') : esc(altName(s))}</span>`)}<span class="zn">${zoneTxt(s)}</span>${s.t ? `<button class="cellb phb" data-phm="${s.id}" data-opener title="Change the phase">${esc(phName(phOf(s)))}${CHEV}</button>` : '<span class="phb na">–</span>'}${stBtn(s)}<button class="gop" data-go="${s.id}" title="Show on plan (or double-click the row)" aria-label="Show on plan">${ARR}</button></div>`;
  const filt = !!(SCHF.st || SCHF.plan || SCHF.zone || qq);
  const zl = plansSorted().flatMap(p => zonesOn(p.id).map(z => ({ z, p }))); const zSel = SCHF.zone ? (zl.find(x => x.z.id === SCHF.zone) || {}).z : null;
  const cols = `<div class="pch ixp"><span></span><span>Code</span>${sub === 'all' ? hf('Name', 'hgrp', SCHF.grp === 'zone' ? 'By zone' : SCHF.grp === 'phase' ? 'By phase' : '') : '<span>Name</span>'}<span>${byZ ? 'Type' : 'Subtype'}</span><span>Copy${info('col.copy')}</span>${hf('Zone', 'hzone', zSel ? zSel.name || 'Zone' : SCHF.plan ? planName(SCHF.plan) : '')}<span>Phase</span>${hf('Status', 'hst', SCHF.st ? stLbl(SCHF.st) : '')}<span class="hsr"><button class="hsb" id="hsb" aria-label="Search" title="Search">${MAG_SVG}</button></span></div>`;
  const toMkAll = all.filter(s => s.t).reduce((n, x) => n + qtyOf(x), 0);
  const stats = `<div class="pstat"><button class="sf" data-sub="all"><b>${all.filter(s => s.t).length}</b> ${all.filter(s => s.t).length === 1 ? 'sign' : 'signs'}</button>${all.some(s => !s.t) ? `<span><b>${all.filter(s => !s.t).length}</b> ${all.filter(s => !s.t).length === 1 ? 'marked location' : 'marked locations'}</span>` : ''}<span><b>${toMkAll}</b> to make</span>${nf.length ? `<button class="sf c${sub === 'bad' ? ' on' : ''}" data-sub="bad"><b>${nf.length}</b> to resolve</button>` : ''}${all.some(isOwn) ? `<button class="sf${sub === 'own' ? ' on' : ''}" data-sub="own" title="Signs with their own spec or drawing"><b>${all.filter(isOwn).length}</b> own spec ◆</button>` : ''}${info('sch.nums')}</div>`;
  let body = '';
  if (sub === 'all' || sub === 'own') {
    const ss = all.filter(match);
    if (SCHF.grp === 'type') {
      const un = ss.filter(s => !s.t).sort((a, b) => a.sp - b.sp);
      if (un.length) body += gsec('ix:_', grpHead(null, un, '<span class="alts">Not signs yet. Each one needs a sign type</span>'), un.map(s => row(s)).join(''));
      for (const t of typesSorted()) { const g = ss.filter(s => s.t === t.letter).sort(byCode); if (!g.length) continue; const subs = [['', stdName(t)], ...(t.alts || []).map(a => [a.id, a.name])].map(([id, n]) => [n, g.filter(s => (s.alt || '') === id).reduce((k, x) => k + qtyOf(x), 0)]).filter(x => x[1]); body += gsec('ix:' + t.letter, grpHead(t, g, ''), subList(t, g, s => row(s), qtyOf)); }
    } else if (SCHF.grp === 'phase') {
      /* by phase: each production phase in order, then marked locations that aren't signs yet */
      for (const p of phases()) { const g = ss.filter(s => s.t && phOf(s) === p.id).sort(byCode); if (g.length) body += gsec('ip:' + p.id, zoneHead(p.name, g), g.map(s => row(s)).join('')); }
      const un = ss.filter(s => !s.t).sort((a, b) => a.sp - b.sp); if (un.length) body += gsec('ip:_', zoneHead('Marked locations, no phase yet', un), un.map(s => row(s)).join(''));
    } else {
      const seen = new Set(); for (const pl of plansSorted()) for (const z of zonesOn(pl.id)) { const g = ss.filter(s => (zoneOf(s) || {}).id === z.id).sort(byCode); g.forEach(s => seen.add(s.id)); if (g.length) body += gsec('iz:' + z.id, zoneHead((z.name || 'Zone') + (plansSorted().length > 1 ? ' · ' + pl.name : ''), g), g.map(s => row(s)).join('')); }
      const o = ss.filter(s => !seen.has(s.id)).sort(byCode); if (o.length) body += gsec('iz:_', zoneHead('Not in a zone', o), o.map(s => row(s)).join(''));
    }
    if (!body) body = all.length ? `<div class="pempty">No signs match.<button class="tlink" id="clrf2">Clear filters</button></div>` : `<div class="pempty">No signs yet.<small>Mark sign locations on the plan and they show up here.</small><button class="tlink" data-goto="plan">Go to the plan</button></div>`;
    const toMk = ss.filter(s => s.t).reduce((n, x) => n + qtyOf(x), 0);
    keepScroll(E, () => { E.innerHTML = phead(sub === 'own' ? 'Own spec' : 'Index', sub === 'own' ? ss.length : null, sub === 'own' ? 'Signs with their own spec or drawing, changed on their sign cards. Click the ◆ filter again to see every sign.' : esc(helpLine('schedule')), stats) + cols + (filt ? pfoot(ss.length, all.length, 'clrf') : '') + body; });
  } else {
    const g = nf.filter(match).sort(byCode);
    keepScroll(E, () => { E.innerHTML = phead('To resolve', nf.length, esc(HINT['sch.bad']), stats) + (g.length ? cols + (filt ? pfoot(g.length, nf.length, 'clrf') : '') + g.map(s => row(s, `<div class="rsa">${s.f ? `<button class="tlink" data-res="${s.id}">Mark resolved</button>` : ''}${issues(s).filter(x => !/^Flag/.test(x)).map(x => `<span class="fx">${esc(x)}</span>`).join('')}</div>`)).join('') : `<div class="pempty">Nothing to resolve.<small>Flag a sign from its card when something isn’t decided yet.</small></div>`); });
  }
  const clr = () => { SCHF.q = ''; SCHF.st = ''; SCHF.plan = ''; SCHF.zone = ''; SCHF.so = false; const q = $('#sq'); if (q) q.value = ''; render(); };
  ['#clrf', '#clrf2'].forEach(k => { const b = $(k, E); if (b) b.onclick = clr; });
  $$('[data-sub]', E).forEach(b => b.onclick = () => { const k = b.dataset.sub; SCH.sub = (k === 'bad' || k === 'own') && SCH.sub === k ? 'all' : k; PG.sel.clear(); E.scrollTop = 0; render(); });
  const hg = $('#hgrp', E); if (hg) hg.onclick = e => { e.stopPropagation(); menuAt(hg, [{ h: 'Group signs by' }, { html: '<span class="gl"></span>Sign type', on: SCHF.grp === 'type', act: () => { SCHF.grp = 'type'; render(); } }, { html: '<span class="gl"></span>Zone', on: SCHF.grp === 'zone', act: () => { SCHF.grp = 'zone'; render(); } }, { html: '<span class="gl"></span>Phase', on: SCHF.grp === 'phase', act: () => { SCHF.grp = 'phase'; render(); } }]); };
  const hz = $('#hzone', E); if (hz) hz.onclick = e => { e.stopPropagation(); const multi = plansSorted().length > 1; menuAt(hz, [{ h: 'Show zone' }, { html: '<span class="gl"></span>All zones', on: !SCHF.zone, act: () => { SCHF.zone = ''; render(); } }, ...zl.map(({ z, p }) => ({ html: `<span class="gl"></span>${esc(z.name || 'Zone')}${multi ? ' · ' + esc(p.name) : ''}<small>${all.filter(s => (zoneOf(s) || {}).id === z.id).length}</small>`, on: SCHF.zone === z.id, act: () => { SCHF.zone = z.id; render(); } })), ...(multi ? [{ sep: 1 }, { h: 'Show plan' }, { html: '<span class="gl"></span>All plans', on: !SCHF.plan, act: () => { SCHF.plan = ''; render(); } }, ...plansSorted().map(p => ({ html: `<span class="gl"></span>${esc(p.name)}<small>${all.filter(s => s.plan === p.id).length}</small>`, on: SCHF.plan === p.id, act: () => { SCHF.plan = p.id; render(); } }))] : [])]); };
  const hs = $('#hst', E); if (hs) hs.onclick = e => { e.stopPropagation(); menuAt(hs, [{ h: 'Show status' }, { html: '<span class="gl"></span>Any status', on: !SCHF.st, act: () => { SCHF.st = ''; render(); } }, ...STAT.map(st => ({ html: `${sdot(st)}${stLbl(st)}<small>${all.filter(s => s.st === st).length}</small>`, on: SCHF.st === st, act: () => { SCHF.st = st; render(); } }))]); };
  const hb = $('#hsb', E); if (hb) hb.onclick = e => { e.stopPropagation(); SCHF.so = true; SCHF._t = Date.now(); drawSchedule(); };
  bindRows(E, render);
  $$('[data-res]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const s = S.signs.get(b.dataset.res); patchSign(s.id, { f: 0 }, 'Resolved' + (s.note ? ': ' + s.note : '')); toast(code(s) + ' resolved.', () => undo()); });
  pageEnd('schedule');
}

/* ---------- Sign types (inside Schedule) ---------- */
const TEDIT = { alt: null };
function renderTypesPage(E) {
  const ts = typesSorted(); if (SYS.sel && !S.types.has(SYS.sel)) SYS.sel = null; if (!SYS.sel && ts.length) SYS.sel = ts[0].id;
  const t = SYS.sel && S.types.get(SYS.sel);
  const list = `<div class="tlist">${ts.map(x => `<button data-type="${x.id}" class="${t && x.id === t.id ? 'on' : ''}" title="Drag to reorder">${tpillOf(x)}${esc(pluralName(x.name))}<sup>${signsOf(x.letter).length}</sup></button>`).join('')}<button class="add" id="addType">+ New sign type</button>${ts.length ? '<button class="add rnall" id="rnAll" title="Close the gaps in every code, eg. after trying things out">Reset numbering</button>' : ''}</div>`;
  keepScroll(E, () => { E.innerHTML = phead('Sign types', ts.length, esc(helpLine('types'))) + `<div class="types">${list}<div class="sheet tsh" id="sheet">${t ? typeSheet2(t) : `<div class="pempty">No sign types yet.<small>Add a sign type for each style of sign, like a blade or a glass manifestation. Give it a letter and its signs are numbered B1, B2 and so on.</small><button class="tlink" id="addType2">+ New sign type</button></div>`}</div></div>`; });
  $$('[data-type]', E).forEach(b => b.onclick = () => { SYS.sel = b.dataset.type; TEDIT.alt = null; render(); });
  { const tb = $$('.tlist [data-type]', E); if (tb.length > 1) dragReorder(tb, b => b.dataset.type, setTypeOrder); }
  $('#addType', E).onclick = newTypeFlow; const a2 = $('#addType2', E); if (a2) a2.onclick = newTypeFlow;
  if (t) bindTypeSheet2(t, E);
  { const b = $('#rnAll', E); if (b) b.onclick = async () => { const ok = await confirmBox('Reset numbering?', 'Codes in every sign type go back to 1, 2, 3… with no gaps, in their current order. Marked locations too. Signs past Draft keep their numbers, and copies of the same sign keep sharing one. You can undo this.', 'Reset numbering'); if (!ok) return; let c = 0; for (const t of typesSorted()) c += resetNumbers(t.letter); c += resetSpots(); render(); toast(c ? c + (c === 1 ? ' code changed.' : ' codes changed.') : 'Codes already run in order.', c ? () => undo() : null); }; }
}
renderSystem = function () { if (S.stage !== 'types') return setStage('types'); render(); };
function renderTypesStage() { const { B, R, E } = pageFrame(); B.innerHTML = ''; B.style.display = 'none'; R.style.display = 'none'; E.classList.add('typesv'); renderTypesPage(E); pageEnd('types'); }
const tin = (k, v, ph, cls = '', extra = '') => `<input class="ce ${cls}" ${extra} data-tk="${k}" value="${esc(v ?? '')}" placeholder="${esc(ph)}" size="${Math.max(String(v ?? '').length, ph.length, 2)}">`;
function typeSheet2(t) {
  const n = signsOf(t.letter); const hs = n.map(s => +s.h).filter(Boolean); const affl = hs.length ? Math.round(hs.reduce((a, b) => a + b, 0) / hs.length) : '';
  const ev = elev({ w: t.w, h: t.h, d: t.d, affl, ceil: sxVal(t, null, 'ceil'), wall: sxVal(t, null, 'wall'), ref: sxVal(t, null, 'affref') }, 240, 170);
  const seg = (attr, opts, cur, m) => `<span class="seg${m ? ' m' : ''}">${opts.map(o => `<button ${attr}="${o}" class="${cur === o ? 'on' : ''}">${o}</button>`).join('')}</span>`;
  const row = (label, v, rm) => `<div class="spec"><span class="caps">${label}</span><div class="v">${v}${rm ? `<button class="rm" ${rm} title="Remove this line" aria-label="Remove">×</button>` : ''}</div></div>`;
  const parts = (t.parts || []).map(p => `<div class="spec part"><span class="caps"><input class="ce pn" data-pid="${p.id}" data-pf="name" value="${esc(p.name || '')}" placeholder="Part" list="partnames" size="${Math.max((p.name || '').length, 4)}"></span><div class="v pv4">
      <label><small>Material</small><input class="ce" data-pid="${p.id}" data-pf="material" value="${esc(p.material || '')}" placeholder="eg. 3 mm ACM"></label>
      <label><small>Method</small><input class="ce" data-pid="${p.id}" data-pf="method" value="${esc(p.method || '')}" placeholder="eg. Digital print"></label>
      <label><small>Colour <button class="sysb" data-psys="${p.id}" data-opener>${esc(p.sys || 'Pantone')}${CHEV}</button></small><input class="ce mono" data-pid="${p.id}" data-pf="col" value="${esc(p.col || '')}" placeholder="${(p.sys || 'Pantone') === 'CMYK' ? '0 0 0 100' : (p.sys || 'Pantone') === 'Other' ? 'eg. Resene Black' : 'eg. 485 C'}"></label>
      <label><small>Finish</small><input class="ce" data-pid="${p.id}" data-pf="finish" value="${esc(p.finish || '')}" placeholder="eg. Matte"></label>
      <button class="rm" data-prm="${p.id}" title="Remove this part" aria-label="Remove part">×</button></div></div>`).join('');
  const custom = (t.specs || []).map(c => `<div class="spec"><span class="caps"><input class="ce" data-cid="${c.id}" data-cf="label" value="${esc(c.label || '')}" placeholder="Spec name" size="${Math.max((c.label || '').length, 9)}"></span><div class="v"><input class="ce wide" data-cid="${c.id}" data-cf="value" value="${esc(c.value || '')}" placeholder="Value"><button class="rm" data-crm="${c.id}" title="Remove this line" aria-label="Remove">×</button></div></div>`).join('');
  const alts = (t.alts || []).map(a => { const cnt = n.filter(s => s.alt === a.id).length; const df = altDiffs(t, a); const fs = altFields(t).filter(f => altHas(a, f.key)); const open = TEDIT.alt === a.id || fs.some(f => altGet(a, f.key) === '');
    return `<div class="alt" data-alt="${a.id}"><div class="ah"><span class="ac">${esc(t.letter)}<input class="ce mono acode" data-acode="${a.id}" value="${esc(altCode(t, a))}" maxlength="3" size="3" aria-label="Subtype code" title="Tag added to the sign code, eg. ${esc(t.letter)}1·${esc(altCode(t, a))}"></span><div><input class="ce an" data-an="${a.id}" value="${esc(a.name)}" placeholder="Subtype name" size="${Math.max(a.name.length, 8)}"><div class="asum">${df.length ? esc(df.join(' · ')) : 'Same as the type spec so far'} · ${nOf(cnt, 'sign')}</div></div>
      <span class="aact"><button class="tlink" data-achg="${a.id}" data-opener>Change a spec</button><button class="rm" data-arm="${a.id}" title="Remove subtype" aria-label="Remove subtype">×</button></span></div>
      ${fs.length || (a.specs || []).length ? `<div class="ov">${fs.map(f => `<div class="spec"><span class="caps">${esc(f.label)}</span><div class="v"><input class="ce wide${/\(mm\)/.test(f.label) ? ' mono' : ''}" data-aid="${a.id}" data-ak="${f.key}" value="${esc(altGet(a, f.key) || '')}" placeholder="${esc(f.std ? 'Standard: ' + f.std : 'Type the new value')}"><button class="rm" data-areset="${a.id}" data-k="${f.key}" title="Back to the type spec" aria-label="Back to the type spec">×</button></div></div>`).join('')}${(a.specs || []).map(c => `<div class="spec"><span class="caps"><input class="ce" data-aid="${a.id}" data-acid="${c.id}" data-acf="label" value="${esc(c.label || '')}" placeholder="Spec name"></span><div class="v"><input class="ce wide" data-aid="${a.id}" data-acid="${c.id}" data-acf="value" value="${esc(c.value || '')}" placeholder="Value"><button class="rm" data-acdel="${a.id}" data-acid="${c.id}" title="Remove line" aria-label="Remove line">×</button></div></div>`).join('')}</div>` : ''}</div>`; }).join('');
  const img = k => `<div class="timg"><span class="caps">${({ art: 'Artwork snapshot', ref: 'Reference', mockup: 'Mockup' })[k]}</span>${t[k] ? `<div class="ib has"><img src="${blobUrl(t[k])}" alt=""><span><button class="tlink" data-imgrep="${k}">Replace</button><button class="tlink mid" data-imgdel="${k}">Remove</button></span></div>` : `<button class="ib" data-imgadd="${k}">+ Add image</button>`}</div>`;
  return `<div class="hd"><div><h2>${tpillOf(t)}<input class="ce tn" data-tk="name" value="${esc(t.name)}" placeholder="Sign type name" size="${Math.max(t.name.length, 8)}"><sup>${nOf(n.length, 'sign')}</sup></h2><textarea class="ce desc" data-tk="desc" rows="1" placeholder="Describe this type: what it is for, and where it goes">${esc(t.desc || '')}</textarea></div>${ev ? `<div class="tev">${ev}</div>` : ''}</div>
    ${row('Type colour', `<span class="sw">${SWATCHES.map(([c, nm]) => `<button data-tcol="${c}" class="${(t.color || '') === c ? 'on' : ''}" style="${c ? 'background:' + c : ''}" title="${nm}" aria-label="${nm}">${c ? '' : '<i>/</i>'}</button>`).join('')}<label class="cust${t.color && !SWATCHES.some(s => s[0] === t.color) ? ' on' : ''}" title="Custom colour"${t.color && !SWATCHES.some(s => s[0] === t.color) ? ` style="background:${esc(t.color)}"` : ''}><input type="color" id="tcolc" value="${esc(t.color || '#e62626')}" aria-label="Custom colour"></label></span>`)}
    ${row('Letter', tin('letter', t.letter, 'B', 'mono', 'maxlength="3"') + `<span class="hint">Signs are numbered ${esc(t.letter)}1, ${esc(t.letter)}2…</span>`)}
    ${row('Size (mm)', `<span class="dims">${tin('w', t.w, 'W', 'mono')}<i>W ×</i>${tin('h', t.h, 'H', 'mono')}<i>H ×</i>${tin('d', t.d, 'D', 'mono')}<i>D</i></span>`)}
    ${row('Faces', seg('data-faces', ['Single', 'Double'], t.faces || 'Single'))}
    ${row('Mounting', tin('mount', t.mount, 'eg. Wall mounted, 4 × M8 into concrete', 'wide'))}
    ${row('Lighting', tin('illum', t.illum, 'None', 'wide'))}
    ${parts}${custom}
    <datalist id="partnames">${PART_NAMES.map(x => `<option value="${x}">`).join('')}</datalist>
    <div class="addalt"><button class="tlink" id="addPart" data-opener>+ Add a part${CHEV}</button><button class="tlink" id="addLine">+ Custom spec line</button></div>
    <div class="sect"><h3>Subtypes</h3><sup>${(t.alts || []).length}</sup><span class="dl"></span></div>
    ${alts || '<p class="tnone">None. Add one when some of these signs are made differently, like half or full privacy.</p>'}
    <div class="addalt"><button class="tlink" id="addAlt">+ Add subtype</button></div>
    <div class="sect"><h3>Artwork</h3><span class="dl"></span></div>
    ${row('Dropbox folder', tin('artLink', t.artLink, 'Paste the link to the Dropbox folder for this sign type', 'wide') + (t.artLink ? `<a class="tlink" href="${esc(safeUrl(t.artLink))}" target="_blank" rel="noopener">Open ↗</a>` : ''))}
    <p class="arthint">One folder per sign type, holding all its artwork files. The link goes into the Specification Document, schedule and CSV.</p>
    <div class="timgs">${['art', 'mockup', 'ref'].map(img).join('')}</div>
    <div class="sect"><h3>On the plans</h3><sup>${n.length}</sup><span class="dl"></span></div>
    <p class="codes">${n.map(s => `<button data-go="${s.id}" title="${esc(sTitle(s))}">${esc(code(s))}</button>`).join('') || `<span class="tnone">None yet. Choose ${esc(t.name)} from Place sign on the plan.</span>`}</p>
    <div class="tdel"><button class="tlink r" id="tdel">Delete this sign type</button></div>`;
}
function bindTypeSheet2(t, E) {
  const sh = $('#sheet', E); const T = () => S.types.get(t.id); const save = f => put('types', { ...T(), ...f });
  const keys = i => { i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && i.tagName === 'INPUT') { e.preventDefault(); i.blur(); } if (e.key === 'Escape') i.blur(); }; };
  const grow = i => { if (i.tagName === 'INPUT' && !i.classList.contains('wide')) i.oninput = () => { i.size = Math.max(i.value.length, (i.placeholder || '').length, 2); }; };
  const parts = () => JSON.parse(JSON.stringify(T().parts || [])), specs = () => JSON.parse(JSON.stringify(T().specs || [])), alts = () => JSON.parse(JSON.stringify(T().alts || []));
  const saveAlt = (id, fn) => save({ alts: alts().map(a => a.id === id ? fn(a) : a) });
  $$('[data-tk]', sh).forEach(i => { keys(i); grow(i); if (i.tagName === 'TEXTAREA') { const fit = () => { i.style.height = 'auto'; i.style.height = i.scrollHeight + 'px'; }; i.addEventListener('input', fit); requestAnimationFrame(fit); }
    i.onchange = () => { const k = i.dataset.tk; let v = i.value.trim();
      if (['w', 'h', 'd'].includes(k)) v = parseInt(v, 10) || '';
      if (k === 'letter') { v = v.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!v || v === T().letter) { i.value = T().letter; return; } if (typeOf(v)) { toast(v + ' is already a sign type.'); i.value = T().letter; return; } relabel(T(), v); return; }
      if (k === 'name' && !v) { i.value = T().name; return; }
      save({ [k]: v }); saved(); }; });
  $$('[data-tcol]', sh).forEach(b => b.onclick = () => save({ color: b.dataset.tcol }));
  const cc = $('#tcolc', sh); if (cc) cc.onchange = () => save({ color: cc.value });
  $$('[data-faces]', sh).forEach(b => b.onclick = () => save({ faces: b.dataset.faces }));
  $$('[data-pf]', sh).forEach(i => { keys(i); grow(i); i.onchange = () => { save({ parts: parts().map(p => p.id === i.dataset.pid ? { ...p, [i.dataset.pf]: i.value.trim() } : p) }); saved(); }; });
  $$('[data-psys]', sh).forEach(b => b.onclick = e => { e.stopPropagation(); const id = b.dataset.psys; menuAt(b, [{ h: 'Colour system' }, ...COLOUR_SYS.map(c => ({ html: `<span class="gl"></span>${c}`, on: ((parts().find(p => p.id === id) || {}).sys || 'Pantone') === c, act: () => save({ parts: parts().map(p => p.id === id ? { ...p, sys: c } : p) }) }))]); });
  $$('[data-prm]', sh).forEach(b => b.onclick = () => { const old = T(); save({ parts: parts().filter(p => p.id !== b.dataset.prm) }); toast('Part removed.', () => put('types', old)); });
  $$('[data-cf]', sh).forEach(i => { keys(i); grow(i); i.onchange = () => { save({ specs: specs().map(c => c.id === i.dataset.cid ? { ...c, [i.dataset.cf]: i.value.trim() } : c) }); saved(); }; });
  $$('[data-crm]', sh).forEach(b => b.onclick = () => { const old = T(); save({ specs: specs().filter(c => c.id !== b.dataset.crm) }); toast('Spec line removed.', () => put('types', old)); });
  const focusLast = sel => setTimeout(() => { const i = $$(sel).pop(); if (i) i.focus(); }, 30);
  $('#addPart', sh).onclick = e => { e.stopPropagation(); const used = new Set(parts().map(p => p.name)); menuAt(e.currentTarget, [{ h: 'A part it is made of' }, ...PART_NAMES.filter(x => !used.has(x)).map(x => ({ html: `<span class="gl"></span>${x}`, act: () => { const id = uid('p'); save({ parts: [...parts(), { id, name: x, material: '', method: '', sys: 'Pantone', col: '', finish: '' }] }); focusLast(`[data-pid="${id}"][data-pf=material]`); } })), { sep: 1 }, { html: '<span class="gl">+</span>Another part', act: () => { const id = uid('p'); save({ parts: [...parts(), { id, name: '', material: '', method: '', sys: 'Pantone', col: '', finish: '' }] }); focusLast(`[data-pid="${id}"][data-pf=name]`); } }]); };
  $('#addLine', sh).onclick = () => { const id = uid('c'); save({ specs: [...specs(), { id, label: '', value: '' }] }); focusLast(`[data-cid="${id}"][data-cf=label]`); };
  $('#addAlt', sh).onclick = () => { const id = uid('a'); save({ alts: [...alts(), { id, name: 'Subtype ' + (alts().length + 1), parts: {}, ov: {}, specs: [] }] }); TEDIT.alt = id; setTimeout(() => { const i = $(`[data-an="${id}"]`); if (i) { i.focus(); i.select(); } }, 30); };
  $$('[data-an]', sh).forEach(i => { keys(i); grow(i); i.onchange = () => { const v = i.value.trim(); if (!v) { i.value = alts().find(a => a.id === i.dataset.an).name; return; } saveAlt(i.dataset.an, a => ({ ...a, name: v })); saved(); }; });
  $$('[data-acode]', sh).forEach(i => { keys(i); i.onchange = () => { const id = i.dataset.acode; const v = i.value.replace(/[^A-Za-z0-9]/g, '').slice(0, 3).toUpperCase(); const back = () => { i.value = altCode(T(), alts().find(a => a.id === id)); }; if (!v) return back(); if (alts().some(a => a.id !== id && altCode(T(), a) === v)) { toast('Another subtype already uses ' + v + '.'); return back(); } saveAlt(id, a => ({ ...a, code: v })); saved(); }; });
  $$('[data-arm]', sh).forEach(b => b.onclick = () => { const id = b.dataset.arm; const old = T(); const l = signsOf(T().letter).filter(s => s.alt === id); setType(l.map(s => s.id), T().letter, ''); save({ alts: alts().filter(a => a.id !== id) }); toast('Subtype removed' + (l.length ? '. ' + nOf(l.length, 'sign') + ' went back to standard.' : '.'), () => undo()); });
  $$('[data-ak]', sh).forEach(i => { keys(i); i.onchange = () => { let v = i.value.trim(); if (/^ov:[whd]$/.test(i.dataset.ak)) v = v ? (parseInt(v, 10) || '') : ''; saveAlt(i.dataset.aid, a => altSet(a, i.dataset.ak, v)); saved(); }; });
  $$('[data-areset]', sh).forEach(b => b.onclick = () => saveAlt(b.dataset.areset, a => altSet(a, b.dataset.k, undefined)));
  $$('[data-acf]', sh).forEach(i => { keys(i); i.onchange = () => { saveAlt(i.dataset.aid, a => ({ ...a, specs: (a.specs || []).map(c => c.id === i.dataset.acid ? { ...c, [i.dataset.acf]: i.value.trim() } : c) })); saved(); }; });
  $$('[data-acdel]', sh).forEach(b => b.onclick = () => saveAlt(b.dataset.acdel, a => ({ ...a, specs: (a.specs || []).filter(c => c.id !== b.dataset.acid) })));
  $$('[data-achg]', sh).forEach(b => b.onclick = e => { e.stopPropagation(); const id = b.dataset.achg; const a = alts().find(x => x.id === id); const fs = altFields(T()).filter(f => !altHas(a, f.key));
    menuAt(b, [{ h: 'What is different for ' + a.name + '?' }, ...fs.map(f => ({ html: `<span class="gl"></span>${esc(f.label)}<small>${esc(f.std || '')}</small>`, act: () => { saveAlt(id, x => altSet(x, f.key, '')); focusLast(`[data-aid="${id}"][data-ak="${f.key}"]`); } })), { sep: 1 }, { html: '<span class="gl">+</span>Custom spec line<small>only for this subtype</small>', act: () => { saveAlt(id, x => ({ ...x, specs: [...(x.specs || []), { id: uid('c'), label: '', value: '' }] })); focusLast(`[data-aid="${id}"][data-acf=label]`); } }]); });
  $$('[data-imgadd],[data-imgrep]', sh).forEach(b => b.onclick = async () => { const k = b.dataset.imgadd || b.dataset.imgrep; const f = await pickFile('image/*'); if (!f) return; const up = await uploadFile(f, { image: true }); if (up) save({ [k]: up.id }); });
  $$('[data-imgdel]', sh).forEach(b => b.onclick = () => { const old = T(); save({ [b.dataset.imgdel]: '' }); toast('Image removed.', () => put('types', old)); });
  $$('.ib', sh).forEach(b => { b.ondragover = e => { e.preventDefault(); b.classList.add('drop'); }; b.ondragleave = () => b.classList.remove('drop'); b.ondrop = async e => { e.preventDefault(); b.classList.remove('drop'); const f = e.dataTransfer.files[0]; const k = b.dataset.imgadd || (b.querySelector('[data-imgrep]') || {}).dataset?.imgrep; if (!f || !k) return; const up = await uploadFile(f, { image: true }); if (up) save({ [k]: up.id }); }; });
  $$('[data-go]', sh).forEach(b => b.onclick = () => showSignOnPlan(b.dataset.go));
  $('#tdel', sh).onclick = async () => { const n = signsOf(T().letter); if (!await confirmBox('Delete ' + T().letter + ' ' + T().name + '?', n.length ? `Its ${n.length} signs go back to being marked locations. Their old numbers stay in their history.` : 'It has no signs yet.', 'Delete sign type')) return; if (n.length) setType(n.map(s => s.id), ''); delDoc('types', t.id); SYS.sel = null; render(); };
}

/* ---------- Review ---------- */
function renderReview() {
  const { B, R, E } = pageFrame(); const rs = roundsSorted();
  if (!rs.length && liveSigns().length) { const r0 = { id: uid('r'), name: 'Round 1', created: now(), live: 1, signs: [], out: [], decisions: {} }; put('rounds', r0); rs.unshift(r0); }
  if (!RV.sel || !S.rounds.has(RV.sel)) RV.sel = rs[0] ? rs[0].id : null; const r = S.rounds.get(RV.sel);
  if (!r) {
    R.style.display = 'none';
    E.innerHTML = phead('Review', null, esc(helpLine('review'))) + `<div class="pempty"><b>Nothing to review yet</b><small>Signs are added to a round once they have a sign type.</small></div>`;
    pageEnd('review'); return;
  }
  const list = rSigns(r); const dOf = s => { const d = decOf(r, s.id); return d ? (d.d === 'approve' ? 'ok' : 'chg') : 'wait'; };
  const cnt = k => list.filter(s => dOf(s) === k).length, ok = cnt('ok'), ch = cnt('chg'), wt = cnt('wait');
  const ccOf = s => (r.ccopy || {})[s.id] || null; const ccPend = s => { const c = ccOf(s); return !!(c && c.text && c.text.trim() !== String(s.copy || '').trim()); }; const ccN = list.filter(ccPend).length;
  if (RVF.f === 'cc' && !ccN) RVF.f = 'all';
  R.style.display = ''; R.className = 'float pright';
  R.innerHTML = r.sentAt ? `<button id="copyLink" class="plink">Copy client link</button><span class="dv"></span><button id="prevC" class="plink">Preview as client</button>` : `<button id="shareR" class="plink r">Share with client</button><span class="dv"></span><button id="prevC" class="plink">Preview as client</button>`;
  const cl = $('#copyLink'); if (cl) cl.onclick = () => { copyText(clientLink()); toast('Client link copied.' + linkNote()); };
  const shr = $('#shareR'); if (shr) shr.onclick = () => { patch('rounds', r.id, { sentAt: now(), signs: rSigns(r).map(s => s.id) }); rSigns(r).forEach(s => patchSign(s.id, {}, 'Shared in ' + r.name)); copyText(clientLink()); toast('Shared. Client link copied.'); };
  $('#prevC').onclick = () => { location.hash = 'review-' + S.pid; };
  const bar = `<div class="rprog"><i class="ok" style="flex:${ok}"></i><i class="ch" style="flex:${ch}"></i><i class="wt" style="flex:${wt}"></i></div>`;
  const right = `<button class="btn" id="newR">Start a new round</button>${wt ? `<button class="btn red" id="apAll">Approve the rest <span class="mono">${wt}</span></button>${info('rv.rest')}` : ''}`;
  const dec = s => { const d = decOf(r, s.id), k = dOf(s); const mv = d && d.pos && !d.posDone;
    return k === 'ok' ? `<div class="dec"><span class="dn">Approved</span><button class="tlink mid" data-clr="${s.id}">Undo</button></div>`
      : k === 'chg' ? `<div class="dec"><span class="dn c">${mv ? 'Move requested' : 'Change requested'}</span>${mv ? `<button class="tlink r" data-mv="${s.id}">Move here</button><button class="tlink mid" data-keep="${s.id}">Keep</button>` : `<button class="tlink mid" data-clr="${s.id}">Undo</button>`}</div>`
      : `<div class="dec"><button class="db" data-ok="${s.id}">Approve</button><button class="db" data-chg="${s.id}">Request change</button></div>`; };
  const cmtOf = s => [...S.comments.values()].filter(x => x.round === r.id && x.sign === s.id).sort((a, b) => a.at - b.at);
  const row = s => { const k = dOf(s); const cs = cmtOf(s); return `<div class="${rowCls(s)} rv d-${k}" data-id="${s.id}"><span class="cd">${esc(code(s))}</span>${nameCell(s, (cs.length ? cs.map(c => `<div class="cmt ro"><b>${c.client ? 'Client' : 'Daymark'}</b> ${esc(c.text)}</div>`).join('') : '') + (k === 'chg' ? `<input class="cmt" data-cm="${s.id}" placeholder="What should change? Press Enter to add">` : ''), `<span class="ty">${esc(altName(s))}</span>`)}<div class="ccp">${ccCell(s)}</div><span class="zn">${zoneTxt(s)}</span>${dec(s).replace(/<\/div>$/, `<button class="out" data-out="${s.id}" title="Take out of this round" aria-label="Take out of this round">×</button></div>`)}</div>`; };
  const ccCell = s => { const c = ccOf(s); if (!c || !c.text) return ''; return c.text.split(/\n+/).map(x => x.trim()).filter(Boolean).map(l => `<span class="ln">${esc(l)}</span>`).join('') + (ccPend(s) ? `<button class="tlink r" data-use="${s.id}">Use this</button>` : '<span class="na">Same as the copy</span>'); };
  const ss = list.filter(s => RVF.f === 'all' || (RVF.f === 'cc' ? ccPend(s) : dOf(s) === RVF.f));
  const rfL = { wait: 'Waiting', ok: 'Approved', chg: 'Changes', cc: 'Copy from client' };
  const body = revGroups(ss).map(({ t, g }) => { return g.length ? grpHead(t, g, `${g.filter(s => dOf(s) === 'ok').length} of ${g.length} approved`) + subList(t, g, row) : ''; }).join('') || `<div class="pempty">${list.length ? 'No signs here.' : 'No signs in this round yet.'}</div>`;
  const inR = new Set(list.map(s => s.id)); const others = (r.live && !r.sentAt ? (r.out || []).map(id => S.signs.get(id)).filter(s => s && !s.del) : liveSigns().filter(s => !inR.has(s.id))).sort(byCode);
  const gen = [...S.comments.values()].filter(x => x.round === r.id && !x.sign).sort((a, b) => a.at - b.at);
  const earlier = rs.filter(x => x.id !== r.id);
  keepScroll(E, () => { E.innerHTML = `<div class="psh">${aboutBtn('review')}<div><h1><input class="ce rname" id="rname" value="${esc(r.name)}" size="${Math.max(r.name.length, 6)}" aria-label="Round name"><span class="open">${r.approvedAt ? 'Approved' : r.sentAt ? 'Open' : 'Not shared yet'}</span>${rs.length > 1 ? `<button class="tlink rpk" id="rpick" data-opener>Rounds${CHEV}</button>` : ''}</h1><p>${r.sentAt ? 'Shared ' + esc(fmtDate(r.sentAt)) + '. Your client is reviewing this round from their link.' : esc(helpLine('review')) + ' The client can’t see this round yet.'}</p>
      <div class="rstat"><button class="sf${RVF.f === 'ok' ? ' on' : ''}" data-rf="ok"><b>${ok}</b> approved</button><button class="sf${ch ? ' c' : ''}${RVF.f === 'chg' ? ' on' : ''}" data-rf="chg"><b>${ch}</b> ${ch === 1 ? 'change' : 'changes'} requested</button><button class="sf${RVF.f === 'wait' ? ' on' : ''}" data-rf="wait"><b>${wt}</b> waiting</button>${ccN ? `<button class="sf c${RVF.f === 'cc' ? ' on' : ''}" data-rf="cc"><b>${ccN}</b> copy ${ccN === 1 ? 'change' : 'changes'} from client</button>` : ''}${info('rv.nums')}</div>${bar}</div><div class="psa">${right}</div></div>
    <div class="pch rv"><span>Code</span><span>Name</span><span>Subtype</span><span>Copy${info('col.copy')}</span><span>Client copy${info('col.ccopy')}</span><span>Zone</span>${hf('Decision', 'hdec', rfL[RVF.f] || '')}</div>${RVF.f !== 'all' ? pfoot(ss.length, list.length, 'rclr') : ''}${body}
    ${others.length ? `<div class="addalt pad"><button class="tlink" id="addSigns" data-opener>${r.sentAt ? `+ Add them to this round <span class="mid">${nOf(others.length, 'new sign')} since you shared</span>` : r.live ? `+ Add back to this round <span class="mid">${others.length} taken out</span>` : `+ Add signs to this round <span class="mid">${others.length} not in it</span>`}${CHEV}</button></div>` : ''}
    <div class="psec"><h3>General comments<sup>${gen.length}</sup></h3>${gen.map(c => `<div class="gc"><div class="gw">${c.client ? 'Client' : 'Daymark'}<span>${esc(fmtDate(c.at))}</span></div><div class="gt">${esc(c.text)}</div><button class="x" data-gx="${c.id}" title="Remove comment" aria-label="Remove comment">×</button></div>`).join('')}
      <input class="gadd" id="gadd" placeholder="Add a comment about the whole round, then press Enter"></div>
    ${earlier.length ? `<div class="psec"><h3>Other rounds<sup>${earlier.length}</sup></h3>${earlier.map(x => { const c = roundCounts(x); return `<div class="er" data-rsel="${x.id}"><b>${esc(x.name)}</b><span>${esc(roundState(x))}</span><span class="mono">${c.a} approved · ${c.c} changes</span><button class="tlink mid">Open</button></div>`; }).join('')}</div>` : ''}
    <div class="tdel pad"><button class="tlink r" id="rdel">Delete this round</button></div>`; });
  const rn = $('#rname'); rn.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') rn.blur(); }; rn.oninput = () => { rn.size = Math.max(rn.value.length, 6); }; rn.onchange = () => { const v = rn.value.trim(); if (!v) { rn.value = r.name; return; } patch('rounds', r.id, { name: v }); };
  bindRows(E, render);
  $$('[data-rf]', E).forEach(b => b.onclick = () => { RVF.f = RVF.f === b.dataset.rf ? 'all' : b.dataset.rf; render(); });
  const rcl = $('#rclr', E); if (rcl) rcl.onclick = () => { RVF.f = 'all'; render(); };
  const rp = $('#rpick', E); if (rp) rp.onclick = e => { e.stopPropagation(); menuAt(rp, [{ h: 'Review rounds' }, ...rs.map(x => ({ html: `<span class="gl"></span>${esc(x.name)}<small>${esc(roundState(x))}</small>`, on: x.id === r.id, act: () => { RV.sel = x.id; render(); } }))]); };
  const hd = $('#hdec', E); if (hd) hd.onclick = e => { e.stopPropagation(); menuAt(hd, [{ h: 'Show' }, ...[['all', 'All signs', list.length], ['wait', 'Waiting', wt], ['ok', 'Approved', ok], ['chg', 'Changes requested', ch], ...(ccN ? [['cc', 'Copy from client', ccN]] : [])].map(([k, l, n]) => ({ html: `<span class="gl"></span>${l}<small>${n}</small>`, on: RVF.f === k, act: () => { RVF.f = k; render(); } }))]); };
  $$('[data-use]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const s = S.signs.get(b.dataset.use); const c = ccOf(s); if (!s || !c) return; patchSign(s.id, { copy: c.text, nc: 0 }, 'Copy from client in ' + r.name); toast(code(s) + ' now uses the client’s copy.', () => undo()); });
  const R_ = () => S.rounds.get(r.id);
  const setD = (s, d) => { const cur = { ...(R_().decisions || {}) }; const prev = cur[s.id]; cur[s.id] = { ...(prev || {}), d: d === 'ok' ? 'approve' : 'change', at: now(), by: S.me || '', prevSt: prev && prev.prevSt != null ? prev.prevSt : s.st }; put('rounds', { ...R_(), decisions: cur }); if (d === 'ok' && s.st === 'Draft') patchSign(s.id, { st: 'Approved' }, 'Approved by client in ' + r.name); if (d === 'chg' && s.st === 'Approved') patchSign(s.id, { st: 'Draft' }, 'Change requested in ' + r.name); };
  $$('[data-ok]', E).forEach(b => b.onclick = e => { e.stopPropagation(); setD(S.signs.get(b.dataset.ok), 'ok'); });
  $$('[data-chg]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const id = b.dataset.chg; setD(S.signs.get(id), 'chg'); setTimeout(() => { const c = $(`[data-cm="${id}"]`); if (c) c.focus(); }, 60); });
  $$('[data-clr]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const s = S.signs.get(b.dataset.clr); const cur = { ...(R_().decisions || {}) }; const d = cur[s.id]; delete cur[s.id]; put('rounds', { ...R_(), decisions: cur }); if (d && d.prevSt && d.prevSt !== s.st) patchSign(s.id, { st: d.prevSt }, 'Decision undone in ' + r.name); });
  $$('[data-mv]', E).forEach(b => b.onclick = e => { e.stopPropagation(); settleMove(r.id, b.dataset.mv, true); });
  $$('[data-keep]', E).forEach(b => b.onclick = e => { e.stopPropagation(); settleMove(r.id, b.dataset.keep, false); });
  $$('[data-out]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const old = R_(); if (old.live && !old.sentAt) patch('rounds', r.id, { out: [...(old.out || []), b.dataset.out] }); else patch('rounds', r.id, { signs: (old.signs || old.insts || []).filter(x => x !== b.dataset.out) }); toast(code(S.signs.get(b.dataset.out)) + ' taken out of ' + r.name + '.', () => undo()); });
  $$('[data-cm]', E).forEach(i => { i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') { const v = i.value.trim(); if (v) addComment({ round: r.id, sign: i.dataset.cm, text: v }); i.value = ''; i.blur(); } if (e.key === 'Escape') i.blur(); }; });
  const ga = $('#gadd'); ga.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') { const v = ga.value.trim(); if (v) addComment({ round: r.id, text: v }); ga.value = ''; } if (e.key === 'Escape') ga.blur(); };
  $$('[data-gx]', E).forEach(b => b.onclick = () => { const c = S.comments.get(b.dataset.gx); delDoc('comments', c.id); toast('Comment removed.', () => put('comments', c)); });
  $$('[data-rsel]', E).forEach(x => x.onclick = () => { RV.sel = x.dataset.rsel; E.scrollTop = 0; render(); });
  const aa = $('#apAll'); if (aa) aa.onclick = () => { const w = list.filter(s => dOf(s) === 'wait'); w.forEach(s => setD(s, 'ok')); toast(nOf(w.length, 'sign') + ' approved.', () => undo()); };
  $('#newR').onclick = newRound;
  const addIn = ids => { const o = R_(); if (o.live && !o.sentAt) patch('rounds', r.id, { out: (o.out || []).filter(x => !ids.includes(x)) }); else patch('rounds', r.id, { signs: [...(o.signs || []), ...ids] }); };
  const ad = $('#addSigns'); if (ad) ad.onclick = e => { e.stopPropagation(); menuAt(ad, [{ html: '<span class="gl">+</span>Add all ' + others.length, act: () => addIn(others.map(s => s.id)) }, { sep: 1 }, ...others.slice(0, 60).map(s => ({ html: `<span class="gl">${esc(code(s))}</span>${esc(sTitle(s))}`, act: () => addIn([s.id]) }))]); };
  $('#rdel').onclick = async () => { if (!await confirmBox('Delete ' + r.name + '?', 'Its decisions and comments go too. Signs are not changed.', 'Delete round')) return; [...S.comments.values()].filter(c => c.round === r.id).forEach(c => delDoc('comments', c.id)); delDoc('rounds', r.id); RV.sel = null; toast(r.name + ' deleted.', () => undo()); };
  pageEnd('review');
}
newRound = async function () {
  /* start a round: name it, then choose what goes in. Everything, only what is not approved yet, or pick by hand */
  const all = liveSigns().filter(s => s.st !== 'Complete').sort(byCode); const prev = roundsSorted()[0];
  const okIn = id => { const d = prev && decOf(prev, id); return d && d.d === 'approve'; };
  const pick = new Set(all.map(s => s.id));
  const row = s => `<label class="nrs"><input type="checkbox" data-nr="${s.id}" ${pick.has(s.id) ? 'checked' : ''}><span class="mono">${esc(code(s))}</span><span class="t">${esc(sTitle(s))}</span><span class="st">${okIn(s.id) ? 'Approved in ' + esc(prev.name) : esc(stLbl(s.st))}</span></label>`;
  const { el, close } = modal(`<h2>Start a new round</h2><div class="mfields"><label><span>Name</span><input id="nrn" value="Round ${S.rounds.size + 1}"></label></div>
    <div class="nrq"><span>Which signs go in this round?</span><div class="seg"><button data-pre="all" class="on">Every sign</button><button data-pre="open">Only signs not yet approved</button><button data-pre="none">Choose signs</button></div></div>
    <div class="nrl">${revGroups(all).map(({ t, g }) => { return g.length ? `<div class="nrh">${t ? esc(pluralName(t.name)) : 'Marked locations'}</div>` + g.map(row).join('') : ''; }).join('') || '<p class="soft">No signs on the plan yet. Signs you mark join this round automatically until you share it.</p>'}</div>
    <p class="soft nrn">Signs you add before sharing join this round automatically. Approvals from earlier rounds carry over.</p>
    <div class="mfoot"><button class="btn" data-close>Cancel</button><button class="btn red" id="nrgo">Start round <span class="mono" id="nrc">${pick.size}</span></button></div>`, { wide: true });
  const sync = () => { $$('[data-nr]', el).forEach(c => c.checked = pick.has(c.dataset.nr)); $('#nrc', el).textContent = pick.size; };
  $$('[data-pre]', el).forEach(b => b.onclick = () => { $$('[data-pre]', el).forEach(x => x.classList.toggle('on', x === b)); pick.clear(); const k = b.dataset.pre; all.forEach(s => { if (k === 'all' || (k === 'open' && !okIn(s.id) && s.st === 'Draft')) pick.add(s.id); }); sync(); });
  $$('[data-nr]', el).forEach(c => c.onchange = () => { if (c.checked) pick.add(c.dataset.nr); else pick.delete(c.dataset.nr); $$('[data-pre]', el).forEach(x => x.classList.remove('on')); $('#nrc', el).textContent = pick.size; });
  $('#nrn', el).onkeydown = e => e.stopPropagation();
  $('#nrgo', el).onclick = () => {
    const decisions = {}; if (prev) for (const s of all) { const d = decOf(prev, s.id); if (d && d.d === 'approve' && pick.has(s.id)) decisions[s.id] = { ...d, carried: 1 }; }
    const r = { id: uid('r'), name: $('#nrn', el).value.trim() || 'Review', created: now(), live: 1, signs: [], out: all.filter(s => !pick.has(s.id)).map(s => s.id), decisions };
    close(); put('rounds', r); RV.sel = r.id; RVF.f = 'all'; render();
    toast(`${r.name} started with ${nOf(pick.size, 'sign')}.`, () => { delDoc('rounds', r.id); RV.sel = null; render(); });
  };
};

/* ---------- Production ---------- */
/* ---------- Production (overhaul, Dec 13) ----------
   Purpose: get every sign specced, made and installed. Work happens by sign type within each phase, because that is how
   sign writers quote, draw and make. Each type in a phase has a step tracker; ticking steps moves the signs' own system
   status (Issued, Complete), so the plan, Index, Review and exports all agree. No page-only statuses.
   Data: t.prod[phaseId] = { issued, shop, proof, made, installed } (timestamps). Phase: { who, due (install by), issued }.
   Sign: s.snag (install snag note). Old t.proof 'approved' still reads as a ticked proof step. */
/* no shop drawings step: Daymark doesn't usually get them (Vic, Dec 13) */
/* Approved, Artworked and Installed come from the signs' own statuses, so they always match Index and Review. Issued, Proof and Made sit on the type (Vic, Dec 13) */
const PSTEP = [['approved', 'Approved'], ['artworked', 'Artworked'], ['issued', 'Issued'], ['proof', 'Proof'], ['installed', 'Installed']];
const artWait = s => !(typeOf(s.t) || {}).artLink || !artDone(s);
const prodReady = s => s.st === 'Artworked' && !prodIssues(s).length && !artWait(s);
/* Installed is never stored on the type: it is true only when every sign in that type and phase is installed (Complete). Vic, Dec 13 */
const SSTEP = { approved: 1, artworked: 2, installed: 4 }; const srank = s => Math.max(0, STAT.indexOf(s.st || 'Draft'));
const sstepN = (l, id) => l.filter(s => srank(s) >= SSTEP[id]).length;
const tprod = (t, ph) => { const o = { ...(((t && t.prod) || {})[ph] || {}) }; Object.keys(SSTEP).forEach(k => delete o[k]); if (!o.proof && t && t.proof === 'approved') o.proof = 1; const l = t ? liveSigns().filter(s => s.t === t.letter && phOf(s) === ph) : []; if (l.length) Object.keys(SSTEP).forEach(k => { if (sstepN(l, k) === l.length) o[k] = 1; }); return o; };
/* how far it is out the door: -1 not issued, 0 issued, 1 proofed (being made), 2 installed. No made step (Vic, Dec 13) */
const tstage = (t, ph) => { const o = tprod(t, ph); return o.installed ? 2 : o.proof ? 1 : o.issued ? 0 : -1; };
const daysAgo = ts => Math.max(0, Math.floor((now() - ts) / 864e5));
const nzDate = v => v ? new Date(typeof v === 'number' ? v : v + 'T00:00').toLocaleDateString('en-NZ', { day: 'numeric', month: 'short' }) : '';
function typeState(t, l) {
  /* what stands between this type and going out: spec gaps, artwork folder, client approval, artworking */
  const gaps = typeGaps(t); const noLink = !t.artLink; const waitClient = l.filter(s => (s.st || 'Draft') === 'Draft'); const toArt = l.filter(s => s.st === 'Approved'); const sgaps = l.filter(s => prodIssues(s).some(x => !/^Type needs/.test(x)));
  return { gaps, noLink, waitClient, toArt, sgaps, ready: !gaps.length && !noLink && !waitClient.length && !toArt.length && !sgaps.length };
}
function setStep(t, ph, k, l) {
  /* steps don't always happen in order (Vic, Dec 13): each one ticks on or off by itself. Installed ticks every sign installed, or back to Issued */
  const id = PSTEP[k][0];
  if (SSTEP[id]) { /* sign steps move every sign up to that status, or back one below it */
    const r = SSTEP[id], on = sstepN(l, id) < l.length, back = STAT[r === 4 ? 3 : r - 1];
    l.forEach(s => { const sr = srank(s); if (on && sr < r) patchSign(s.id, { st: STAT[r] }, 'Status: ' + stLbl(s.st || 'Draft') + ' → ' + stLbl(STAT[r])); if (!on && sr >= r && (r === 4 || sr < 3)) patchSign(s.id, { st: back }, 'Status: ' + stLbl(s.st) + ' → ' + stLbl(back)); });
    return on; }
  const o = { ...(((t.prod || {})[ph]) || {}) }; delete o.installed; const on = !o[id]; if (on) o[id] = now(); else delete o[id];
  const prod = { ...(t.prod || {}) }; prod[ph] = o; put('types', { ...typeOf(t.letter), prod });
  if (on && id === 'issued') l.filter(s => s.st === 'Artworked').forEach(s => patchSign(s.id, { st: 'Issued' }, 'Status: Artworked → Issued'));
  return on;
}
async function askArtLink(L) { const t = typeOf(L); const v = await ask('Artwork link for ' + pluralName(t.name), [{ label: 'Dropbox folder for this sign type. Keep all its artwork in this one folder for the sign writer.', value: t.artLink || '', ph: 'https://www.dropbox.com/…' }], 'Save link'); if (!v) return; put('types', { ...typeOf(L), artLink: v[0] }); toast(v[0] ? 'Artwork link saved.' : 'Artwork link removed.', () => undo()); }
function renderProduction() {
  /* each row reads left to right: the sign type, where it's at, the one next step, progress (Vic, Dec 13) */
  const { B, R, E } = pageFrame(); const typed = liveSigns().filter(s => s.t);
  R.style.display = 'none'; R.innerHTML = ''; PR.open = PR.open || new Set();
  const phs = phases(); const pf = PR.pf || ''; const nq = l => l.reduce((n, x) => n + qtyOf(x), 0);
  const units = []; for (const p of phs) for (const t of typesSorted()) { const l = typed.filter(s => s.t === t.letter && phOf(s) === p.id).sort(byCode); if (l.length) units.push({ p, t, l, st: typeState(t, l), k: tstage(t, p.id) }); }
  const cls = u => u.k >= 2 ? 'done' : u.k >= 0 ? 'prog' : u.st.ready ? 'ready' : 'block';
  const cnt = { block: 0, ready: 0, prog: 0, done: 0 }; units.forEach(u => cnt[cls(u)]++);
  const PFTIP = { block: 'Waiting on the client, artwork or spec', ready: 'Approved, artworked and specced. Ready to send to the sign writer', prog: 'With the sign writer or being made', done: 'Installed on site' };
  const stat = (k, n, l, red) => `<button class="sf${red && n ? ' c' : ''}${pf === k ? ' on' : ''}" data-pf="${k}" data-tip="${pf === k ? 'Showing just these. Click to show everything' : PFTIP[k] + '. Click to show just these'}"><b>${n}</b> ${l}</button>`;
  const stats = `<div class="pstat"><button class="sf${!pf ? ' on' : ''}" data-pf="" data-tip="Every sign with a sign type, counting quantities. Click to show everything"><b>${nq(typed)}</b> to make</button>${stat('block', cnt.block, 'not ready', 1)}${stat('ready', cnt.ready, 'ready to issue')}${stat('prog', cnt.prog, 'in production')}${stat('done', cnt.done, 'installed')}${info('pd.nums')}</div>`;
  const key = u => esc(u.t.letter) + '|' + u.p.id;
  /* where it's at, in plain words, and the single next step as a button */
  const where = u => { const st = u.st, sn = u.l.filter(s => s.snag).length, o = tprod(u.t, u.p.id), who = u.p.who || 'the sign writer';
    const ni = u.l.filter(s => s.st === 'Complete').length; if (ni && ni < u.l.length) return `${ni} of ${u.l.length} installed` + (sn ? `<span class="fx"> · ${nOf(sn, 'snag')}</span>` : '');
    if (o.installed) return sn ? `<span class="fx">Installed, ${nOf(sn, 'snag')}</span>` : `Installed ${esc(nzDate(o.installed))}`;
    if (u.k === 1) return 'Being made' + (u.p.due ? `<span class="na"> · install by ${esc(nzDate(u.p.due))}</span>` : '');
    if (u.k === 0) return `With ${esc(who)}`;
    if (st.ready) return 'Ready to issue';
    if (st.waitClient.length) return '<span class="fx">Waiting on client</span>'; if (st.noLink || st.toArt.length) return '<span class="fx">Needs artwork</span>'; if (st.gaps.length) return '<span class="fx">Needs spec</span>'; return '<span class="fx">Needs heights</span>'; };
  /* every open job for a type, in the order to do them. The first is the button; the rest sit in a menu so they can be actioned too */
  /* open jobs for a type, in the order Daymark works: client approval, artwork, then spec and heights, then snags. Only the next production step is listed; the dots cover the rest (Vic, Dec 13) */
  const todos = u => { const st = u.st, sn = u.l.filter(s => s.snag), L = u.t.letter, ph = u.p.id, o = tprod(u.t, ph), T = [];
    const open = (sel) => () => { PR.open.add(L + '|' + ph); render(); setTimeout(() => { const x = $(sel); if (x) { x.scrollIntoView({ block: 'center' }); x.click(); } }, 60); };
    const stepAt = id => PSTEP.findIndex(x => x[0] === id); const left = id => u.l.length - sstepN(u.l, id);
    const step = (id, l, a, fn) => { const i = stepAt(id); T.push({ l, a: a || `data-step="${esc(L)}|${ph}|${i}"`, fn: fn || (() => setStep(typeOf(L), ph, i, u.l)), step: 1 }); };
    if (!o.approved) step('approved', 'Get client approval (' + left('approved') + ')', 'data-goto="review"', () => setStage('review'));
    { const fb = typeof openFb === 'function' ? u.l.reduce((n, x) => n + openFb(x.id), 0) : 0; if (fb) T.push({ l: 'Action client feedback (' + fb + ')', fn: () => { RVF.f = 'todo'; setStage('review'); } }); }
    if (st.noLink) T.push({ l: 'Add artwork folder', a: `data-art="${esc(L)}"`, fn: () => askArtLink(L) });
    if (!o.artworked) step('artworked', 'Mark ' + left('artworked') + ' artworked');
    st.gaps.forEach(g => T.push({ l: 'Add ' + g.toLowerCase(), a: `data-fix="${esc(L)}|${esc(g)}"`, fn: () => goFix(L, g) }));
    if (st.sgaps.length) T.push({ l: 'Add heights (' + st.sgaps.length + ')', fn: open(`.ie[data-ie="h"][data-sid="${st.sgaps[0].id}"]`) });
    if (sn.length) T.push({ l: 'Fix ' + nOf(sn.length, 'snag'), fn: open(`.ie[data-ie="snag"][data-sid="${sn[0].id}"]`) });
    const nx = ['issued', 'proof', 'installed'].find(id => !o[id]);
    if (nx) step(nx, nx === 'issued' ? 'Mark issued' : nx === 'proof' ? 'Proof approved' : left('installed') < u.l.length ? 'Mark ' + left('installed') + ' installed' : 'Mark all installed');
    return T; };
  /* each row: where it's at in words, and the one next step. The full list sits inside the row (Vic, Dec 22) */
  const nextBtn = u => { const T = todos(u), k = key(u); return `<span class="tyw">${where(u)}</span>${T.length ? `<button class="pnext" data-td="${k}|0" data-tip="${T.length > 1 ? 'Do this next. Open the row to see all ' + T.length + ' jobs' : 'The last job for this sign type'}">${esc(T[0].l)} →</button>` : ''}`; };
  /* the full to do list sits at the top of the open row, each job one click (Vic, Dec 13) */
  /* the to-do list stays folded until you choose to look: the row already shows the next job */
  const todoList = u => { const T = todos(u), k = key(u); if (!T.length) return ''; PR.todo = PR.todo || new Set(); const op = PR.todo.has(k);
    return `<div class="ptodo${op ? ' open' : ''}"><span></span><button class="tdtog" data-tdx="${k}" aria-expanded="${op}" data-tip="Every open job for this sign type, in the order to do them">${CHEV}<span>To do</span><b>${T.length}</b></button>${op ? `<ol>${T.map((x, i) => `<li><button class="tlink" data-td="${k}|${i}"><i></i>${esc(x.l)}</button></li>`).join('')}</ol>` : ''}</div>`; };
  const dots = u => `<span class="pdg">${PSTEP.map(([id, l], i) => { const o = tprod(u.t, u.p.id); const on = !!o[id]; const n = SSTEP[id] ? sstepN(u.l, id) : 0; const part = !on && n > 0; const at = typeof o[id] === 'number' && o[id] > 1 ? nzDate(o[id]) : ''; const tip = SSTEP[id] ? `${n} of ${u.l.length} ${id === 'approved' ? 'approved by the client' : id}. Click to ${on ? 'move them back' : 'mark them all ' + id}` : on ? l + (at ? ', ' + at : '') + '. Click to untick' : 'Tick ' + l.toLowerCase(); return `<button class="pc${on ? ' on' : part ? ' part' : ''}" data-step="${key(u)}|${i}" title="${esc(tip)}"><i></i></button>`; }).join('')}</span>`;
  const loc = s => esc([plansSorted().length > 1 ? planName(s.plan) : '', (zoneOf(s) || {}).name].filter(Boolean).join(', ')) || '<span class="na">Not in a zone</span>';
  /* the spec slot names what's really missing: the sign type's spec first, then the height (Vic, Dec 22) */
  const specCell = s => { const g = prodIssues(s).filter(x => /^Type needs/.test(x)).map(x => x.replace(/^Type needs /, ''));
    if (g.length) return `<span class="hc"><button class="tlink fx spfx" data-specfix="${esc(s.t)}|${esc(typeGaps(typeOf(s.t), altOf(s))[0] || '')}" title="Still to add to the sign type: ${esc(g.join(', '))}${s.h ? '' : ', and this sign’s height'}">Spec not set</button></span>`;
    return `<span class="hc mono"><span class="ie" data-ie="h" data-sid="${s.id}" title="Mounting height above finished floor level. Click to edit">${s.h ? esc(s.h) + '<i>mm AFFL</i>' : '<span class="fx">Height not set</span>'}</span></span>`; };
  const signRow = s => `<div class="${rowCls(s)} ps" data-id="${s.id}">${chk(s)}<span></span><span class="sc"><span class="cd">${esc(code(s))}</span><span class="ie" data-ie="what" data-sid="${s.id}" title="Click to edit">${esc(s.what || 'No name yet')}</span>${noteTxt(s)}</span><span class="zh"><span class="zn">${loc(s)}</span><span class="hs">${specCell(s)}${stBtn(s)}</span></span><span class="is"><label class="inst" data-tip="Tick once this sign is up on site"><input type="checkbox" data-inst="${s.id}"${s.st === 'Complete' ? ' checked' : ''}><span>Installed</span></label><span class="sn"><span class="ie" data-ie="snag" data-sid="${s.id}" title="Note a fault found on site, eg. scratched or wrong height">${s.snag ? `<span class="fx">${esc(s.snag)}</span>` : '<span class="na">Add snag</span>'}</span></span></span></div>`;
  const unitRow = u => { const op = PR.open.has(u.t.letter + '|' + u.p.id); return `<div class="prw pt u-${cls(u)}" data-ty="${esc(u.t.letter)}"><button class="tyx" data-open="${key(u)}" aria-expanded="${op}" title="${op ? 'Hide' : 'Show'} its signs">${CHEV}</button><span class="tyn">${tpillOf(u.t)}<b>${esc(pluralName(u.t.name))}</b><sup>${nq(u.l)}</sup></span><span class="tyb">${nextBtn(u)}</span>${dots(u)}<span class="tya">${u.t.artLink ? `<a class="tlink mid" href="${esc(safeUrl(u.t.artLink))}" target="_blank" rel="noopener" data-tip="Open this sign type’s artwork folder">Artwork ↗</a>` : ''}<button class="tlink mid" data-tph="${key(u)}" data-opener title="Move this sign type, or the signs you've ticked, to another phase">Move to phase${CHEV}</button></span></div>${op ? `<div class="psub">${todoList(u)}${u.l.map(signRow).join('')}</div>` : ''}`; };
  const blocks = phs.map(p => {
    const us = units.filter(u => u.p.id === p.id); const shown = us.filter(u => !pf || cls(u) === pf);
    const rd = us.filter(u => cls(u) === 'ready').length; const out = us.filter(u => u.k >= 0).length; const allOut = us.length && out === us.length;
    const when = p.issued || Math.min(...us.map(u => tprod(u.t, p.id).issued).filter(x => typeof x === 'number'));
    return `<section class="phb" data-phase="${p.id}"><div class="phh1"><h2>${esc(p.name)}</h2>
      <span class="phw"><span class="pe" data-phwho="${p.id}" title="Click to set the sign writer">${p.who ? esc(p.who) : '<span class="na">Add sign writer</span>'}</span><span class="dot">·</span><span class="pe" data-phdue="${p.id}" title="Click to set the install date">${p.due ? 'Install by ' + esc(nzDate(p.due)) : '<span class="na">Add install date</span>'}</span>${us.length ? `<span class="dot">·</span><span class="na">${out} of ${us.length} issued</span>` : ''}</span>
      <span class="phact">${allOut ? `<span class="phdone">${ARTK}Issued${isFinite(when) ? ' ' + esc(nzDate(when)) : ''}</span>` : rd ? `<button class="btn pri" data-phiss="${p.id}" data-tip="Mark the sign types that are ready as issued to ${esc(p.who || 'the sign writer')}">Issue ${rd} ready</button>` : ''}</span></div>
      <div class="phdw"><textarea class="phdesc" data-phdesc="${p.id}" rows="1" placeholder="What’s in this phase? eg. Entry and glass manifestation, installed before the pool opens" data-tip="A short description of this phase. The client sees it too">${esc(p.desc || '')}</textarea></div>
      ${us.length ? `<div class="pch pt"><span></span><span></span><span>Sign type</span><span class="tdh">Where it’s at · next step</span><span class="pdh pdg">${PSTEP.map(([, l]) => `<span>${l}</span>`).join('')}</span><span></span></div>` + (shown.length ? shown.map(unitRow).join('') : '<div class="pempty sm">Nothing here matches.</div>') : `<div class="pempty sm">No signs in this phase yet. Use Move on a sign type, or right-click signs, to bring them in.</div>`}</section>`;
  }).join('');
  /* a timeline of the phases: each one runs from when it went out (or today) to its install date. The bar fills as
     its signs are installed; the red line is today. Drag a phase to reorder, double-click to rename (Vic, Dec 22) */
  const dOf = v => v ? (typeof v === 'number' ? v : new Date(v + 'T00:00').getTime()) : 0;
  const T0 = now(), span = phs.map(p => { const us = units.filter(u => u.p.id === p.id); const iss = us.map(u => tprod(u.t, p.id).issued).filter(x => typeof x === 'number'); const start = dOf(p.issued) || (iss.length ? Math.min(...iss) : 0); return { p, us, start, due: dOf(p.due) }; });
  const ds = span.flatMap(x => [x.start, x.due]).filter(Boolean); const lo = Math.min(T0, ...ds) - 7 * 864e5, hi = Math.max(T0 + 30 * 864e5, ...ds) + 7 * 864e5; const X = v => ((v - lo) / (hi - lo) * 100).toFixed(2) + '%';
  const months = []; { const d = new Date(lo); d.setDate(1); d.setMonth(d.getMonth() + 1); while (d.getTime() < hi) { months.push(d.getTime()); d.setMonth(d.getMonth() + 1); } }
  const nav = `<section class="ptl"><div class="ptlh"><h3>Timeline</h3></div>
    <div class="ptlg"><div class="ptlr ptlax"><span></span><div class="ptlt">${months.map(m => `<i style="left:${X(m)}"><b>${new Date(m).toLocaleDateString('en-NZ', { month: 'short' })}</b></i>`).join('')}<em class="ptoday" style="left:${X(T0)}"><b>Today</b></em></div><span></span></div>
    ${span.map(({ p, us, start, due }, i) => { const n = us.reduce((a, u) => a + u.l.length, 0), inst = us.reduce((a, u) => a + u.l.filter(s => s.st === 'Complete').length, 0); const out = us.filter(u => u.k >= 0).length;
      const st = n && inst === n ? 'done' : out ? 'make' : 'plan'; const lab = { done: 'Installed', make: 'In production', plan: 'In design' }[st];
      const a = start || T0, b = due || 0;
      return `<div class="ptlr" data-goph="${p.id}"><div class="phi" draggable="true" data-phi="${p.id}" title="Drag to reorder. Double-click to rename."><span class="pn">${String(i + 1).padStart(2, '0')}</span><span class="nm"${p.desc ? ` data-tip="${esc(p.desc)}"` : ''}>${esc(p.name)}<small>${n ? `${inst} of ${n} installed` : 'No signs yet'}</small></span>${phs.length > 1 ? `<button class="phx" data-phrm="${p.id}" title="Remove ${esc(p.name)}" aria-label="Remove phase">×</button>` : ''}</div>
        <div class="ptlt">${months.map(m => `<i style="left:${X(m)}"></i>`).join('')}<em class="ptoday" style="left:${X(T0)}"></em>${b ? `<span class="ptlb ${st}" data-tip="${start ? 'From ' + esc(nzDate(start)) + ', when it went out' : 'From today'}, to install by ${esc(nzDate(b))}. Fills as signs are installed. Click to go to this phase" style="left:${X(Math.min(a, b))};width:calc(${X(Math.max(a, b))} - ${X(Math.min(a, b))})"><i style="width:${n ? Math.round(inst / n * 100) : 0}%"></i></span><span class="ptld" style="left:${X(b)}">${esc(nzDate(b))}</span>` : `<span class="ptlnd" data-phdue="${p.id}">Add an install date</span>`}</div>
        <span class="ptls ${st}" data-tip="${{ done: 'Every sign in this phase is installed', make: 'Some or all of this phase is with the sign writer', plan: 'Nothing sent to the sign writer yet' }[st]}">${lab}</span></div>`; }).join('')}<div class="ptlr ptladd"><button class="tlink" id="addph2"><span class="pn">${String(phs.length + 1).padStart(2, '0')}</span>+ Add a phase</button><span class="na">Split the job into stages, eg. by area, supplier or install date.</span><span></span></div></div></section>`;
  const pj = proj(), stOn = pj.statusOn !== false;
  const pnote = `<div class="pnote"><div class="pnl"><b>Where we’re up to</b><span class="pnd">${pj.statusAt ? 'Updated ' + new Date(pj.statusAt).toLocaleDateString('en-NZ', { day: 'numeric', month: 'short', year: 'numeric' }) : 'A note on the whole project, not one sign'}</span><button class="tog${stOn ? ' on' : ''}" id="pnon" title="Print this note on the cover of each PDF export"><i></i>On export covers</button></div><textarea id="pnt" rows="2" placeholder="Add a note">${esc(pj.status || '')}</textarea></div>`;
  keepScroll(E, () => { E.innerHTML = phead('Production', null, esc(helpLine('production')), stats) + pnote
    + nav + `<div class="prgrid pr1"><div class="prmain">${typed.length ? blocks : `<div class="pempty">No signs to make yet.<small>Signs show here once they have a sign type.</small></div>`}</div></div>`; });
  bindRows(E, render);
  { const ta = $('#pnt', E); const fit = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 2 + 'px'; }; fit(); ta.oninput = fit;
    ta.onblur = () => { const v = ta.value.trim(); if (v !== (proj().status || '')) { patchProject({ status: v, statusAt: now() }); render(); } };
    $('#pnon', E).onclick = () => { patchProject({ statusOn: proj().statusOn === false }); render(); }; }
  $$('[data-pf]', E).forEach(b => b.onclick = () => { PR.pf = PR.pf === b.dataset.pf ? '' : b.dataset.pf; render(); });
  const unitOf = (L, ph) => units.find(u => u.t.letter === L && u.p.id === ph);
  $$('[data-step]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const [L, ph, k] = b.dataset.step.split('|'); const u = unitOf(L, ph); if (!u) return; const on = setStep(u.t, ph, +k, u.l); toast(pluralName(u.t.name) + ': ' + PSTEP[+k][1].toLowerCase() + (on ? ' ticked.' : ' unticked.'), () => undo()); });
  $$('[data-tdx]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const k = b.dataset.tdx; PR.todo = PR.todo || new Set(); PR.todo.has(k) ? PR.todo.delete(k) : PR.todo.add(k); renderProduction(); });
  $$('[data-td]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const [L, ph, i] = b.dataset.td.split('|'); const u = unitOf(L, ph); if (!u) return; const x = todos(u)[+i]; if (x) x.fn(); });
  $$('[data-more]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const [L, ph] = b.dataset.more.split('|'); const u = unitOf(L, ph); if (!u) return; menuAt(b, [{ h: pluralName(u.t.name) + ', still to do' }, ...todos(u).slice(1).map(x => ({ html: `<span class="gl">${x.step ? '○' : '→'}</span>${esc(x.l)}`, act: x.fn }))]); });
  $$('[data-open]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const k = b.dataset.open; PR.open.has(k) && (b.classList.contains('tyx') || b.dataset.tdo) ? PR.open.delete(k) : PR.open.add(k); render(); });
  $$('[data-tph]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const [L, ph] = b.dataset.tph.split('|'); const u = unitOf(L, ph); if (!u) return; const picked = u.l.filter(s => PG.sel.has(s.id)); const ids = (picked.length ? picked : u.l).map(s => s.id); menuAt(b, [{ h: picked.length ? 'Move ' + nOf(picked.length, 'ticked sign') : 'Move all ' + nOf(u.l.length, 'sign') }, ...phaseItems(p => movePhase(ids, p), ph).slice(1)]); });
  $$('[data-artd]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const [L, ph] = b.dataset.artd.split('|'); const u = unitOf(L, ph); if (!u) return; u.st.toArt.forEach(s => patchSign(s.id, { st: 'Artworked' }, 'Status: Approved by client → Artworked')); toast(nOf(u.st.toArt.length, 'sign') + ' marked artworked.', () => undo()); });
  $$('[data-inst]', E).forEach(i => { i.onclick = e => e.stopPropagation(); i.onchange = () => { const s = S.signs.get(i.dataset.inst); patchSign(s.id, { st: i.checked ? 'Complete' : 'Issued' }, i.checked ? 'Installed' : 'Not installed yet'); }; });
  const savePh = (id, f) => savePhases(phases().map(x => x.id === id ? { ...x, ...f } : x));
  /* phase line: click the sign writer or install date to change it in place */
  $$('.pe[data-phwho]', E).forEach(c => c.onclick = e => { e.stopPropagation(); if (c.querySelector('input')) return; const p = phases().find(x => x.id === c.dataset.phwho); const i = document.createElement('input'); i.className = 'iein'; i.value = p.who || ''; i.placeholder = 'eg. Signworks Hamilton'; c.innerHTML = ''; c.appendChild(i); i.focus(); let d = 0; const fin = sv => { if (d) return; d = 1; if (sv && i.value.trim() !== (p.who || '')) savePh(p.id, { who: i.value.trim() }); render(); }; i.onkeydown = ev => { ev.stopPropagation(); if (ev.key === 'Enter') fin(1); if (ev.key === 'Escape') fin(0); }; i.onblur = () => fin(1); });
  $$('.pe[data-phdue]', E).forEach(c => c.onclick = e => { e.stopPropagation(); if (c.querySelector('input')) return; const p = phases().find(x => x.id === c.dataset.phdue); const i = document.createElement('input'); i.type = 'date'; i.className = 'iein mono'; i.value = p.due || ''; c.innerHTML = ''; c.appendChild(i); i.focus(); try { i.showPicker(); } catch (x) { } let d = 0; const fin = sv => { if (d) return; d = 1; if (sv && i.value !== (p.due || '')) savePh(p.id, { due: i.value }); render(); }; i.onchange = () => fin(1); i.onkeydown = ev => { ev.stopPropagation(); if (ev.key === 'Escape') fin(0); }; i.onblur = () => fin(1); });
  $$('[data-phiss]', E).forEach(b => b.onclick = () => { const id = b.dataset.phiss; const us = units.filter(u => u.p.id === id && cls(u) === 'ready'); us.forEach(u => setStep(u.t, id, 0, u.l)); savePh(id, { issued: now() }); toast(nOf(us.length, 'sign type') + ' issued.', () => undo()); });
  $$('[data-snagok]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const s = S.signs.get(b.dataset.snagok); patchSign(s.id, { snag: '', snagLog: [...(s.snagLog || []), { t: s.snag, fixed: now() }], ...(s.fsnag ? { f: 0, fsnag: 0 } : {}) }, 'Snag fixed: ' + s.snag); toast(code(s) + ' snag fixed.', () => undo()); });
  const removePhase = async id => { const L = phases(); const p = L.find(x => x.id === id); const rest = L.filter(x => x.id !== id); const to = rest.find(x => x.id === 'ph1') || rest[0]; const l = liveSigns().filter(s => phOf(s) === id); if (!await confirmBox('Remove ' + p.name + '?', l.length ? nOf(l.length, 'sign') + ' in it move to ' + to.name + '. The signs stay.' : 'It has no signs in it.', 'Remove phase')) return; l.forEach(s => patchSign(s.id, { ph: to.id }, 'Phase: ' + p.name + ' removed, moved to ' + to.name)); savePhases(rest); toast(p.name + ' removed.', () => undo()); };
  $$('[data-phrm]', E).forEach(b => { b.onpointerdown = e => e.stopPropagation(); b.onclick = e => { e.stopPropagation(); removePhase(b.dataset.phrm); }; });
  { let drag = null; const clr = () => $$('.phi', E).forEach(x => x.classList.remove('dropa', 'dropb'));
    $$('.phi', E).forEach(it => { it.onclick = e => { if (e.target.closest('.phx')) return; const b = $(`.phb[data-phase="${it.dataset.phi}"]`, E); if (b) b.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
      it.ondragstart = e => { drag = it.dataset.phi; it.classList.add('dragging'); try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', drag); } catch (x) { } };
      it.ondragend = () => { drag = null; it.classList.remove('dragging'); clr(); };
      it.ondragover = e => { if (!drag || drag === it.dataset.phi) return; e.preventDefault(); const r = it.getBoundingClientRect(); clr(); it.classList.add(e.clientY > r.top + r.height / 2 ? 'dropa' : 'dropb'); };
      it.ondrop = e => { e.preventDefault(); if (!drag) return; const r = it.getBoundingClientRect(); const after = e.clientY > r.top + r.height / 2; const L = phases(); const mv = L.find(x => x.id === drag); const rest = L.filter(x => x.id !== drag); const k = rest.findIndex(x => x.id === it.dataset.phi) + (after ? 1 : 0); rest.splice(k, 0, mv); drag = null; clr(); if (rest.map(x => x.id).join() !== L.map(x => x.id).join()) { savePhases(rest); toast(mv.name + ' moved.', () => undo()); } }; }); }
  $$('.ptlnd[data-phdue]', E).forEach(c => c.onclick = e => { e.stopPropagation(); const t = $(`.pe[data-phdue="${c.dataset.phdue}"]`, E); if (t) { t.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(() => t.click(), 250); } });
  $$('.ptlr[data-goph] .ptlt', E).forEach(c => c.onclick = e => { if (e.target.closest('.ptlnd')) return; const b = $(`.phb[data-phase="${c.parentElement.dataset.goph}"]`, E); if (b) b.scrollIntoView({ block: 'start', behavior: 'smooth' }); });
  $$('[data-phdesc]', E).forEach(t => { const fit = () => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; }; fit(); t.oninput = fit;
    t.onblur = () => { const v = t.value.trim(); const L = phases(); const p = L.find(x => x.id === t.dataset.phdesc); if (!p || v === (p.desc || '')) return; savePhases(L.map(x => x.id === p.id ? { ...x, desc: v } : x)); toast(v ? 'Phase description saved.' : 'Phase description removed.', () => undo()); }; });
  const ap2 = $('#addph2', E); if (ap2) ap2.onclick = async () => { const id = await newPhase(); if (id) { toast(phName(id) + ' added. Set its install date, then use Move on a sign type to bring signs in.'); setTimeout(() => { const b = $(`.phb[data-phase="${id}"]`); if (b) b.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 120); } };
  $$('.phi', E).forEach(it => it.ondblclick = async () => { const p = phases().find(x => x.id === it.dataset.phi); const v = await ask('Rename phase', [{ label: 'Name', value: p.name }]); if (v && v[0]) savePh(p.id, { name: v[0] }); });
  $$('[data-specfix]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const [L, g] = b.dataset.specfix.split('|'); goFix(L, g); });
  const ap = $('#addph', E); if (ap) ap.onclick = async () => { const id = await newPhase(); if (id) toast(phName(id) + ' added. Use Move to phase on a sign type to bring signs in.'); };
  $$('[data-art]', E).forEach(b => b.onclick = async e => { e.stopPropagation(); const t = typeOf(b.dataset.art); const old = t.artLink || ''; const v = await ask('Artwork link for ' + pluralName(t.name), [{ label: 'Dropbox folder for this sign type. Keep all its artwork in this one folder for the sign writer.', value: old, ph: 'https://www.dropbox.com/…' }], 'Save link'); if (!v) return; put('types', { ...typeOf(t.letter), artLink: v[0] }); toast(v[0] ? 'Artwork link saved.' : 'Artwork link removed.', () => undo()); });
  pageEnd('production');
}
movePhase = function (ids, ph) { const n = ids.filter(id => { const s = S.signs.get(id); return s && phOf(s) !== ph; }); n.forEach(id => { const s = S.signs.get(id); patchSign(id, { ph }, 'Phase: ' + phName(phOf(s)) + ' → ' + phName(ph)); }); PG.sel.clear(); toast(nOf(n.length, 'sign') + ' moved to ' + phName(ph) + '.', n.length ? () => undo() : null); render(); };

/* ---------- client view (#review-<pid>): the plan screen, read and decide only ---------- */
renderClient = function () {
  const main = $('#main'); const r = clientRound();
  if (!r) { if (C.pv) { C.pv.destroy(); C.pv = null; } main.innerHTML = `<section class="view wk on"><div class="float psheet"><div class="psh"><div><h1>Nothing to review yet</h1><p>Daymark hasn’t shared a review round for this project yet. You’ll get a link when it’s ready.</p></div></div></div></section>`; return; }
  const list = rSigns(r); const plans = [...new Set(list.map(s => s.plan))].map(id => S.plans.get(id)).filter(Boolean);
  if (!C.plan || !plans.some(p => p.id === C.plan)) C.plan = (plans[0] || {}).id;
  if (!main.querySelector('#stage.cview')) {
    main.innerHTML = `<section class="stage cview lon" id="stage">
      <div class="float" id="zoompill"><button id="czout" aria-label="Zoom out" title="Zoom out">[−]</button><span class="pct" id="czv">100%</span><button id="czin" aria-label="Zoom in" title="Zoom in">[+]</button><button id="czfit" title="Fit the plan">Fit</button></div>
      <div class="float" id="plist"><div class="lh"><b>Signs</b><sup id="ccount"></sup></div><div class="cintro" id="cintro"></div><div class="tree" id="ctree"></div><div class="rfoot" id="cfoot"></div></div>
      <div class="float" id="plbar"><div class="pltabs" id="cpltabs"></div></div>
      <div class="float" id="hint"></div>
      <aside class="float" id="insp"></aside></section>`;
    if (C.pv) C.pv.destroy();
    C.pv = new PlanView($('#stage'), pv => { const rr = clientRound(); if (!rr) return ''; let s = marksSvg(pv, C.plan, { noNotes: true }); for (const x of rSigns(rr)) if (x.plan === C.plan) { const d = decOf(rr, x.id); const one = (q, k) => pinSvg(pv, q, { k, sel: C.sel === x.id, hover: C.hover === x.id, bad: !!(d && d.d === 'change') }); s += one(x, (x.more || []).length ? -1 : null) + (x.more || []).map((m, i) => one({ ...x, x: m[0], y: m[1] }, i)).join(''); if (d && d.pos) s += moveGhost(pv, x, d.pos, 'New position'); } $('#czv') && ($('#czv').textContent = Math.round(pv.V.z / pv.target().z * 100) + '%'); return s; });
    C.pv.inset = { l: 452, r: 16, t: 68, b: 68 };
    const st = $('#stage');
    st.addEventListener('wheel', e => { if (e.target.closest('#insp,#plist,.menu')) return; C.pv.wheel(e); }, { passive: false });
    let drag = null;
    st.addEventListener('pointerdown', e => { if (e.target.closest('.float,.menu')) return;
      if (C.pick) { const rc = st.getBoundingClientRect(); const rr = clientRound(); const sid = C.pick; const d = decOf(rr, sid) || {}; put('rounds', { ...rr, decisions: { ...(rr.decisions || {}), [sid]: { ...d, d: 'change', at: now(), by: S.me || '', pos: [C.pv.bx(e.clientX - rc.left), C.pv.by(e.clientY - rc.top)], posDone: '' } } }); const sg = S.signs.get(sid); if (sg && sg.st === 'Approved') patchSign(sid, { st: 'Draft' }, 'Change asked by client in ' + rr.name); C.pick = null; toast('New position marked. Add a comment if it helps.'); renderClient(); return; }
      const g = e.target.closest('g[data-id]'); if (g) { C.sel = g.dataset.id; renderClient(); return; } drag = { s: [e.clientX, e.clientY], v: { ...C.pv.V } }; st.setPointerCapture(e.pointerId); });
    st.addEventListener('pointermove', e => { if (!drag) { const g = e.target.closest('g[data-id]'); const h = g && !e.target.closest('.float') ? g.dataset.id : null; if (h !== C.hover) { C.hover = h; C.pv.draw(); cRowHover(h, true); } return; } C.pv.V.x = drag.v.x + e.clientX - drag.s[0]; C.pv.V.y = drag.v.y + e.clientY - drag.s[1]; C.pv.draw(); });
    st.addEventListener('pointerup', e => { if (drag && Math.hypot(e.clientX - drag.s[0], e.clientY - drag.s[1]) < 4) { C.sel = null; renderClient(); } drag = null; });
    $('#czin').onclick = () => C.pv.zoomBy(1.4); $('#czout').onclick = () => C.pv.zoomBy(1 / 1.4); $('#czfit').onclick = () => C.pv.fit(true);
    setTimeout(() => C.pv && C.pv.fit(false), 30);
  }
  const st = $('#stage'); st.classList.toggle('picking', !!C.pick);
  $('#hint').innerHTML = C.pick ? `<b class="mp">Mark the new position</b>Click the plan where ${esc(code(S.signs.get(C.pick)))} should go. Esc to cancel.` : ''; $('#hint').classList.toggle('on', !!C.pick);
  const pl = S.plans.get(C.plan);
  $('#cpltabs').innerHTML = plans.map(p => `<div class="ptab ${p.id === C.plan ? 'on' : ''}"><button class="ptn" data-cpl="${p.id}">${esc(p.name)}</button></div>`).join('');
  $$('[data-cpl]').forEach(b => b.onclick = () => { C.plan = b.dataset.cpl; C.sel = null; C.pv.fitted = null; renderClient(); setTimeout(() => C.pv.fit(true), 20); });
  if (pl) C.pv.setLayers(revLayers(lastRev(pl)), 'c' + pl.id, lastRev(pl).wo);
  const c = roundCounts(r); const ok = c.a, ch = c.c, wt = c.w;
  $('#ccount').textContent = list.length;
  $('#cintro').innerHTML = `<h2>${esc(r.name)}</h2><p>${esc(helpLine('client'))}</p>${aboutBtn('client')}<div class="rstat"><span><b>${ok}</b> approved</span><span class="${ch ? 'c' : ''}"><b>${ch}</b> ${ch === 1 ? 'change' : 'changes'}</span><span><b>${wt}</b> to review</span></div><div class="rprog"><i class="ok" style="flex:${ok}"></i><i class="ch" style="flex:${ch}"></i><i class="wt" style="flex:${wt}"></i></div>`;
  $('#ctree').innerHTML = revGroups(list).map(({ t, g: l }) => { return `<section class="lsec"><div class="lg">${t ? tpillOf(t) : '<span class="tp un">·</span>'}<span>${t ? esc(pluralName(t.name)) : 'Sign type to be confirmed'}</span><sup>${l.length}</sup></div>${subList(t, l, s => { const d = decOf(r, s.id); return `<button class="lr${C.sel === s.id ? ' on' : ''}" data-row="${s.id}"><span class="c">${esc(code(s))}</span><span class="t">${esc(s.what || (s.t ? 'No name yet' : 'Not described yet'))}</span>${d ? (d.d === 'approve' ? '<i class="cdk ok" title="Approved">✓</i>' : '<i class="f" title="Change requested"></i>') : '<i></i>'}<span class="m">${s.copy ? '“' + esc(String(s.copy).replace(/\n+/g, ' / ')) + '” · ' : ''}${d ? (d.d === 'approve' ? 'Approved' : '<span class="fx">Change requested</span>') : 'To review'}</span></button>`; })}</section>`; }).join('');
  /* the client works through the signs, then sends their review once, so Daymark gets one clear moment (Vic, Dec 13) */
  $('#cfoot').innerHTML = (c.n && ok === c.n) ? '<div class="cdone">Every sign is approved. Thank you.</div>' : r.submittedAt ? `<div class="cdone">Sent to Daymark ${esc(nzDate(r.submittedAt))}. You can still make changes.</div>${wt ? `<button class="tlink" id="capprove">Approve the rest (${wt})</button>` : ''}` : `<button class="btn red" id="csub">Send my review to Daymark</button>${wt ? `<button class="tlink" id="capprove" title="Approves every sign you haven't decided on yet">Approve the rest (${wt})</button>` : ''}`;
  const csb = $('#csub'); if (csb) csb.onclick = async () => { if (wt && !await confirmBox('Send your review?', nOf(wt, 'sign') + ' still ' + (wt === 1 ? 'has' : 'have') + ' no decision. You can come back and finish them later.', 'Send review')) return; sendMyAnswers(); toast('Sent to Daymark. Thank you.'); };
  $$('#ctree [data-row]').forEach(x => { x.onmouseenter = () => { C.hover = x.dataset.row; C.pv.draw(); }; x.onmouseleave = () => { C.hover = null; C.pv.draw(); }; });
  if (C.hover) cRowHover(C.hover);
  $$('#ctree [data-row]').forEach(x => { x.onclick = () => { C.sel = x.dataset.row; const s = S.signs.get(C.sel); if (s.plan !== C.plan) { C.plan = s.plan; C.pv.fitted = null; } renderClient(); const z = C.pv.V.z; const I = C.pv.inset; C.pv.glide({ z, x: I.l + (C.pv.W - I.l - I.r) / 2 - s.x * z, y: I.t + (C.pv.H - I.t - I.b) / 2 - s.y * z }); }; });
  const ca = $('#capprove'); if (ca) ca.onclick = () => { const rr = clientRound(); const d = { ...(rr.decisions || {}) }; rSigns(rr).forEach(s => { if (!d[s.id]) { d[s.id] = { d: 'approve', at: now(), by: S.me || '' }; if (s.st === 'Draft') patchSign(s.id, { st: 'Approved' }, 'Approved by client in ' + rr.name); } }); put('rounds', { ...rr, decisions: d, approvedAt: now() }); toast('Round approved. Thank you.'); };
  C.pv.inset = { l: 452, r: C.sel ? 452 : 16, t: 68, b: 68 };
  renderClientInsp(r); C.pv.draw(); autoAbout();
};
renderClientInsp = function (r) {
  const el = $('#insp'); const s = C.sel && S.signs.get(C.sel); el.classList.toggle('open', !!s); if (!s) return;
  const t = typeOf(s.t), d = decOf(r, s.id), sp = effSpec(s), a = altOf(s), z = zoneOf(s); const coms = [...S.comments.values()].filter(x => x.round === r.id && x.sign === s.id && !x.note).sort((x, y) => x.at - y.at);
  const ev = elev(signDims(s), 326, 140);
  el.innerHTML = `<div class="perf"></div><div class="in">
    <div class="hdr"><div><div class="code">${esc(code(s))}${a ? `<sup>${esc(a.name)}</sup>` : ''}</div><div class="zn">${t ? esc(t.name) : 'Sign'} · ${z ? esc(z.name) : esc(planName(s.plan))}</div></div><button class="x" id="cix" aria-label="Close" title="Close">×</button></div>
    <div class="acts iact cdec"><button class="pill${d && d.d === 'approve' ? ' apon' : ''}" data-d="approve">${d && d.d === 'approve' ? '✓ Approved' : 'Approve'}</button><button class="pill${d && d.d === 'change' ? ' flagon' : ''}" data-d="change">${d && d.d === 'change' ? 'Change requested' : 'Request a change'}</button></div>
    ${s.what ? `<div class="sec"><div class="lab">Sign</div><div class="ro big">${esc(s.what)}</div></div>` : ''}
    <div class="sec"><div class="lab">${s.copyB ? 'Wording, side A' : 'Wording'}${info('c.word')}</div><div class="ro">${s.nc ? '<span class="mid">No wording on this sign</span>' : esc(s.copy || '') || '<span class="mid">Not written yet</span>'}</div>${s.tr ? `<div class="lab ccl">${esc(s.trLang || 'Translation')}</div><div class="ro">${esc(s.tr)}</div>` : ''}${s.gfx ? `<div class="lab ccl">Graphics</div><div class="ro">${esc(s.gfx)}</div>` : ''}<div class="lab ccl">Your wording</div><textarea class="fld ccw" id="ccw" rows="2" placeholder="${s.copy ? 'If this isn’t right, type what it should say' : 'Type what this sign should say, line by line as it reads on the sign.'}">${esc(((r.ccopy || {})[s.id] || {}).text || '')}</textarea>${s.copyB ? `<div class="lab" style="margin-top:12px">Wording, side B</div><div class="ro">${esc(s.copyB)}</div>` : ''}${s.icon || s.dir ? `<div class="icro">${ico(s.icon, 26)}${arr(s.dir, 20)}</div>` : ''}</div>
    ${d && d.d === 'change' ? `<div class="sec"><div class="lab">Position</div>${d.pos ? `<p class="ro">New position marked on the plan.</p><div class="fres"><button class="tlink" id="cmv">Mark again</button><button class="tlink mid" id="cmvx">Remove the mark</button></div>` : `<p class="help">If the sign should go somewhere else, mark the spot on the plan.${info('c.pos')}</p><button class="tlink" id="cmv">Mark the new position</button>`}</div>` : ''}
    ${ev || Object.keys(sp).some(k => sp[k]) ? `<div class="sec"><div class="lab"><span>Size and position</span></div>${ev ? `<div class="celev">${ev}</div>` : ''}${Object.keys(sp).filter(k => sp[k] && /size|faces|mount/i.test(k)).map(k => `<div class="kv"><span>${esc(k)}</span><span class="${/size/i.test(k) ? 'mono' : ''}">${esc(sp[k])}</span></div>`).join('')}${s.h ? `<div class="kv"><span>Height</span><span class="mono">${s.h} mm AFFL</span></div>` : ''}</div>` : ''}
    <div class="sec"><div class="lab">Comments</div>${coms.map(x => `<div class="cmt ro"><b>${x.client || x.src ? 'You' : 'Daymark'}</b> ${esc(x.text)}${x.done ? `<div class="rep"><b>Daymark</b> ${esc(x.reply || 'Done')}</div>` : ''}</div>`).join('')}<textarea class="fld" id="cct" rows="2" placeholder="${d && d.d === 'change' ? 'Describe the change needed' : 'Add a comment'}"></textarea><div class="fres"><button class="tlink" id="ccs">Post comment</button></div></div>
  </div>`;
  $('#cix').onclick = () => { C.sel = null; renderClient(); };
  $$('[data-d]', el).forEach(b => b.onclick = () => { const rr = clientRound(); const prev = decOf(rr, s.id) || {}; put('rounds', { ...rr, decisions: { ...(rr.decisions || {}), [s.id]: { ...prev, d: b.dataset.d, at: now(), by: S.me || '' } } }); if (b.dataset.d === 'approve' && s.st === 'Draft') patchSign(s.id, { st: 'Approved' }, 'Approved by client in ' + rr.name); else if (b.dataset.d === 'change') patchSign(s.id, s.st === 'Approved' ? { st: 'Draft' } : {}, 'Change asked by client in ' + rr.name); if (b.dataset.d === 'change') { setTimeout(() => { const f = $('#cct'); if (f) f.focus(); }, 60); toast('Describe the change, then post it.'); } else toast(code(s) + ' approved.'); });
  const ct = $('#cct'); ct.onkeydown = e => e.stopPropagation();
  const cw = $('#ccw'); if (cw) { cw.onkeydown = e => e.stopPropagation(); cw.onchange = () => { const rr = clientRound(); const v = cw.value.replace(/\s+$/, ''); const cc = { ...(rr.ccopy || {}) }; if (v) cc[s.id] = { text: v, at: now(), by: S.me || '' }; else delete cc[s.id]; put('rounds', { ...rr, ccopy: cc }); toast(v ? 'Wording saved. Daymark can see it now.' : 'Your wording was removed.'); }; }
  const mv = $('#cmv'); if (mv) mv.onclick = () => { C.pick = s.id; renderClient(); };
  const mx = $('#cmvx'); if (mx) mx.onclick = () => { const rr = clientRound(); const d0 = decOf(rr, s.id); const { pos, posDone, ...rest } = d0; put('rounds', { ...rr, decisions: { ...rr.decisions, [s.id]: rest } }); };
  $('#ccs').onclick = () => { const v = ct.value.trim(); if (!v) return ct.focus(); addComment({ round: r.id, sign: s.id, text: v }); toast('Comment posted.'); };
};
document.addEventListener('keydown', e => { if (S.client && e.key === 'Escape' && C.pick) { C.pick = null; renderClient(); } });

/* ---------- zone, shading, note and line card (shell look, v10 data) ---------- */
const MCOL = ['#0B0B0B', '#E62626', '#2B8CC4', '#202D85', '#2E9E5B', '#C9822B', '#8A4FB3', '#5C5C58'];
renderMarkInsp = function (el, m) {
  const label = mkLabel(m), isZ = m.kind === 'zone', isA = m.kind === 'area', col = m.color || '#0B0B0B';
  const inside = isZ ? liveSigns().filter(s => s.plan === m.level && inZone(s.x, s.y, m)).sort(byCode) : [];
  const showFill = isA || (isZ && m.shade);
  const nameKey = m.kind === 'note' ? 'text' : 'name';
  el.innerHTML = `<div class="perf"></div><div class="in">
    <div class="mhd"><div><div class="mk"><i style="background:${esc(col)}"></i>${label}</div><textarea class="ce mname" data-k="${nameKey}" rows="1" placeholder="${m.kind === 'note' ? 'Write the note' : isZ ? 'Name, eg. Foyer' : 'Name (optional)'}">${esc(m[nameKey] || '')}</textarea></div><button class="x" id="ix" title="Close (Esc)" aria-label="Close">×</button></div>
    ${isZ ? `<div class="sec"><div class="lab"><span>${nOf(inside.length, 'sign')} in this zone</span></div><div class="inz">${inside.map(q => `<button class="pill" data-go="${q.id}">${tpillOf(typeOf(q.t))}${esc(code(q))}</button>`).join('') || '<span class="help">None yet. Signs placed inside it take its name.</span>'}</div></div>` : ''}
    ${isZ && inside.length ? `<div class="sec zphase"><div class="lab"><span>Phase</span></div><button class="v" data-zph data-opener title="Move every sign in this zone to a phase">${esc(commonPhase(inside.map(q => q.id)) ? phName(commonPhase(inside.map(q => q.id))) : 'Mixed phases')}<svg class="chev" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.3"/></svg></button><p class="help">${inside.length === 1 ? 'Moves the sign in this zone.' : 'Moves all ' + inside.length + ' signs in this zone.'}</p></div>` : ''}
    ${true ? `<div class="sec"><div class="lab"><span>Colour</span></div><div class="sws">${MCOL.map(c => `<button data-c="${c}" class="${col.toLowerCase() === c.toLowerCase() ? 'on' : ''}" style="background:${c}" title="${c}" aria-label="${c}"></button>`).join('')}<label title="Custom colour"><input type="color" id="mcc" value="${esc(col)}">Custom</label></div></div>` : ''}
    ${m.kind === 'note' ? (() => { const SEG = (k, cur, opts) => `<div class="nseg">${opts.map(([v, l, ic]) => `<button data-nk="${k}" data-nv="${v}" class="${cur === v ? 'on' : ''}" title="${l}" aria-label="${l}">${ic || l}</button>`).join('')}</div>`; const box = m.nbox || (m.color ? 'fill' : 'line'); const A = d => `<svg viewBox="0 0 16 16" width="14" height="14"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`; return `<div class="sec"><div class="lab"><span>Box</span></div>${SEG('nbox', box, [['fill', 'Filled'], ['line', 'Outline'], ['none', 'Text only']])}</div>
    ${box === 'fill' ? `<div class="sec"><div class="lab"><span>Opacity</span></div><div class="rng"><input type="range" min="10" max="100" value="${m.alpha ?? 100}" id="malpha" aria-label="Opacity"><span id="mav">${m.alpha ?? 100}%</span></div></div>` : ''}
    <div class="sec"><div class="lab"><span>Note sits</span></div>${SEG('nanc', m.nanc || 'tr', [['tl', 'Above left', A('M12 12L4 4M4 10V4h6')], ['tr', 'Above right', A('M4 12l8-8M6 4h6v6')], ['bl', 'Below left', A('M12 4l-8 8M4 6v6h6')], ['br', 'Below right', A('M4 4l8 8M12 6v6H6')], ['c', 'On the point, no line', A('M8 3v10M3 8h10')]])}</div>
    <div class="sec"><div class="lab"><span>Covers</span></div><div class="ispan">${m.span ? `<span class="spl">${m.span.k === 'run' ? 'A run' : 'An area'}</span><button class="tlink" data-spr="${m.span.k}">Redraw</button><button class="tlink" id="spx">Remove</button>${spanStyle(m.span)}` : `<button class="tlink" data-spr="area">+ An area</button><button class="tlink" data-spr="run">+ A run</button>`}</div></div>
    <div class="sec"><div class="lab"><span>Text size</span></div>${SEG('nsz', String(m.nsz || 1), [['1', 'Small'], ['1.35', 'Medium'], ['1.75', 'Large']])}</div>`; })() : ''}
    ${isZ ? `<div class="sec"><button class="tog${m.shade ? ' on' : ''}" id="mshade"><i></i>Shade this zone</button></div>` : ''}
    ${m.kind === 'line' ? `<div class="sec"><button class="tog${m.dash ? ' on' : ''}" id="mdash"><i></i>Dashed line</button></div>` : ''}
    <div class="sec"><button class="tog${m.client !== false ? ' on' : ''}" id="mclient"><i></i>Client can see</button><p class="help">${m.client !== false ? 'Shows in exports and on the client’s review.' : 'Team only. Left out of exports and the client’s review.'}</p></div>
    ${isA ? `<div class="sec"><button class="tog${m.line ? ' on' : ''}" id="mline"><i></i>Outline</button>${m.line ? `<button class="tog${m.dash ? ' on' : ''}" id="mdash"><i></i>Dashed outline</button>` : ''}</div>` : ''}
    ${showFill ? `<div class="sec"><div class="lab"><span>Fill</span></div><div class="fills">${FILLS.map(([k, l]) => `<button data-f="${k}" class="${markFill(m).pat === k ? 'on' : ''}"><svg viewBox="0 0 60 30"><defs>${patDef('pv' + k, k, col, .9)}</defs><rect width="60" height="30" ${k === 'solid' ? `fill="${esc(col)}" fill-opacity=".5"` : `fill="url(#pv${k})"`}/></svg>${l}</button>`).join('')}</div></div>
    <div class="sec"><div class="lab"><span>Opacity</span></div><div class="rng"><input type="range" min="1" max="100" value="${m.alpha ?? 30}" id="malpha" aria-label="Opacity"><span id="mav">${m.alpha ?? 30}%</span></div></div>` : ''}
    ${m.shape ? `<div class="sec"><div class="help">Drag a corner square to resize. Hold Shift to keep its proportions. Drag the shape to move it.</div></div>` : m.pts || m.rect ? `<div class="sec"><div class="help">Drag a corner to reshape. Drag a small dot on an edge to add a corner. Double-click a corner to remove it. Drag the line to move the whole ${label.toLowerCase()}.${isZ ? ' Signs inside a zone take its name.' : isA ? ' Shading is only a highlight. It never changes which zone a sign is in.' : ''}</div></div>` : ''}
    <div class="foot"><span></span><button class="del" id="mdel">Delete ${label.toLowerCase()}</button></div></div>`;
  $('#ix', el).onclick = () => { P.mk = null; renderPlanStage(); };
  const nm = $('.mname', el); const fit = () => { nm.style.height = 'auto'; nm.style.height = nm.scrollHeight + 'px'; }; requestAnimationFrame(fit); nm.oninput = fit;
  nm.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); nm.blur(); } if (e.key === 'Escape') { nm.value = m[nameKey] || ''; nm.blur(); } };
  nm.onchange = () => { patch('marks', m.id, { [nameKey]: nm.value.trim() }); saved(); };
  $$('[data-c]', el).forEach(b => b.onclick = () => patch('marks', m.id, { color: b.dataset.c }));
  const cc = $('#mcc', el); if (cc) cc.onchange = () => patch('marks', m.id, { color: cc.value });
  const ms = $('#mshade', el); if (ms) ms.onclick = () => patch('marks', m.id, { shade: !m.shade });
  const mcl = $('#mclient', el); if (mcl) mcl.onclick = () => patch('marks', m.id, { client: m.client === false });
  { const ml = $('#mline', el); if (ml) ml.onclick = () => patch('marks', m.id, { line: m.line ? 0 : 1 }); }
  const md = $('#mdash', el); if (md) md.onclick = () => patch('marks', m.id, { dash: !m.dash });
  $$('[data-f]', el).forEach(b => b.onclick = () => patch('marks', m.id, { fill: b.dataset.f }));
  $$('[data-spr]', el).forEach(b => b.onclick = () => startSpan({ mid: m.id, k: b.dataset.spr }));
  bindSpanStyle(el, () => S.marks.get(m.id), v => patch('marks', m.id, { span: v }));
  { const x = $('#spx', el); if (x) x.onclick = () => patch('marks', m.id, { span: null }); }
  $$('[data-nk]', el).forEach(b => b.onclick = () => patch('marks', m.id, { [b.dataset.nk]: b.dataset.nk === 'nsz' ? +b.dataset.nv : b.dataset.nv }));
  const al = $('#malpha', el); if (al) { let orig = null; al.onkeydown = e => e.stopPropagation(); al.oninput = () => { const cur = S.marks.get(m.id); if (!orig) orig = JSON.parse(JSON.stringify(cur)); cur.alpha = +al.value; $('#mav', el).textContent = al.value + '%'; P.pv.draw(); }; al.onchange = () => { const cur = S.marks.get(m.id); const nw = { ...cur }; if (orig) S.marks.set(m.id, orig); orig = null; put('marks', nw); }; }
  { const zp = el.querySelector('[data-zph]'); if (zp) zp.onclick = () => menuAt(zp, phaseMenuFor(inside.map(q => q.id))); }
  $$('[data-go]', el).forEach(b => b.onclick = () => { const s = S.signs.get(b.dataset.go); P.mk = null; P.sel = new Set([s.id]); glideTo(s); renderPlanStage(); });
  $('#mdel', el).onclick = () => { delDoc('marks', m.id); P.mk = null; if (P.zoneF === m.id) P.zoneF = ''; renderPlanStage(); toast(label + ' deleted.', () => put('marks', m)); };
};

function cRowHover(id, fromPlan) {
  $$('#ctree [data-row].hov').forEach(r => r.classList.remove('hov')); if (!id) return;
  const r = $(`#ctree [data-row="${id}"]`); if (!r) return; r.classList.add('hov'); if (fromPlan) r.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
