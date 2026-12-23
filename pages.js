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
/* a filter in a column heading: label, chevron, and the chosen value as a pill */
const hf = (label, id, val) => `<button class="hf${val ? ' on' : ''}" id="${id}" data-opener>${label}${val ? `<b>${esc(val)}</b>` : ''}${CHEV}</button>`;
const pfoot = (n, of, id) => `<div class="pfoot">Showing ${n} of ${of} · <button class="tlink r" id="${id}">Clear filters</button></div>`;
function phead(title, n, intro, right = '') { return `<div class="psh">${aboutBtn(helpKey())}<div><h1>${title}${n != null ? `<sup>${n}</sup>` : ''}</h1>${intro ? `<p>${intro}</p>` : ''}</div><div class="psa">${right}</div></div>`; }
/* a foldable group: the heading folds its rows away (state shared with the plan list's helpers in core.js) */
function gsec(k, head, rows) { const h = head.replace(/^<div class="([^"]*)"/, (m, c) => `<div class="${c}" data-gk="${esc(k)}"`).replace('>', '>' + GCHEV); return `<section class="prsec gsec${LCOLL.has(k) ? ' coll' : ''}">${h}${rows}</section>`; }
function grpHead(t, ss, right = '') { const q = ss.reduce((n, x) => n + qtyOf(x), 0); return `<div class="pgh" data-drop="${t ? esc(t.letter) : ''}">${t ? tpillOf(t) : '<span class="tp un">·</span>'}<span>${t ? esc(pluralName(t.name)) : 'Marked locations'}</span><sup data-tip="${nOf(ss.length, 'sign')}">${ss.length}</sup>${t && q !== ss.length ? `<small class="pghq" data-tip="Counting quantities: some signs are made more than once">${q} to make</small>` : ''}<div class="r">${right}</div></div>`; }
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
  return `<div class="nm"><div class="t${nm ? '' : ' none'}"><i class="lic">${s.icon && ICONS[s.icon] ? ico(s.icon, 14) : ''}</i><span class="ie" data-ie="what" data-sid="${s.id}" title="Click to edit">${esc(nm || (s.t ? 'No name yet' : 'Not described yet'))}</span>${linkedOf(s).length ? `<i class="lkn" title="${linkedOf(s).length + 1} of the same sign: ${[s, ...linkedOf(s)].map(o => esc(code(o))).join(', ')}">${linkedOf(s).length + 1}</i>` : ''}</div>${s.f ? `<div class="fl" title="${esc(s.note || '')}">${FLAGF}${esc(s.note || 'Flagged, no note yet')}</div>` : ''}${noteTxt(s)}${extra}</div>${mid}<div class="cpy" data-cp="${s.id}" title="Click to edit the copy">${cp}</div>`;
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
  const row = (s, extra = '') => `<div class="${rowCls(s)} ixp" data-id="${s.id}">${chk(s)}<span class="cd">${esc(code(s))}${isOwn(s) ? OWNI : ''}</span>${nameCell(s, extra, `<span class="ty">${byZ ? (s.t ? tpillOf(typeOf(s.t)) + ' ' + esc(altName(s)) : '<i>Marked location</i>') : s.t && !((typeOf(s.t) || {}).alts || []).length ? '<span class="na" title="This sign type has no subtypes">–</span>' : esc(altName(s))}</span>`)}<span class="zn">${zoneTxt(s)}</span>${s.t ? `<button class="cellb phb" data-phm="${s.id}" data-opener title="Change the phase">${esc(phName(phOf(s)))}${CHEV}</button>` : '<span class="phb na">–</span>'}${stBtn(s)}<button class="gop" data-go="${s.id}" title="Show on plan (or double-click the row)" aria-label="Show on plan">${ARR}</button></div>`;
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
/* Installed is never stored on the type: it is true only when every sign in that type and phase is installed (Complete). Vic, Dec 13 */
const SSTEP = { approved: 1, artworked: 2, installed: 4 }; const srank = s => Math.max(0, STAT.indexOf(s.st || 'Draft'));
const sstepN = (l, id) => l.filter(s => srank(s) >= SSTEP[id]).length;
const tprod = (t, ph) => { const o = { ...(((t && t.prod) || {})[ph] || {}) }; Object.keys(SSTEP).forEach(k => delete o[k]); if (!o.proof && t && t.proof === 'approved') o.proof = 1; const l = t ? liveSigns().filter(s => s.t === t.letter && phOf(s) === ph) : []; if (l.length) Object.keys(SSTEP).forEach(k => { if (sstepN(l, k) === l.length) o[k] = 1; }); return o; };
/* how far it is out the door: -1 not issued, 0 issued, 1 proofed (being made), 2 installed. No made step (Vic, Dec 13) */
const tstage = (t, ph) => { const o = tprod(t, ph); return o.installed ? 2 : o.proof ? 1 : o.issued ? 0 : -1; };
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
  const dots = u => `<span class="pdg">${PSTEP.map(([id, l], i) => { const o = tprod(u.t, u.p.id); const on = !!o[id]; const n = SSTEP[id] ? sstepN(u.l, id) : 0; const part = !on && n > 0; const at = typeof o[id] === 'number' && o[id] > 1 ? nzDate(o[id]) : ''; const tip = SSTEP[id] ? `${n} of ${u.l.length} ${id === 'approved' ? 'approved by the client' : id}. Click to ${on ? 'move them back' : 'mark them all ' + id}` : on ? l + (at ? ', ' + at : '') + '. Click to untick' : 'Tick ' + l.toLowerCase(); return `<button class="pc${on ? ' on' : part ? ' part' : ''}" data-step="${key(u)}|${i}" title="${esc(tip)}"><i></i><small>${l}</small></button>`; }).join('')}</span>`;
  const loc = s => esc([plansSorted().length > 1 ? planName(s.plan) : '', (zoneOf(s) || {}).name].filter(Boolean).join(', ')) || '<span class="na">Not in a zone</span>';
  /* the spec slot names what's really missing: the sign type's spec first, then the height (Vic, Dec 22) */
  /* the spec column (Vic, Dec 23): if the sign type's spec or this sign's height is missing it says "Add spec" and takes you
     to the spec; when everything's there it shows the height, quietly */
  const specCell = s => { const g = prodIssues(s).filter(x => /^Type needs/.test(x)); const gap = typeGaps(typeOf(s.t), altOf(s))[0] || '';
    if (g.length || gap) return `<span class="hc"><button class="tlink spfx2" data-specfix="${esc(s.t)}|${esc(gap)}" title="Still to add to the sign type: ${esc(g.map(x => x.replace(/^Type needs /, '')).join(', ') || gap)}">Add spec →</button></span>`;
    return `<span class="hc"><span class="ie" data-ie="h" data-sid="${s.id}" title="Mounting height above finished floor level. Click to edit">${s.h ? esc(s.h) + ' <i class="mid">mm AFFL</i>' : '<span class="spfx2 h">Add height</span>'}</span></span>`; };
  const signRow = s => `<div class="${rowCls(s)} ps" data-id="${s.id}" draggable="true" data-sdrag="${s.id}">${chk(s)}<span></span><span class="sc"><span class="cd"><span class="tp sbp" style="${tpc(typeCol(typeOf(s.t)) || '#0B0B0B')}">${esc(code(s))}</span></span><span class="ie" data-ie="what" data-sid="${s.id}" title="Click to edit">${esc(s.what || 'No name yet')}</span>${noteTxt(s)}</span><span class="zh"><span class="zn">${loc(s)}</span><span class="hs">${specCell(s)}${stBtn(s)}</span></span><span class="is"><label class="inst" data-tip="Tick once this sign is up on site"><input type="checkbox" data-inst="${s.id}"${s.st === 'Complete' ? ' checked' : ''}><span>On site</span></label><span class="sn"><span class="ie" data-ie="snag" data-sid="${s.id}" title="Note a fault found on site, eg. scratched or wrong height">${s.snag ? `<span class="fx">${esc(s.snag)}</span>` : '<span class="na">Add snag</span>'}</span></span></span></div>`;
  const unitRow = u => { const op = PR.open.has(u.t.letter + '|' + u.p.id); return `<div class="prw pt u-${cls(u)}" data-ty="${esc(u.t.letter)}" draggable="true" data-udrag="${key(u)}"><button class="tyx" data-open="${key(u)}" aria-expanded="${op}" title="${op ? 'Hide' : 'Show'} its signs">${CHEV}</button><span class="tyn">${tpillOf(u.t)}<b>${esc(pluralName(u.t.name))}</b><sup>${nq(u.l)}</sup></span><span class="tyb">${nextBtn(u)}</span>${dots(u)}<span class="tya"><button class="p2more" data-tph="${key(u)}" data-opener aria-label="Move to another phase" data-tip="Move this sign type, or the signs you’ve ticked, to another phase">···</button></span></div>${op ? `<div class="psub">${u.t.artLink ? `<div class="p2art"><a class="tlink" href="${esc(safeUrl(u.t.artLink))}" target="_blank" rel="noopener">Open the artwork folder ↗</a></div>` : ''}${u.l.map(signRow).join('')}</div>` : ''}`; };
  const GRIP = '<svg viewBox="0 0 10 16" width="8" height="13"><g fill="currentColor"><circle cx="2.5" cy="3" r="1.4"/><circle cx="7.5" cy="3" r="1.4"/><circle cx="2.5" cy="8" r="1.4"/><circle cx="7.5" cy="8" r="1.4"/><circle cx="2.5" cy="13" r="1.4"/><circle cx="7.5" cy="13" r="1.4"/></g></svg>';
  /* Production, rebuilt (Vic, Dec 23): one order from overview to detail. A project line, the programme (phases as bars,
     key dates on one line, the full list folded away), then each phase: its name, four labelled facts on one grid,
     its description, and its sign types. Signs, artwork and moving stay folded inside each row until you need them */
  /* folded sections, remembered per project (Vic, Dec 23) */
  const FK = 'wm-prfold-' + S.pid; let FOLD = {}; try { FOLD = JSON.parse(localStorage.getItem(FK) || '{}'); } catch (e) { }
  const dOf = v => v ? (typeof v === 'number' ? v : new Date(v + 'T00:00').getTime()) : 0;
  const T0 = now(), pad2 = n => String(n).padStart(2, '0');
  const span = phs.map(p => { const us = units.filter(u => u.p.id === p.id); const iss = us.map(u => tprod(u.t, p.id).issued).filter(x => typeof x === 'number'); const n = us.reduce((a, u) => a + u.l.length, 0), inst = us.reduce((a, u) => a + u.l.filter(s => s.st === 'Complete').length, 0), out = us.filter(u => u.k >= 0).length;
    const st = n && inst === n ? 'done' : out ? 'make' : 'plan'; return { p, us, n, inst, out, st, start: dOf(p.issued) || (iss.length ? Math.min(...iss) : 0), due: dOf(p.due) }; });
  const STL = { done: 'Installed', make: 'In production', plan: 'In design' };
  const MS = (proj().ms || []).slice().sort((a, b) => (dOf(a.date) || 9e15) - (dOf(b.date) || 9e15));
  /* three kinds of date (Vic, Dec 23): when artwork goes to the sign writer, when it's installed, and the opening it all works back from */
  const OPEN = dOf(proj().opening);
  const ds = [...span.flatMap(x => [x.start, x.due, dOf(x.p.art), dOf(x.p.open)]), ...MS.map(m => dOf(m.date)), OPEN].filter(Boolean);
  const lo = Math.min(T0, ...ds) - 10 * 864e5, hi = Math.max(T0 + 45 * 864e5, ...ds) + 10 * 864e5; const X = v => ((v - lo) / (hi - lo) * 100).toFixed(2) + '%';
  const months = []; { const d = new Date(lo); d.setDate(1); d.setMonth(d.getMonth() + 1); while (d.getTime() < hi) { months.push(d.getTime()); d.setMonth(d.getMonth() + 1); } }
  const grid = `${months.map(m => `<i class="p2mo" style="left:${X(m)}"></i>`).join('')}<i class="p2td" style="left:${X(T0)}"></i>${OPEN ? `<i class="p2op" style="left:${X(OPEN)}"></i>` : ''}`;
  const late = m => { const d = dOf(m.date); return d && !m.done && d < T0 - 864e5; };
  const nextMs = MS.find(m => !m.done);

  /* where we're up to: one line, on the same left column as everything below */
  const pj = proj(), stOn = pj.statusOn !== false;
  const pnote = `<div class="p2row p2note"><div class="p2lab">Where we’re up to<small>${pj.statusAt ? 'Updated ' + esc(nzDate(pj.statusAt)) : 'For the team and the export covers'}</small></div>
    <textarea id="pnt" rows="1" placeholder="A short note on the whole project, eg. waiting on council consent for the pylon">${esc(pj.status || '')}</textarea>
    <button class="tog${stOn ? ' on' : ''}" id="pnon" data-tip="Print this note on the cover of each PDF export"><i></i>On covers</button></div>`;

  /* the programme */
  const phRow = (x, i) => { const { p, n, inst, st, start, due, out, us } = x; const a = start || T0; const art = dOf(p.art);
    const issued = us.length && out === us.length; const artLate = art && !issued && art < T0 - 864e5; const dueLate = due && n && inst < n && due < T0 - 864e5;
    const lo2 = Math.min(a, art || a, due || a), mid = art && due ? Math.min(Math.max(art, lo2), due) : 0;
    const seg = (f, t, c, tip) => t > f ? `<span class="p2bar ${c}" style="left:${X(f)};width:calc(${X(t)} - ${X(f)})" data-tip="${esc(tip)}"></span>` : '';
    const bars = due ? (art && !issued && art > a
      ? seg(lo2, mid, 'dm' + (artLate ? ' late' : ''), `With Daymark: artwork to the sign writer by ${nzDate(art)}`) + seg(mid, due, 'sw ' + st, `With ${p.who || 'the sign writer'}: installed by ${nzDate(due)}`)
      : seg(Math.min(a, due), Math.max(a, due), 'sw ' + st, `${p.name}: ${issued ? 'with ' + (p.who || 'the sign writer') : 'from ' + (start ? nzDate(start) : 'today')}, installed by ${nzDate(due)}`)) : '';
    return `<div class="p2row p2tl" data-phrow="${p.id}"><div class="p2lab"><span class="p2grip" draggable="true" data-phdrag="${p.id}" data-tip="Drag to reorder phases">${GRIP}</span><button class="p2go" data-gophase="${p.id}" title="Go to ${esc(p.name)}"><span class="p2n">${pad2(i + 1)}</span>${esc(p.name)}</button><small>${artLate ? '<span class="p2late">Artwork overdue</span> · ' : dueLate ? '<span class="p2late">Install overdue</span> · ' : ''}${STL[st]}${n ? ' · ' + inst + ' of ' + n + ' installed' : ''}</small></div>
      <div class="p2tr">${grid}${bars}${art ? `<button class="p2art${issued ? ' done' : artLate ? ' late' : ''}" style="left:${X(art)}" data-phart="${p.id}" data-tip="Artwork to the sign writer by ${esc(nzDate(art))}${issued ? ' · issued' : artLate ? ' · overdue' : ''}. Click to change"><b>${esc(nzDate(art))}</b></button>` : ''}${dOf(p.open) ? `<button class="p2opn" style="left:${X(dOf(p.open))}" data-phopen="${p.id}" data-tip="Opens ${esc(nzDate(dOf(p.open)))}. Click to change"><svg viewBox="0 0 12 14" width="11" height="13" aria-hidden="true"><path d="M1.5 13V1.5h8l-2 3 2 3h-8" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg><b>Opens ${esc(nzDate(dOf(p.open)))}</b></button>` : ''}${due ? `<button class="p2dt${dueLate ? ' late' : ''}" style="left:${X(due)}" data-phdue="${p.id}" data-tip="Installed by. Click to change">${esc(nzDate(due))}</button>` : `<span class="p2add">${art ? '' : `<button data-phart="${p.id}">Set the sign writer date</button> · `}<button data-phdue="${p.id}">Set the install date</button></span>`}</div></div>`; };
  const msLine = `<div class="p2row p2tl p2kd"><div class="p2lab"><button class="p2go" id="msTog" aria-expanded="${PR.msOpen ?? !MS.length}">${CHEV}Key dates</button><small>${MS.length ? (nextMs ? (late(nextMs) ? '<span class="p2late">Overdue:</span> ' : 'Next: ') + esc(nextMs.name) : 'All done') : 'None yet'}</small></div>
    <div class="p2tr">${grid}${MS.filter(m => m.date).map(m => `<button class="p2ms${m.done ? ' done' : ''}${late(m) ? ' late' : ''}" style="left:${X(dOf(m.date))}" data-msdate="${m.id}" data-tip="${esc(m.name)}, ${esc(nzDate(dOf(m.date)))}${m.done ? ' · done' : late(m) ? ' · overdue' : ''}. Click to change the date"></button>`).join('')}</div></div>`;
  const msOpen = PR.msOpen ?? !MS.length; const msList = msOpen ? `<div class="p2ms-l">${MS.map(m => `<div class="p2msr${m.done ? ' done' : ''}${late(m) ? ' late' : ''}"><button class="p2ck${m.done ? ' on' : ''}" data-msdone="${m.id}" aria-label="${m.done ? 'Mark not done' : 'Mark done'}">${m.done ? ARTK : ''}</button><span class="p2msn" data-msname="${m.id}" title="Double-click to rename">${esc(m.name)}</span><button class="p2msd" data-msdate="${m.id}">${m.date ? esc(nzDate(dOf(m.date))) : 'Add a date'}</button><button class="p2x" data-msrm="${m.id}" aria-label="Remove ${esc(m.name)}" title="Remove">×</button></div>`).join('')}
      <div class="p2msr p2msa"><span></span><span><button class="tlink" id="addms">+ Add a key date</button>${MS.length ? '' : ` <span class="mid">or</span> <button class="tlink" id="msdef">add the usual ones</button>`}</span><span></span><span></span></div></div>` : '';
  /* the first month gets its label at the left edge too, so the space before today reads as time, not a gap */
  const m0 = new Date(lo); const lead = `<b class="p2mol first" style="left:0">${m0.toLocaleDateString('en-NZ', { month: 'short' })}</b>`;
  const months2 = lead + months.map(m => `<b class="p2mol" style="left:${X(m)}">${new Date(m).toLocaleDateString('en-NZ', { month: 'short' })}</b>`).join('');
  const pFold = !FOLD['o:prog'], nLate = MS.filter(late).length;
  /* Production, take 3 (Vic, Dec 23): you land on your phases. The programme is one button away, not in the way */
  const allOpen = phs.every(x => FOLD['o:' + x.id]);
  const kdLine = [OPEN ? `<button class="tlink" id="opset" data-tip="When the whole facility opens. Click to change">Facility opens ${esc(nzDate(OPEN))}</button>` : `<button class="tlink mid" id="opset" data-tip="When the whole facility opens. Each phase can have its own opening date too">+ Set the facility opening date</button>`,
    nextMs ? `${late(nextMs) ? '<span class="p2late">Overdue:</span>&nbsp;' : 'Next:&nbsp;'}${esc(nextMs.name)}${nextMs.date ? ', ' + esc(nzDate(dOf(nextMs.date))) : ''}` : ''].filter(Boolean).join('<i>·</i>');
  const bar = `<div class="p2bar2"><div class="p2bt"><h2>Phases<sup>${phs.length}</sup></h2><p class="p2kdl">${kdLine}</p></div>
    <span class="p2tools"><button class="btn sm${pFold ? '' : ' on'}" data-fold="o:prog" aria-expanded="${!pFold}">${CHEV}${pFold ? 'Show programme' : 'Hide programme'}${nLate && pFold ? ` <b class="p2late">${nLate} overdue</b>` : ''}</button>${typed.length ? `<button class="btn sm" id="mvopen" data-tip="Move a whole zone, a whole sign type or single signs to another phase">Move signs</button>` : ''}<button class="btn sm" id="addph2">+ Add a phase</button></span></div>
    ${phs.length > 1 ? `<div class="p2hint"><span>Drag a phase by its handle to reorder. Drag a sign type onto a phase to move it.</span><button class="tlink mid" id="foldall">${allOpen ? 'Close all' : 'Open all'}</button></div>` : ''}`;
  const prog = pFold ? '' : `<section class="p2prog"><div class="p2row p2ax"><div class="p2lab"><h3>Programme</h3></div><div class="p2tr">${months2}<b class="p2tdl" style="left:${X(T0)}">Today</b>${OPEN ? `<b class="p2opl${(OPEN - lo) / (hi - lo) > .8 ? ' r' : ''}" style="left:${X(OPEN)}">Facility opens</b>` : ''}</div></div>
    ${span.map(phRow).join('')}${msLine}${msList}
    <div class="p2row p2foot"><div class="p2lab"></div><div class="p2fr"><span class="p2leg"><span><i class="lg dm"></i>With Daymark</span><span><i class="lg sw"></i>With the sign writer</span><span><i class="lg ar"></i>Artwork to sign writer by</span><span><i class="lg in"></i>Installed by</span><span><i class="lg fl"></i>Opens</span>${OPEN ? '<span><i class="lg op"></i>Facility opens</span>' : ''}</span></div></div></section>`;

  /* each phase */
  const blocks = span.map(({ p, us, out, n, inst, st }, i) => {
    const shown = us.filter(u => !pf || cls(u) === pf);
    const rd = us.filter(u => cls(u) === 'ready').length; const allOut = us.length && out === us.length;
    const when = p.issued || Math.min(...us.map(u => tprod(u.t, p.id).issued).filter(x => typeof x === 'number'));
    const hold = { client: 0, art: 0, spec: 0, h: 0, snag: 0 }; us.forEach(u => { hold.client += u.st.waitClient.length; hold.art += u.st.toArt.length; hold.spec += u.st.gaps.length ? u.l.length : 0; hold.h += u.st.sgaps.length; hold.snag += u.l.filter(x => x.snag).length; });
    const todo = [[hold.client, 'client approval'], [hold.art, 'artwork'], [hold.spec, 'spec'], [hold.h, 'height'], [hold.snag, 'snag']].filter(x => x[0]).map(([n, l]) => `${n} ${l}`).join(' · ');
    const fd = !FOLD['o:' + p.id]; /* phases start closed: land on the list of phases, open the one you need (Vic, Dec 23) */
    const artLate = p.art && !allOut && dOf(p.art) < T0 - 864e5, dueLate = p.due && n && inst < n && dOf(p.due) < T0 - 864e5;
    return `<section class="p2sec${fd ? ' fold' : ''}" data-phase="${p.id}">
      <div class="p2head" data-phrow="${p.id}"><span class="p2grip" draggable="true" data-phdrag="${p.id}" data-tip="Drag to reorder phases">${GRIP}</span>
        <button class="p2hb" data-fold="o:${p.id}" aria-expanded="${!fd}"><span class="p2num">${i + 1}</span><span class="p2ht"><b class="p2pn" data-phi="${p.id}" title="Double-click to rename">${esc(p.name)}</b>
          <small>${[p.who ? esc(p.who) : '<span class="na">No sign writer yet</span>', p.art ? `<span${artLate ? ' class="p2late"' : ''}>To sign writer by ${esc(nzDate(p.art))}</span>` : '', p.due ? `<span${dueLate ? ' class="p2late"' : ''}>Install by ${esc(nzDate(p.due))}</span>` : '<span class="na">No install date</span>', p.open ? `<span>Opens ${esc(nzDate(p.open))}</span>` : ''].filter(Boolean).join('<i>·</i>')}</small>${fd && p.desc ? `<em class="p2hdesc">${esc(p.desc)}</em>` : ''}</span>
          <span class="p2hs"><span class="p2cnt">${n ? nOf(n, 'sign') : 'No signs yet'}</span>${us.length ? `<span class="p2st ${st}">${STL[st]}</span>` : ''}</span></button>
        <span class="p2act">${allOut ? `<span class="p2done">${ARTK}Issued${isFinite(when) ? ' ' + esc(nzDate(when)) : ''}</span>` : rd ? `<button class="btn pri sm" data-phiss="${p.id}" data-tip="Mark the sign types that are ready as issued to ${esc(p.who || 'the sign writer')}">Issue ${rd} ready</button>` : ''}<button class="p2more" data-phmenu="${p.id}" data-opener aria-label="Phase options" data-tip="Rename, reorder, move signs in, or remove">···</button><button class="p2chev" data-fold="o:${p.id}" aria-label="${fd ? 'Open' : 'Close'} this phase">${CHEV}</button></span></div>
      ${fd ? '' : `<dl class="p2meta"><div><dt>Sign writer</dt><dd><span class="pe" data-phwho="${p.id}" title="Click to change">${p.who ? esc(p.who) : '<span class="na">Add</span>'}</span></dd></div>
        <div><dt>To sign writer by</dt><dd><span class="pe${p.art && !allOut && dOf(p.art) < T0 - 864e5 ? ' late' : ''}" data-phart="${p.id}" title="When the artwork and spec need to be with the sign writer. Click to change">${p.art ? esc(nzDate(p.art)) : '<span class="na">Add a date</span>'}</span></dd></div>
        <div><dt>Install by</dt><dd><span class="pe" data-phdue="${p.id}" title="Click to change">${p.due ? esc(nzDate(p.due)) : '<span class="na">Add a date</span>'}</span></dd></div>
        <div><dt>Opens</dt><dd><span class="pe" data-phopen="${p.id}" title="When this part of the facility opens. Click to change">${p.open ? esc(nzDate(p.open)) : '<span class="na">Add a date</span>'}</span></dd></div>
        <div><dt>Issued</dt><dd>${us.length ? `${out} of ${nOf(us.length, 'sign type')}` : '–'}</dd></div></dl>
      <div class="p2desc"><textarea class="phdesc" data-phdesc="${p.id}" rows="1" placeholder="Add a description, eg. entry and glass manifestation, installed before the pool opens" data-tip="A short description of this phase. The client sees it too">${esc(p.desc || '')}</textarea></div>
      ${(() => { /* the client's suggestions about this phase, to accept or set aside (Vic, Dec 23) */
        const Q = [...S.comments.values()].filter(x => x.kind === 'ph' && !x.done && (x.ph === p.id || x.to === p.id)).sort((a, b) => a.at - b.at); if (!Q.length) return '';
        if (fd) return `<p class="phreqs">${nOf(Q.length, 'request')} from the client about this phase</p>`;
        return `<div class="phreq"><div class="phreqh">From the client<b>${Q.length}</b></div>${Q.map(x => `<div class="phreqr"><div class="phreqt"><span class="phreqw">${esc(x.who || 'Client')} · ${esc(nzDate(x.at))}</span><p>${esc(x.text)}</p></div><span class="phreqa">${x.to && (x.ids || []).length ? `<button class="btn sm pri" data-phreqok="${x.id}">Move ${x.ids.length === 1 ? 'it' : 'them'}</button>` : ''}<button class="btn sm" data-phreqx="${x.id}">${x.to && (x.ids || []).length ? 'Dismiss' : 'Done'}</button></span></div>`).join('')}</div>`; })()}
      ${fd ? '' : (() => { /* one to-do list per phase, at its top, instead of one per sign type (Vic, Dec 23) */
        const T = us.flatMap(u => todos(u).map((x, k) => ({ u, x, k }))); if (!T.length) return '';
        const op = !!FOLD['tdo:' + p.id]; const n0 = T[0];
        return `<div class="ptdo${op ? ' open' : ''}"><div class="ptdohr"><button class="ptdoh" data-fold="tdo:${p.id}" aria-expanded="${op}">${CHEV}<span>To do</span><b>${T.length}</b></button>${op ? '' : `<button class="ptdonx" data-ptd="${key(n0.u)}|${n0.k}"><span class="mid">Next:</span>${tpillOf(n0.u.t)}<span>${esc(n0.x.l)}</span><span class="ptdoa">→</span></button>`}</div>${op ? `<ol>${T.map(({ u, x, k }) => `<li><button class="ptdoi" data-ptd="${key(u)}|${k}">${tpillOf(u.t)}<span class="ptdot">${esc(pluralName(u.t.name))}</span><span class="ptdol">${esc(x.l)}</span><span class="ptdoa">→</span></button></li>`).join('')}</ol>` : ''}</div>`; })()}
      ${fd ? '' : us.length ? (shown.length ? shown.map(unitRow).join('') : '<div class="pempty sm">None of these match the filter.</div>') : '<div class="pempty sm p2drop">No signs in this phase yet. Drag a sign type here, or use Move signs between phases.</div>'}`}
    </section>`;
  }).join('');
  keepScroll(E, () => { E.innerHTML = phead('Production', null, esc(helpLine('production')), stats) + `<div class="p2">` + pnote + bar + prog
    + `${typed.length ? blocks : `<div class="pempty">No signs to make yet.<small>Signs show here once they have a sign type.</small></div>`}</div>`; });
  bindRows(E, render);
  { const ta = $('#pnt', E); const fit = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 2 + 'px'; }; fit(); ta.oninput = fit;
    ta.onblur = () => { const v = ta.value.trim(); if (v !== (proj().status || '')) { patchProject({ status: v, statusAt: now() }); render(); } };
    $('#pnon', E).onclick = () => { patchProject({ statusOn: proj().statusOn === false }); render(); }; }
  $$('[data-pf]', E).forEach(b => b.onclick = () => { PR.pf = PR.pf === b.dataset.pf ? '' : b.dataset.pf; render(); });
  const unitOf = (L, ph) => units.find(u => u.t.letter === L && u.p.id === ph);
  $$('[data-step]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const [L, ph, k] = b.dataset.step.split('|'); const u = unitOf(L, ph); if (!u) return; const on = setStep(u.t, ph, +k, u.l); toast(pluralName(u.t.name) + ': ' + PSTEP[+k][1].toLowerCase() + (on ? ' ticked.' : ' unticked.'), () => undo()); });
  $$('[data-tdx]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const k = b.dataset.tdx; PR.todo = PR.todo || new Set(); PR.todo.has(k) ? PR.todo.delete(k) : PR.todo.add(k); renderProduction(); });
  $$('[data-phreqok]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const x = S.comments.get(b.dataset.phreqok); if (!x) return; (x.ids || []).forEach(id => { const sg = S.signs.get(id); if (sg && !sg.del) patchSign(id, { ph: x.to }, 'Phase: moved to ' + phName(x.to) + ' at the client’s request'); }); patch('comments', x.id, { done: 1, reply: 'Moved to ' + phName(x.to) + '.' }); toast(nOf((x.ids || []).length, 'sign') + ' moved to ' + phName(x.to) + '.', () => undo()); });
  $$('[data-phreqx]', E).forEach(b => b.onclick = e => { e.stopPropagation(); patch('comments', b.dataset.phreqx, { done: 1 }); toast('Request set aside. It stays in the review history.', () => undo()); });
  $$('[data-ptd]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const [L, ph, i] = b.dataset.ptd.split('|'); const u = unitOf(L, ph); if (!u) return; const x = todos(u)[+i]; if (x) x.fn(); });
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
  /* reorder phases, and move signs by dragging (Vic, Dec 23). Grab a phase by its grip, in the programme or at its heading,
     and drop it on another phase. Drag a sign type row, or a sign (all ticked signs come with it), onto any phase */
  const reorder = (id, k) => { const L = phases(); const mv = L.find(x => x.id === id); const rest = L.filter(x => x.id !== id); rest.splice(Math.max(0, Math.min(k, rest.length)), 0, mv); if (rest.map(x => x.id).join() === L.map(x => x.id).join()) return; savePhases(rest); toast(mv.name + ' is now phase ' + (rest.indexOf(mv) + 1) + '.', () => undo()); };
  { let D = null; const clr = () => $$('.p2drop-on,.p2drop-a,.p2drop-b', E).forEach(x => x.classList.remove('p2drop-on', 'p2drop-a', 'p2drop-b'));
    const ids = () => { if (!D) return []; if (D.u) { const [L, ph] = D.u.split('|'); const u = unitOf(L, ph); if (!u) return []; const pk = u.l.filter(s => PG.sel.has(s.id)); return (pk.length ? pk : u.l).map(s => s.id); } const s = S.signs.get(D.s); return PG.sel.has(D.s) ? [...PG.sel] : s ? [s.id] : []; };
    const start = (e, d, el) => { D = d; el.classList.add('dragging'); E.classList.add(d.ph ? 'p2dragph' : 'p2dragsg'); try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', d.ph || d.u || d.s); } catch (x) { } };
    const end = el => { D = null; el.classList.remove('dragging'); E.classList.remove('p2dragph', 'p2dragsg'); clr(); };
    $$('[data-phdrag]', E).forEach(g => { g.ondragstart = e => { e.stopPropagation(); start(e, { ph: g.dataset.phdrag }, g.closest('[data-phrow]')); }; g.ondragend = () => end(g.closest('[data-phrow]')); });
    $$('[data-udrag]', E).forEach(r => { r.ondragstart = e => { if (e.target !== r) return; start(e, { u: r.dataset.udrag }, r); }; r.ondragend = () => end(r); });
    $$('[data-sdrag]', E).forEach(r => { r.ondragstart = e => { e.stopPropagation(); start(e, { s: r.dataset.sdrag }, r); }; r.ondragend = () => end(r); });
    /* drop targets: each phase section and each programme row */
    $$('.p2sec[data-phase], .p2tl[data-phrow]', E).forEach(t => { const pid = t.dataset.phase || t.dataset.phrow;
      t.ondragover = e => { if (!D) return; if (D.ph) { if (D.ph === pid) return; e.preventDefault(); clr(); const L = phases().map(x => x.id); t.classList.add(L.indexOf(D.ph) < L.indexOf(pid) ? 'p2drop-a' : 'p2drop-b'); return; }
        const l = ids(); if (!l.length || l.every(id => phOf(S.signs.get(id)) === pid)) return; e.preventDefault(); clr(); t.classList.add('p2drop-on'); };
      t.ondragleave = e => { if (!t.contains(e.relatedTarget)) t.classList.remove('p2drop-on', 'p2drop-a', 'p2drop-b'); };
      t.ondrop = e => { e.preventDefault(); if (!D) return; const d = D; const l = ids(); D = null; clr(); E.classList.remove('p2dragph', 'p2dragsg');
        if (d.ph) return reorder(d.ph, phases().findIndex(x => x.id === pid));
        movePhase(l, pid); }; }); }
  E.onpointerdown = e => { if (!e.target.closest('input,textarea,select')) return; const r = e.target.closest('[draggable="true"]'); if (r) { r.draggable = false; addEventListener('pointerup', () => { r.draggable = true; }, { once: true }); } };
  /* the sign writer date: edit in place in the phase details, or from the programme */
  $$('.pe[data-phart]', E).forEach(c => c.onclick = e => { e.stopPropagation(); if (c.querySelector('input')) return; const p = phases().find(x => x.id === c.dataset.phart); const i = document.createElement('input'); i.type = 'date'; i.className = 'iein mono'; i.value = p.art || ''; c.innerHTML = ''; c.appendChild(i); i.focus(); try { i.showPicker(); } catch (x) { } let d = 0; const fin = sv => { if (d) return; d = 1; if (sv && i.value !== (p.art || '')) savePh(p.id, { art: i.value }); render(); }; i.onchange = () => fin(1); i.onkeydown = ev => { ev.stopPropagation(); if (ev.key === 'Escape') fin(0); }; i.onblur = () => fin(1); });
  const pickDate = (anchorEl, val, done) => { const i = document.createElement('input'); i.type = 'date'; i.value = val || ''; i.className = 'msin'; const r = anchorEl.getBoundingClientRect(); Object.assign(i.style, { position: 'fixed', left: Math.min(r.left, innerWidth - 180) + 'px', top: r.bottom + 4 + 'px', zIndex: 60 }); document.body.appendChild(i); i.focus(); try { i.showPicker(); } catch (x) { } let k = 0; const fin = () => { if (k) return; k = 1; const v = i.value; i.remove(); if (v !== (val || '')) done(v); }; i.onchange = fin; i.onblur = fin; i.onkeydown = ev => { if (ev.key === 'Escape') { k = 1; i.remove(); } if (ev.key === 'Enter') fin(); }; };
  $$('.pe[data-phopen]', E).forEach(c => c.onclick = e => { e.stopPropagation(); if (c.querySelector('input')) return; const p = phases().find(x => x.id === c.dataset.phopen); const i = document.createElement('input'); i.type = 'date'; i.className = 'iein mono'; i.value = p.open || ''; c.innerHTML = ''; c.appendChild(i); i.focus(); try { i.showPicker(); } catch (x) { } let d = 0; const fin = sv => { if (d) return; d = 1; if (sv && i.value !== (p.open || '')) savePh(p.id, { open: i.value }); render(); }; i.onchange = () => fin(1); i.onkeydown = ev => { ev.stopPropagation(); if (ev.key === 'Escape') fin(0); }; i.onblur = () => fin(1); });
  $$('.p2tr [data-phopen]', E).forEach(c => c.onclick = e => { e.stopPropagation(); const p = phases().find(x => x.id === c.dataset.phopen); pickDate(c, p.open, v => { savePh(p.id, { open: v }); toast(v ? p.name + ' opens ' + nzDate(dOf(v)) + '.' : 'Opening date removed.', () => undo()); }); });
  $$('.p2tr [data-phart]', E).forEach(c => c.onclick = e => { e.stopPropagation(); const p = phases().find(x => x.id === c.dataset.phart); pickDate(c, p.art, v => { savePh(p.id, { art: v }); toast(v ? p.name + ': to the sign writer by ' + nzDate(dOf(v)) + '.' : 'Sign writer date removed.', () => undo()); }); });
  $$('#opset', E).forEach(c => c.onclick = e => { e.stopPropagation(); pickDate(c, proj().opening, v => { patchProject({ opening: v }); toast(v ? 'Facility opening set for ' + nzDate(dOf(v)) + '. Use ··· on a phase to work its dates back from it.' : 'Facility opening date removed.', () => undo()); }); });
  /* dragging near the top or bottom of the page scrolls it, so a sign type can reach any phase */
  E.ondragover = e => { if (!E.classList.contains('p2dragph') && !E.classList.contains('p2dragsg')) return; const r = E.getBoundingClientRect(), y = e.clientY; if (y < r.top + 90) E.scrollTop -= Math.ceil((r.top + 90 - y) / 4); else if (y > r.bottom - 90) E.scrollTop += Math.ceil((y - r.bottom + 90) / 4); };
  $$('[data-phmenu]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const id = b.dataset.phmenu; const L = phases(); const k = L.findIndex(x => x.id === id); const p = L[k];
    menuAt(b, [{ h: p.name }, { html: '<span class="gl">↦</span>Move signs into this phase…', act: () => openMover(id) }, ...(proj().opening || p.open ? [{ html: '<span class="gl">←</span>Work back from the opening…', act: () => workBack(id) }] : []), { html: '<span class="gl">✎</span>Rename', act: async () => { const v = await ask('Rename phase', [{ label: 'Name', value: p.name }]); if (v && v[0]) savePh(id, { name: v[0] }); } }, { sep: 1 },
      { html: '<span class="gl">↑</span>Move up', dis: k === 0, act: () => reorder(id, k - 1) }, { html: '<span class="gl">↓</span>Move down', dis: k === L.length - 1, act: () => reorder(id, k + 1) },
      ...(L.length > 1 ? [{ sep: 1 }, { html: '<span class="gl">×</span>Remove phase', act: () => removePhase(id) }] : [])]); });
  { const b = $('#mvopen', E); if (b) b.onclick = () => openMover(); }
  $$('[data-phrm]', E).forEach(b => { b.onpointerdown = e => e.stopPropagation(); b.onclick = e => { e.stopPropagation(); removePhase(b.dataset.phrm); }; });
  $$('[data-phdesc]', E).forEach(t => { const fit = () => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; }; fit(); t.oninput = fit;
    t.onblur = () => { const v = t.value.trim(); const L = phases(); const p = L.find(x => x.id === t.dataset.phdesc); if (!p || v === (p.desc || '')) return; savePhases(L.map(x => x.id === p.id ? { ...x, desc: v } : x)); toast(v ? 'Phase description saved.' : 'Phase description removed.', () => undo()); }; });
  const ap2 = $('#addph2', E); if (ap2) ap2.onclick = async () => { const id = await newPhase(); if (id) { toast(phName(id) + ' added. Set its install date, then use Move on a sign type to bring signs in.'); setTimeout(() => { const b = $(`.phb[data-phase="${id}"]`); if (b) b.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 120); } };
  $$('.p2pn[data-phi]', E).forEach(it => it.ondblclick = async () => { const p = phases().find(x => x.id === it.dataset.phi); const v = await ask('Rename phase', [{ label: 'Name', value: p.name }]); if (v && v[0]) savePh(p.id, { name: v[0] }); });
  $$('[data-specfix]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const [L, g] = b.dataset.specfix.split('|'); goFix(L, g); });
  /* milestones: tick done, set a date, rename, remove (Vic, Dec 23) */
  const saveMs = L => patchProject({ ms: L }); const msL = () => (proj().ms || []).slice();
  const msEdit = (id, f) => saveMs(msL().map(m => m.id === id ? { ...m, ...f } : m));
  $$('[data-msdone]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const m = msL().find(x => x.id === b.dataset.msdone); msEdit(m.id, { done: !m.done }); toast(m.done ? m.name + ' not done.' : m.name + ' done.', () => undo()); });
  $$('[data-msrm]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const m = msL().find(x => x.id === b.dataset.msrm); saveMs(msL().filter(x => x.id !== m.id)); toast(m.name + ' removed.', () => undo()); });
  $$('[data-msname]', E).forEach(n => n.ondblclick = async () => { const m = msL().find(x => x.id === n.dataset.msname); const v = await ask('Rename key date', [{ label: 'Name', value: m.name }]); if (v && v[0]) msEdit(m.id, { name: v[0] }); });
  $$('[data-msdate]', E).forEach(c => c.onclick = e => { e.stopPropagation(); const m = msL().find(x => x.id === c.dataset.msdate); const i = document.createElement('input'); i.type = 'date'; i.value = m.date || ''; i.className = 'msin'; const r = c.getBoundingClientRect(); Object.assign(i.style, { position: 'fixed', left: Math.min(r.left, innerWidth - 180) + 'px', top: r.bottom + 4 + 'px', zIndex: 60 }); document.body.appendChild(i); i.focus(); try { i.showPicker(); } catch (x) { } const done = () => { const v = i.value; i.remove(); if (v !== (m.date || '')) msEdit(m.id, { date: v }); }; i.onchange = done; i.onblur = done; i.onkeydown = ev => { if (ev.key === 'Escape') { i.onblur = null; i.remove(); } if (ev.key === 'Enter') done(); }; });
  { const b = $('#addms', E); if (b) b.onclick = async () => { const v = await ask('New key date', [{ label: 'Name', value: '', ph: 'eg. Client sign-off' }, { label: 'Date (optional)', value: '', type: 'date' }]); if (!v || !v[0]) return; PR.msOpen = true; saveMs([...msL(), { id: uid('m'), name: v[0], date: v[1] || '', done: false }]); toast(v[0] + ' added.', () => undo()); }; }
  { const b = $('#msdef', E); if (b) b.onclick = () => { saveMs(['Design sign-off', 'Client approval', 'Artwork finished', 'Issued to sign writer', 'Proofs approved', 'Install', 'Handover'].map(n => ({ id: uid('m'), name: n, date: '', done: false }))); PR.msOpen = true; toast('Seven usual key dates added. Click Add a date on each.', () => undo()); }; }
  $$('[data-fold]', E).forEach(b => b.onclick = e => { e.stopPropagation(); const k = b.dataset.fold; FOLD[k] = !FOLD[k]; if (!FOLD[k]) delete FOLD[k]; try { localStorage.setItem(FK, JSON.stringify(FOLD)); } catch (x) { } render(); });
  { const b = $('#foldall', E); if (b) b.onclick = () => { const open = !phs.every(x => FOLD['o:' + x.id]); phs.forEach(x => { if (open) FOLD['o:' + x.id] = true; else delete FOLD['o:' + x.id]; }); try { localStorage.setItem(FK, JSON.stringify(FOLD)); } catch (x) { } render(); }; }
  { const b = $('#msTog', E); if (b) b.onclick = () => { PR.msOpen = !(PR.msOpen ?? !(proj().ms || []).length); render(); }; }
  $$('[data-gophase]', E).forEach(b => b.onclick = () => { const id = b.dataset.gophase; FOLD['o:' + id] = true; try { localStorage.setItem(FK, JSON.stringify(FOLD)); } catch (x) { } render(); setTimeout(() => { const x = $(`.p2sec[data-phase="${id}"]`, E); if (x) x.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 60); });
  $$('.p2tr [data-phdue]', E).forEach(c => c.onclick = e => { e.stopPropagation(); const t = $(`.p2meta .pe[data-phdue="${c.dataset.phdue}"]`, E); if (t) { t.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(() => t.click(), 300); } });
  const ap = $('#addph', E); if (ap) ap.onclick = async () => { const id = await newPhase(); if (id) toast(phName(id) + ' added. Use Move to phase on a sign type to bring signs in.'); };
  $$('[data-art]', E).forEach(b => b.onclick = async e => { e.stopPropagation(); const t = typeOf(b.dataset.art); const old = t.artLink || ''; const v = await ask('Artwork link for ' + pluralName(t.name), [{ label: 'Dropbox folder for this sign type. Keep all its artwork in this one folder for the sign writer.', value: old, ph: 'https://www.dropbox.com/…' }], 'Save link'); if (!v) return; put('types', { ...typeOf(t.letter), artLink: v[0] }); toast(v[0] ? 'Artwork link saved.' : 'Artwork link removed.', () => undo()); });
  pageEnd('production');
}
movePhase = function (ids, ph) { const n = ids.filter(id => { const s = S.signs.get(id); return s && phOf(s) !== ph; }); n.forEach(id => { const s = S.signs.get(id); patchSign(id, { ph }, 'Phase: ' + phName(phOf(s)) + ' → ' + phName(ph)); }); PG.sel.clear(); toast(nOf(n.length, 'sign') + ' moved to ' + phName(ph) + '.', n.length ? () => undo() : null); render(); };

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
  /* notes use the same tool strip as signs: where the note sits, then the area or run it covers (Vic, Dec 23) */
  const isN = m.kind === 'note'; el.classList.toggle('tooled', isN && S.stage === 'plan');
  const NI = d => `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const nTools = isN && S.stage === 'plan' ? `<div class="itools" role="toolbar" aria-label="Note tools">${[['tl', 'Note sits above left of its point', '<path d="M12 12L4 4M4 10V4h6"/>'], ['tr', 'Note sits above right of its point', '<path d="M4 12l8-8M6 4h6v6"/>'], ['bl', 'Note sits below left of its point', '<path d="M12 4l-8 8M4 6v6h6"/>'], ['br', 'Note sits below right of its point', '<path d="M4 4l8 8M12 6v6H6"/>'], ['c', 'Note sits on its point, with no line', '<circle cx="8" cy="8" r="2.5"/>']].map(([v, l, d]) => `<button data-nk="nanc" data-nv="${v}" class="${(m.nanc || 'tr') === v ? 'on' : ''}" data-tip="${l}" aria-label="${l}">${NI(d)}</button>`).join('')}<i class="itsep"></i>
    <button data-spr="area" class="${m.span && m.span.k === 'area' ? 'on' : ''}" data-tip="${m.span && m.span.k === 'area' ? 'Redraw the area this note covers' : 'Draw an area this note covers'}" aria-label="Area">${NI('<path d="M3 5l5-2 5 3-1 7-8-1z"/>')}</button><button data-spr="run" class="${m.span && m.span.k === 'run' ? 'on' : ''}" data-tip="${m.span && m.span.k === 'run' ? 'Redraw the run this note covers' : 'Draw a run this note covers, eg. along a wall'}" aria-label="Run">${NI('<path d="M2.5 12.5l4-6 3 3 4-6"/>')}</button></div>` : '';
  el.innerHTML = `<div class="perf"></div>${nTools}<div class="in">
    <div class="mhd"><div><div class="mk"><i style="background:${esc(col)}"></i>${label}</div><textarea class="ce mname" data-k="${nameKey}" rows="1" placeholder="${m.kind === 'note' ? 'Write the note' : isZ ? 'Name, eg. Foyer' : 'Name (optional)'}">${esc(m[nameKey] || '')}</textarea></div><button class="x" id="ix" title="Close (Esc)" aria-label="Close">×</button></div>
    ${isZ ? `<div class="sec"><div class="lab"><span>${nOf(inside.length, 'sign')} in this zone</span></div><div class="inz">${inside.map(q => `<button class="pill" data-go="${q.id}">${tpillOf(typeOf(q.t))}${esc(code(q))}</button>`).join('') || '<span class="help">None yet. Signs placed inside it take its name.</span>'}</div></div>` : ''}
    ${isZ && inside.length ? `<div class="sec zphase"><div class="lab"><span>Phase</span></div><button class="v" data-zph data-opener title="Move every sign in this zone to a phase">${esc(commonPhase(inside.map(q => q.id)) ? phNum(commonPhase(inside.map(q => q.id))) : 'Mixed phases')}<svg class="chev" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.3"/></svg></button><p class="help">${inside.length === 1 ? 'Moves the sign in this zone.' : 'Moves all ' + inside.length + ' signs in this zone.'}</p></div>` : ''}
    ${true ? `<div class="sec"><div class="lab"><span>Colour</span></div><div class="sws">${MCOL.map(c => `<button data-c="${c}" class="${col.toLowerCase() === c.toLowerCase() ? 'on' : ''}" style="background:${c}" title="${c}" aria-label="${c}"></button>`).join('')}<label title="Custom colour"><input type="color" id="mcc" value="${esc(col)}">Custom</label></div></div>` : ''}
    ${m.kind === 'note' ? (() => { const SEG = (k, cur, opts) => `<div class="nseg">${opts.map(([v, l, ic]) => `<button data-nk="${k}" data-nv="${v}" class="${cur === v ? 'on' : ''}" title="${l}" aria-label="${l}">${ic || l}</button>`).join('')}</div>`; const box = m.nbox || (m.color ? 'fill' : 'line'); const A = d => `<svg viewBox="0 0 16 16" width="14" height="14"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`; return `<div class="sec"><div class="lab"><span>Box</span></div>${SEG('nbox', box, [['fill', 'Filled'], ['line', 'Outline'], ['none', 'Text only']])}</div>
    ${box === 'fill' ? `<div class="sec"><div class="lab"><span>Opacity</span></div><div class="rng"><input type="range" min="10" max="100" value="${m.alpha ?? 100}" id="malpha" aria-label="Opacity"><span id="mav">${m.alpha ?? 100}%</span></div></div>` : ''}
    ${S.stage === 'plan' ? '' : `<div class="sec"><div class="lab"><span>Note sits</span></div>${SEG('nanc', m.nanc || 'tr', [['tl', 'Above left', A('M12 12L4 4M4 10V4h6')], ['tr', 'Above right', A('M4 12l8-8M6 4h6v6')], ['bl', 'Below left', A('M12 4l-8 8M4 6v6h6')], ['br', 'Below right', A('M4 4l8 8M12 6v6H6')], ['c', 'On the point, no line', A('M8 3v10M3 8h10')]])}</div>`}
    ${m.span ? `<div class="sec"><div class="lab"><span>Covers ${m.span.k === 'run' ? 'a run' : 'an area'}</span><button class="tlink mid" id="spx">Remove</button></div><div class="ispan">${spanStyle(m.span)}</div></div>` : ''}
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

